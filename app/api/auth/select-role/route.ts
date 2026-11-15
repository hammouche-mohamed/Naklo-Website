import { NextRequest, NextResponse } from "next/server";
import { blockedResponse } from "@/lib/security";
import { getSession, signToken, COOKIE_NAME, sessionCookie } from "@/lib/auth";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import bcrypt from "bcryptjs";
import { rateLimit } from "@/lib/rateLimit";
import { logAccess } from "@/lib/accessLog";
import { setSessionRole } from "@/lib/sessions";
import { loginFailed, loginLockedFor, loginSucceeded, lockMessage } from "@/lib/loginGuard";

export async function POST(request: NextRequest) {
  {
    const blocked = await blockedResponse(request.headers);
    if (blocked) {
      logAccess({ kind: "locked", detail: "Try refused: this address is blocked", headers: request.headers });
      return blocked;
    }
  }
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized", code: "AUT-008" }, { status: 401 });
    }

    // Codes and the admin password are short: cap guesses per account
    if (!rateLimit(`role:${session.userId}`, 12, 10 * 60_000)) {
      logAccess({ kind: "locked", email: session.email, restaurantId: session.restaurantId, detail: "Too many role / code attempts", headers: request.headers });
      return NextResponse.json({ error: "Too many attempts — try again in a few minutes.", code: "AUT-009" }, { status: 429 });
    }
    // Short codes are easy to guess: 3 free tries, then a growing wait (15 s, 60 s, 3 min, 5 min ... see lib/loginGuard.ts)
    const guardKey = `role:${session.userId}`;
    const lockedMs = loginLockedFor(guardKey);
    if (lockedMs) logAccess({ kind: "locked", email: session.email, restaurantId: session.restaurantId, path: "select-role", detail: `Try refused: waiting ${Math.ceil(lockedMs / 1000)} s after wrong codes`, headers: request.headers });
    if (lockedMs) return NextResponse.json({ error: lockMessage(lockedMs), code: "AUT-024", retryAfterSeconds: Math.ceil(lockedMs / 1000), vars: { seconds: Math.ceil(lockedMs / 1000) } }, { status: 429 });
    let attempt = "";
    const ROLE_LABEL: Record<string, string> = { ADMIN: "OWNER", RESTAURANT_OWNER: "OWNER", KITCHEN: "KITCHEN", WAITER: "WAITER", CLIENT: "CLIENT" };
    const wrong = (error: string) => {
      loginFailed(guardKey);
      logAccess({ kind: "role_failed", email: session.email, restaurantId: session.restaurantId, role: ROLE_LABEL[attempt] ?? attempt, detail: error, headers: request.headers });
      return NextResponse.json({ error, code: "AUT-025" }, { status: 403 });
    };
    const body = await request.json();
    const { role, adminPassword, staffCode, staffId } = body;
    attempt = String(role ?? "");

    if (!role || !["RESTAURANT_OWNER", "ADMIN", "KITCHEN", "WAITER", "CLIENT"].includes(role)) {
      return NextResponse.json({ error: "Invalid role", code: "AUT-010" }, { status: 400 });
    }

    // Management (owner/admin) always requires the admin password: the restaurant
    // account is shared with kitchen and floor devices.
    if (role === "ADMIN" || role === "RESTAURANT_OWNER") {
      if (!adminPassword) {
        return NextResponse.json({ error: "Admin password is required", code: "AUT-011", passwordRequired: true }, { status: 400 });
      }

      const restaurant = await prisma.restaurant.findUnique({
        where: { id: session.restaurantId ?? "" },
      });
      const stored = restaurant?.adminPassword ?? "";
      const ok = stored.startsWith("$2") && (await bcrypt.compare(String(adminPassword), stored));

      if (!restaurant || !ok) {
        return wrong("Invalid admin password");
      }
    }

    let staff: { id: string; name: string } | null = null;

    // If selecting KITCHEN or WAITER role, validate their code if configured
    if (role === "KITCHEN" || role === "WAITER") {
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: session.restaurantId ?? "" },
      });

      if (!restaurant) {
        return NextResponse.json({ error: "Restaurant not found", code: "AUT-012" }, { status: 404 });
      }

      // Waiters with personal accounts sign in with their own code
      if (role === "WAITER") {
        const accounts = await prisma.staffMember.findMany({ where: { restaurantId: restaurant.id, active: true } });
        if (accounts.length) {
          if (!staffId || !staffCode) {
            return NextResponse.json({ error: "Choose your account and enter your code", code: "AUT-013", codeRequired: true, accounts: true }, { status: 400 });
          }
          const acc = accounts.find((a) => a.id === String(staffId));
          if (!acc || acc.code.trim().toUpperCase() !== String(staffCode).trim().toUpperCase()) {
            return wrong("Invalid code");
          }
          staff = { id: acc.id, name: acc.name };
        }
      }

      if (!staff) {
        const requiredCode = role === "KITCHEN" ? restaurant.kitchenCode : restaurant.waiterCode;

        if (requiredCode && requiredCode.trim()) {
          if (!staffCode) {
            return NextResponse.json({ error: `${role === "KITCHEN" ? "Kitchen" : "Waiter"} code is required`, code: "AUT-014", codeRequired: true }, { status: 400 });
          }

          if (staffCode.trim() !== requiredCode.trim()) {
            return wrong(`Invalid ${role === "KITCHEN" ? "kitchen" : "waiter"} code`);
          }
        }

      }
    }

    loginSucceeded(guardKey);
    logAccess({ kind: "role", email: session.email, restaurantId: session.restaurantId, role: ROLE_LABEL[role] ?? role, actorName: staff?.name ?? session.name, detail: role === "WAITER" && !staff ? "Shared waiter code" : null, headers: request.headers });

    await setSessionRole(session.sid, ROLE_LABEL[role] ?? role, staff?.name);

    // Update session with selected role
    const newSession = {
      ...session,
      selectedRole: role,
      staffId: staff?.id,
      staffName: staff?.name,
    };

    const token = await signToken(newSession);
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, token, sessionCookie(role));

    if ((role === "KITCHEN" || role === "WAITER") && session.restaurantId) {
      await createNotification({
        restaurantId: session.restaurantId,
        type: "staff_login",
        recipientRole: "OWNER",
        title: "Staff Login",
        description:
          role === "KITCHEN"
            ? "Kitchen staff accessed KDS"
            : staff
              ? `${staff.name} (waiter) accessed POS`
              : "Waiter staff accessed POS",
      });
    }

    // Redirect based on selected role
    let redirect = "/dashboard";
    if (role === "KITCHEN") {
      redirect = "/kitchen/display";
    } else if (role === "WAITER") {
      redirect = "/pos";
    } else if (role === "CLIENT") {
      redirect = "/menu";
    }

    return NextResponse.json({ success: true, redirect });
  } catch (error: any) {
    console.error("[SELECT_ROLE]", error);
    return NextResponse.json({ error: "Failed to select role", code: "AUT-015" }, { status: 500 });
  }
}
