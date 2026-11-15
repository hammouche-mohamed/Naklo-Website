import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { getValidatedSession, signToken } from "@/lib/auth";
import { restaurantGuard } from "@/lib/lock";

/** Work on another branch of the same business: the session moves to it (still signed in as the owner). */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "BRN-006" }, { status: 401 });
  if (!["RESTAURANT_OWNER", "ADMIN"].includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "BRN-007" }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  const [cur, target] = await Promise.all([
    prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { organizationId: true } }),
    prisma.restaurant.findUnique({ where: { id: String(body.restaurantId ?? "") }, select: { id: true, slug: true, organizationId: true } }),
  ]);
  if (!cur?.organizationId || !target || target.organizationId !== cur.organizationId) {
    return NextResponse.json({ error: "This branch does not belong to your business.", code: "BRN-008" }, { status: 403 });
  }

  const guard = await restaurantGuard(target.id);
  const locked = guard.lock;
  const token = await signToken({ ...session, epoch: guard.epoch, locked: locked ?? undefined, restaurantId: target.id, restaurantSlug: target.slug, staffId: undefined, staffName: undefined });
  (await cookies()).set("naklo_session", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });
  return NextResponse.json({ success: true });
}
