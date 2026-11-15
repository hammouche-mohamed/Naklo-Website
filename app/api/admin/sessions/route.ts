import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { isOwnerSession } from "@/lib/roles";
import { activeSince, revokeSessions } from "@/lib/sessions";
import { audit, actorOf } from "@/lib/audit";

/**
 * The devices signed in to THIS restaurant: the owner's, the kitchen's, each waiter's.
 * GET: list.  POST { id } signs one device out; { all: true } signs out every other device.  Owner only.
 */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "SES-001" }, { status: 401 });
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Forbidden", code: "SES-002" }, { status: 403 });
  const rows = await prisma.authSession.findMany({ where: { restaurantId: session.restaurantId, revokedAt: null }, orderBy: { lastSeenAt: "desc" }, take: 100 });
  const live = rows.filter((s) => s.lastSeenAt >= activeSince(s.role));
  return NextResponse.json({
    current: session.sid ?? null,
    sessions: live.map((s) => ({ id: s.id, role: s.role, name: s.staffName || s.name, ip: s.ip, device: s.device, createdAt: s.createdAt, lastSeenAt: s.lastSeenAt })),
  });
}

export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "SES-003" }, { status: 401 });
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Forbidden", code: "SES-004" }, { status: 403 });
  const body = await request.json().catch(() => ({}));

  if (body.all === true) {
    const n = await revokeSessions({ restaurantId: session.restaurantId, exceptId: session.sid }, "owner");
    await audit(session.restaurantId, actorOf(session), "access.sessions_revoke_all", `${n} other device(s) signed out`);
    return NextResponse.json({ success: true, count: n });
  }
  const id = String(body.id ?? "");
  const own = await prisma.authSession.findFirst({ where: { id, restaurantId: session.restaurantId }, select: { id: true, role: true, staffName: true, device: true } });
  if (!own) return NextResponse.json({ error: "Not found", code: "SES-005" }, { status: 404 });
  const n = await revokeSessions({ id: own.id }, "owner");
  await audit(session.restaurantId, actorOf(session), "access.session_revoke", `${own.staffName || own.role || "device"} · ${own.device ?? ""}`, own.id);
  return NextResponse.json({ success: true, count: n, self: own.id === session.sid });
}
