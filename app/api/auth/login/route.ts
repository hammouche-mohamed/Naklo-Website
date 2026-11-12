import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { signToken, COOKIE_NAME } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { restaurantGuard } from "@/lib/lock";
import { loginFailed, loginLockedFor, loginSucceeded, lockMessage } from "@/lib/loginGuard";

const DUMMY_HASH = bcrypt.hashSync("naklo-timing-equaliser", 10);

export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(`login:${clientIp(request.headers)}`, 30, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many attempts — try again in a few minutes." }, { status: 429 });
    }
    const body = await request.json();
    const { email, password } = body;

    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim().slice(0, 200);

    // per-account lock after repeated wrong passwords (same answer whether or not the account exists)
    const wait = loginLockedFor(normalizedEmail);
    if (wait > 0) return NextResponse.json({ error: lockMessage(wait), locked: true, retryAfterMinutes: Math.ceil(wait / 60_000) }, { status: 429, headers: { "Retry-After": String(Math.ceil(wait / 1000)) } });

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
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      loginFailed(normalizedEmail);
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }
    loginSucceeded(normalizedEmail);

    if (user.restaurant && !user.restaurant.active) {
      return NextResponse.json(
        { error: "Your restaurant account has been suspended. Please contact Naklo support." },
        { status: 403 }
      );
    }

    // unpaid after the grace period, or paused: they can still sign in, but only to pay / resume
    const guard = user.restaurantId ? await restaurantGuard(user.restaurantId) : null;
    const locked = guard?.lock ?? null;

    const token = await signToken({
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
      RESTAURANT_OWNER: "/select-role",
    };
    const redirect = locked ? "/subscription" : redirectMap[user.role] ?? "/dashboard";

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
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
