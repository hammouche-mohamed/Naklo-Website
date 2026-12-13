import { NextRequest, NextResponse } from "next/server";
import { blockedResponse } from "@/lib/security";
import { prisma } from "@/lib/db";
import { signToken, COOKIE_NAME } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { restaurantGuard } from "@/lib/lock";
import { logAccess, countTraffic } from "@/lib/accessLog";
import { createSession } from "@/lib/sessions";
import { loginFailed, loginLockedFor, loginSucceeded, lockMessage } from "@/lib/loginGuard";

const DUMMY_HASH = bcrypt.hashSync("naklo-timing-equaliser", 10);

const roleLabel = (r: string) => (r === "SUPER_ADMIN" || r === "PLATFORM_ASSISTANT" ? r : "OWNER");

export async function POST(request: NextRequest) {
  {
    const blocked = await blockedResponse(request.headers);
    if (blocked) {
      logAccess({ kind: "locked", detail: "Try refused: this address is blocked", headers: request.headers });
      return blocked;
    }
  }
  try {
    if (!(await rateLimit(`login:${clientIp(request.headers)}`, 30, 15 * 60_000))) {
      logAccess({ kind: "locked", detail: "Too many sign-in attempts from this address", headers: request.headers });
      return NextResponse.json({ error: "Too many attempts  -  try again in a few minutes.", code: "AUT-002" }, { status: 429 });
    }
    const body = await request.json();
    const { email, password } = body;

    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return NextResponse.json({ error: "Email and password are required", code: "AUT-003" },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim().slice(0, 200);

    // per-account lock after repeated wrong passwords (same answer whether or not the account exists)
    const wait = loginLockedFor(normalizedEmail);
    if (wait > 0) {
      // attach the lock to the restaurant, so its owner sees that someone is guessing the password
      const who = await prisma.user.findUnique({ where: { email: normalizedEmail }, select: { restaurantId: true, role: true, name: true } }).catch(() => null);
      logAccess({ kind: "locked", email: normalizedEmail, restaurantId: who?.restaurantId, role: who ? (roleLabel(who.role)) : null, actorName: who?.name, detail: `Try refused: waiting ${Math.ceil(wait / 1000)} s after wrong passwords`, headers: request.headers });
    }
    if (wait > 0) return NextResponse.json({ error: lockMessage(wait), code: "AUT-023", locked: true, retryAfterSeconds: Math.ceil(wait / 1000), vars: { seconds: Math.ceil(wait / 1000) } }, { status: 429, headers: { "Retry-After": String(Math.ceil(wait / 1000)) } });

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        restaurant: { select: { id: true, slug: true, name: true, active: true } },
      },
    });

    if (!user) {
      // still do the (slow) hash work so the response time does not reveal that the e-mail does not exist
      await bcrypt.compare(String(password), DUMMY_HASH);
      loginFailed(normalizedEmail);
      logAccess({ kind: "login_failed", email: normalizedEmail, detail: "No account with this e-mail", headers: request.headers });
      return NextResponse.json({ error: "Invalid credentials", code: "AUT-004" }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      loginFailed(normalizedEmail);
      logAccess({ kind: "login_failed", email: normalizedEmail, restaurantId: user.restaurantId, restaurantName: user.restaurant?.name, role: roleLabel(user.role), actorName: user.name, detail: "Wrong password", headers: request.headers });
      return NextResponse.json({ error: "Invalid credentials", code: "AUT-004" }, { status: 401 }); // same code as an unknown e-mail: the answer must not reveal which e-mails have an account
    }
    loginSucceeded(normalizedEmail);

    if (user.disabledAt) {
      logAccess({ kind: "login_failed", email: normalizedEmail, role: "PLATFORM_ASSISTANT", actorName: user.name, detail: "Assistant account disabled", headers: request.headers });
      return NextResponse.json({ error: "This account is disabled. Contact the administrator.", code: "AUT-045" }, { status: 403 });
    }

    if (user.restaurant && !user.restaurant.active) {
      logAccess({ kind: "login_failed", email: normalizedEmail, restaurantId: user.restaurantId, restaurantName: user.restaurant.name, role: "OWNER", actorName: user.name, detail: "Restaurant suspended", headers: request.headers });
      return NextResponse.json({ error: "Your restaurant account has been suspended. Please contact Naklo support.", code: "AUT-006" },
        { status: 403 }
      );
    }

    // unpaid after the grace period, or paused: they can still sign in, but only to pay / resume
    const guard = user.restaurantId ? await restaurantGuard(user.restaurantId) : null;
    const locked = guard?.lock ?? null;

    const sid = await createSession({ userId: user.id, email: user.email, name: user.name, role: roleLabel(user.role), restaurantId: user.restaurantId, restaurantName: user.restaurant?.name, headers: request.headers });
    const token = await signToken({
      sid,
      locked: locked ?? undefined,
      epoch: guard?.epoch ?? 0,
      selectedRole: locked && user.role === "RESTAURANT_OWNER" ? "ADMIN" : undefined,
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      restaurantId: user.restaurantId ?? null,
      restaurantSlug: user.restaurant?.slug ?? null,
    });

    // Determine redirect based on role
    const redirectMap: Record<string, string> = {
      SUPER_ADMIN: "/admin-panel",
      PLATFORM_ASSISTANT: "/admin-panel",
      RESTAURANT_OWNER: "/select-role",
    };
    const redirect = locked ? "/subscription" : redirectMap[user.role] ?? "/dashboard";

    logAccess({ kind: "login", email: user.email, restaurantId: user.restaurantId, restaurantName: user.restaurant?.name, role: roleLabel(user.role), actorName: user.name, detail: locked ? `Signed in, ${locked === "EXPIRED" ? "subscription ended" : "paused"}` : null, headers: request.headers });
    countTraffic(user.restaurantId, "signIns");

    const response = NextResponse.json({
      success: true,
      redirect,
      locked,
      user: { name: user.name, email: user.email, role: user.role },
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[LOGIN]", error);
    return NextResponse.json({ error: "Server error", code: "AUT-007" }, { status: 500 });
  }
}
