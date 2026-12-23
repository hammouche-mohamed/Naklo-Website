import { NextRequest, NextResponse } from "next/server";
import { blockedResponse } from "@/lib/security";
import { getSession, signToken, COOKIE_NAME, sessionCookie } from "@/lib/auth";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import bcrypt from "bcryptjs";
import { rateLimit } from "@/lib/rateLimit";
import { logAccess } from "@/lib/accessLog";
import { activateWaiterSession, deactivateWaiterSession, setSessionRole } from "@/lib/sessions";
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
    if (!(await rateLimit(`role:${session.userId}`, 12, 10 * 60_000))) {
      logAccess({ kind: "locked", email: session.email, restaurantId: session.restaurantId, detail: "Too many role / code attempts", headers: request.headers });
      return NextResponse.json({ error: "Too many attempts  -  try again in a few minutes.", code: "AUT-009" }, { status: 429 });
    }
    // Short codes are easy to guess: 3 free tries, then a growing wait (15 s, 60 s, 3 min, 5 min ... see lib/loginGuard.ts)
    const guardKey = `role:${session.userId}`;
    const lockedMs = loginLockedFor(guardKey);
    if (lockedMs) logAccess({ kind: "locked", email: session.email, restaurantId: session.restaurantId, path: "select-role", detail: `Try refused: waiting ${Math.ceil(lockedMs / 1000)} s after wrong codes`, headers: request.headers });
    if (lockedMs) return NextResponse.json({ error: lockMessage(lockedMs), code: "AUT-024", retryAfterSeconds: Math.ceil(lockedMs / 1000), vars: { seconds: Math.ceil(lockedMs / 1000) } }, { status: 429 });
    let attempt = "";
    const ROLE_LABEL: Record<string, string> = { ADMIN: "OWNER", RESTAURANT_OWNER: "OWNER", KITCHEN: "KITCHEN", WAITER: "WAITER", CASHIER: "CASHIER", CLIENT: "CLIENT" };
    const wrong = (error: string) => {
      loginFailed(guardKey);
      logAccess({ kind: "role_failed", email: session.email, restaurantId: session.restaurantId, role: ROLE_LABEL[attempt] ?? attempt, detail: error, headers: request.headers });
      return NextResponse.json({ error, code: "AUT-025" }, { status: 403 });
    };
    const body = await request.json();
    const { role, adminPassword, staffCode, staffId } = body;
    attempt = String(role ?? "");

    if (!role || !["RESTAURANT_OWNER", "ADMIN", "KITCHEN", "WAITER", "CASHIER", "CLIENT"].includes(role)) {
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

      // Waiters always sign in with their own personal account and code (enforces plan limit & per-waiter tracking).
      if (role === "WAITER") {
        const accounts = await prisma.staffMember.findMany({ where: { restaurantId: restaurant.id, active: true, role: "WAITER" } });
        if (!accounts.length) {
          return NextResponse.json({ error: "No waiter account yet. Ask the owner to add waiters (Team page).", code: "AUT-027" }, { status: 403 });
        }
        if (!staffId || !staffCode) {
          return NextResponse.json({ error: "Choose your account and enter your code", code: "AUT-013", codeRequired: true, accounts: true }, { status: 400 });
        }
        const acc = accounts.find((a) => a.id === String(staffId));
        if (!acc || acc.code.trim().toUpperCase() !== String(staffCode).trim().toUpperCase()) {
          return wrong("Invalid code");
        }
        staff = { id: acc.id, name: acc.name };
      } else {
        // KITCHEN: shared station code if configured
        const requiredCode = restaurant.kitchenCode;

        if (requiredCode && requiredCode.trim()) {
          if (!staffCode) {
            return NextResponse.json({ error: "Kitchen code is required", code: "AUT-014", codeRequired: true }, { status: 400 });
          }

          if (staffCode.trim().toUpperCase() !== requiredCode.trim().toUpperCase()) {
            return wrong("Invalid kitchen code");
          }
        }
      }
    }

    // The cashier: with personal accounts every payment carries a name, so a personal account and code are required.
    // A restaurant that has none uses the shared till code the owner set (Team page): payments are then recorded as "Caisse".
    if (role === "CASHIER") {
      const personal = await prisma.staffMember.count({ where: { restaurantId: session.restaurantId ?? "", role: "CASHIER", active: true } });
      if (personal > 0) {
        if (!staffId || !staffCode) return NextResponse.json({ error: "Choose your account and enter your code", code: "AUT-013", codeRequired: true, accounts: true }, { status: 400 });
        const acc = await prisma.staffMember.findFirst({ where: { id: String(staffId), restaurantId: session.restaurantId ?? "", role: "CASHIER", active: true } });
        if (!acc || acc.code.trim().toUpperCase() !== String(staffCode).trim().toUpperCase()) return wrong("Invalid code");
        staff = { id: acc.id, name: acc.name };
      } else {
        const r = await prisma.restaurant.findUnique({ where: { id: session.restaurantId ?? "" }, select: { cashierCode: true } });
        if (!r?.cashierCode?.trim()) return NextResponse.json({ error: "No till code is set. Ask the owner (Team page).", code: "AUT-026" }, { status: 403 });
        if (!staffCode) return NextResponse.json({ error: "Till code is required", code: "AUT-014", codeRequired: true }, { status: 400 });
        if (String(staffCode).trim().toUpperCase() !== r.cashierCode.trim().toUpperCase()) return wrong("Invalid till code");
      }
    }

    loginSucceeded(guardKey);
    logAccess({ kind: "role", email: session.email, restaurantId: session.restaurantId, role: ROLE_LABEL[role] ?? role, actorName: staff?.name ?? session.name, detail: (role === "WAITER" || role === "CASHIER") && !staff ? `Shared ${role.toLowerCase()} code` : null, headers: request.headers });

    await setSessionRole(session.sid, ROLE_LABEL[role] ?? role, staff?.name, staff?.id);

    if (role === "WAITER" && staff && session.sid && session.restaurantId) {
      await activateWaiterSession(session.restaurantId, staff.id, staff.name, session.sid);
    } else if (session.sid && session.restaurantId && session.staffId) {
      await deactivateWaiterSession(session.restaurantId, session.staffId, session.sid);
    }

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

    if ((role === "KITCHEN" || role === "WAITER" || role === "CASHIER") && session.restaurantId) {
      await createNotification({
        restaurantId: session.restaurantId,
        type: "staff_login",
        recipientRole: "OWNER",
        title: "Staff Login",
        description:
          role === "KITCHEN"
            ? "Kitchen staff accessed KDS"
            : role === "CASHIER"
              ? `${staff?.name} (cashier) opened the till`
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
    } else if (role === "CASHIER") {
      redirect = "/caisse";
    } else if (role === "CLIENT") {
      redirect = "/menu";
    }

    return NextResponse.json({ success: true, redirect });
  } catch (error: any) {
    console.error("[SELECT_ROLE]", error);
    return NextResponse.json({ error: "Failed to select role", code: "AUT-015" }, { status: 500 });
  }
}
