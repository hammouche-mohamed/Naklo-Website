import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { restaurantGuard, openWhenLocked } from "@/lib/lock";
import { sessionValid } from "@/lib/sessions";

function jwtSecret(): string {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    // A guessable secret would let anyone forge a session for any restaurant
    throw new Error("JWT_SECRET must be set to a random string of at least 32 characters in production. Run `npm run setup` to create it for you.");
  }
  return s || "naklo-dev-only-secret-do-not-use-in-production";
}

const JWT_SECRET = new TextEncoder().encode(jwtSecret());

export const COOKIE_NAME = "naklo_session";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
  restaurantId: string | null;
  restaurantSlug: string | null;
  selectedRole?: string;
  /** set when a waiter signed in with a personal account */
  staffId?: string;
  staffName?: string;
  /** the restaurant is suspended, unpaid after the grace period, or paused: only the recovery/payment page opens */
  locked?: "EXPIRED" | "PAUSED" | "SUSPENDED";
  /** the restaurant's session epoch when this session was issued; a password / code reset bumps it and ends older sessions */
  epoch?: number;
  /** the server-side session record of this device (revoking it signs the device out) */
  sid?: string;
  /** issued-at / expiry (seconds), added by the JWT library */
  iat?: number;
  exp?: number;
}

const DAY = 60 * 60 * 24;
/**
 * How long a session lasts. Kitchen and waiter screens stay signed in for months (nobody is always touching them, and there is
 * NO inactivity logout); the owner's management session is shorter. Every session slides forward while it is used (see proxy.ts).
 */
export function sessionMaxAge(selectedRole?: string): number {
  return selectedRole === "KITCHEN" || selectedRole === "WAITER" || selectedRole === "CASHIER" ? 90 * DAY : 7 * DAY;
}

export const sessionCookie = (selectedRole?: string) =>
  ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: sessionMaxAge(selectedRole), path: "/" }) as const;

export async function signToken(payload: SessionPayload): Promise<string> {
  const { iat: _iat, exp: _exp, ...claims } = payload;
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${sessionMaxAge(payload.selectedRole)}s`)
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

/** Get the session from the cookie in a Server Component or Route Handler */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const p = await verifyToken(token);
  return p && p.sid && !(await sessionValid(p.sid)) ? null : p;
}

/** Get the session from a NextRequest (used in middleware) */
export async function getSessionFromRequest(
  request: NextRequest
): Promise<SessionPayload | null> {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const p = await verifyToken(token);
  return p && p.sid && !(await sessionValid(p.sid)) ? null : p;
}

/** Resolve a valid restaurant-backed session using either restaurantId or slug */
export async function getValidatedSession(
  request: NextRequest
): Promise<SessionPayload | null> {
  const session = await getSessionFromRequest(request);
  if (!session) return null;

  if (session.restaurantId) {
    // the real check, on every API call: a locked restaurant can only pay / resume (devices already signed in stop working)
    if (session.role !== "SUPER_ADMIN") {
      const g = await restaurantGuard(session.restaurantId);
      if ((session.epoch ?? 0) < g.epoch) return null; // signed in before a password / code reset: sign in again
      if (g.lock && !openWhenLocked(request.nextUrl.pathname, request.method)) return null;
    }
    return session;
  }

  if (!session.restaurantSlug) {
    return null;
  }

  const restaurant = await prisma.restaurant.findUnique({
    where: { slug: session.restaurantSlug },
  });

  if (!restaurant) {
    return null;
  }

  return {
    ...session,
    restaurantId: restaurant.id,
  };
}
