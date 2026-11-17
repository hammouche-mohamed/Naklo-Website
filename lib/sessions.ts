import { prisma } from "@/lib/db";
import { deviceOf } from "@/lib/accessLog";
import { clientIp } from "@/lib/rateLimit";

/**
 * Server-side record of every signed-in device. The cookie (a signed token) carries the session id; every request checks that the
 * id was not revoked, so "sign out this device" works within seconds even though the cookie itself is still valid.
 * The check is cached for 20 s per instance, so it adds almost nothing to a request.
 */
const g = globalThis as unknown as { __nakloSess?: Map<string, { ok: boolean; at: number }>; __nakloSeen?: Map<string, number>; __nakloSeenTimer?: ReturnType<typeof setTimeout> | null };
const cache = (g.__nakloSess ??= new Map());
const seen = (g.__nakloSeen ??= new Map());
const TTL = 20_000;

/** How long a session may stay unused before it no longer counts as signed in (matches the cookie lifetime). */
export const idleDays = (role: string | null | undefined) => (role === "KITCHEN" || role === "WAITER" || role === "CASHIER" ? 90 : 7);

export async function createSession(p: { userId: string; email: string; name?: string | null; role: string; restaurantId?: string | null; restaurantName?: string | null; headers: Headers }): Promise<string> {
  const row = await prisma.authSession.create({
    data: { userId: p.userId, email: p.email, name: p.name ?? null, role: p.role, restaurantId: p.restaurantId ?? null, restaurantName: p.restaurantName ?? null, ip: clientIp(p.headers).slice(0, 64), device: deviceOf(p.headers.get("user-agent")) },
  });
  cache.set(row.id, { ok: true, at: Date.now() });
  return row.id;
}

async function flushSeen() {
  g.__nakloSeenTimer = null;
  const batch = [...seen.entries()];
  seen.clear();
  for (const [id, t] of batch) await prisma.authSession.updateMany({ where: { id, revokedAt: null }, data: { lastSeenAt: new Date(t) } }).catch(() => {});
}

/** Is this session still allowed? (false once it was signed out / revoked). Unknown ids are refused. */
export async function sessionValid(sid: string): Promise<boolean> {
  const hit = cache.get(sid);
  const now = Date.now();
  if (hit && now - hit.at < TTL) {
    if (hit.ok) {
      seen.set(sid, now);
      if (!g.__nakloSeenTimer) g.__nakloSeenTimer = setTimeout(flushSeen, 60_000);
    }
    return hit.ok;
  }
  let ok = true; // a database hiccup must never sign everybody out
  try {
    const row = await prisma.authSession.findUnique({ where: { id: sid }, select: { revokedAt: true } });
    ok = !!row && !row.revokedAt;
  } catch {
    return hit?.ok ?? true;
  }
  if (cache.size > 20_000) cache.clear();
  cache.set(sid, { ok, at: now });
  if (ok) {
    seen.set(sid, now);
    if (!g.__nakloSeenTimer) g.__nakloSeenTimer = setTimeout(flushSeen, 60_000);
  }
  return ok;
}

/** The role was chosen on this device (owner / kitchen / waiter by name). */
export async function setSessionRole(sid: string | undefined, role: string, staffName?: string | null) {
  if (!sid) return;
  await prisma.authSession.updateMany({ where: { id: sid, revokedAt: null }, data: { role, staffName: staffName ?? null } }).catch(() => {});
}

export async function revokeSessions(where: { id?: string; restaurantId?: string; userId?: string; exceptId?: string }, by: "self" | "owner" | "platform" | "security") {
  const rows = await prisma.authSession.findMany({
    where: { revokedAt: null, ...(where.id ? { id: where.id } : {}), ...(where.restaurantId ? { restaurantId: where.restaurantId } : {}), ...(where.userId ? { userId: where.userId } : {}), ...(where.exceptId ? { id: { not: where.exceptId } } : {}) },
    select: { id: true },
    take: 2000,
  });
  if (!rows.length) return 0;
  const ids = rows.map((r) => r.id);
  await prisma.authSession.updateMany({ where: { id: { in: ids } }, data: { revokedAt: new Date(), revokedBy: by } });
  for (const id of ids) cache.set(id, { ok: false, at: Date.now() }); // this instance knows at once; the others within 20 s
  return ids.length;
}

/** Only sessions that were used recently count as "signed in". */
export function activeSince(role: string | null | undefined) {
  return new Date(Date.now() - idleDays(role) * 86_400_000);
}

export async function pruneSessions() {
  const day = 86_400_000;
  await prisma.authSession.deleteMany({ where: { OR: [{ lastSeenAt: { lt: new Date(Date.now() - 100 * day) } }, { revokedAt: { lt: new Date(Date.now() - 30 * day) } }] } });
}
