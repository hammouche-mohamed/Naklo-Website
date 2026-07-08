import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? "naklo-super-secret-jwt-key-2026"
);

export const COOKIE_NAME = "naklo_session";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
  restaurantId: string | null;
  restaurantSlug: string | null;
  selectedRole?: string;
}

export async function signToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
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
  return verifyToken(token);
}

/** Get the session from a NextRequest (used in middleware) */
export async function getSessionFromRequest(
  request: NextRequest
): Promise<SessionPayload | null> {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

/** Resolve a valid restaurant-backed session using either restaurantId or slug */
export async function getValidatedSession(
  request: NextRequest
): Promise<SessionPayload | null> {
  const session = await getSessionFromRequest(request);
  if (!session) return null;

  if (session.restaurantId) {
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
