import { prisma } from "@/lib/db";
import { deviceOf } from "@/lib/accessLog";
import { clientIp } from "@/lib/rateLimit";
import { redisClient } from "@/lib/redis";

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
  const redis = redisClient();
  if (redis) void redis.set(`naklo:session:${row.id}:valid`, "1", "PX", TTL).catch(() => {});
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
  const now = Date.now();
  const redis = redisClient();
  if (redis) {
    try {
      if (redis.status === "wait") await redis.connect();
      const sharedValue = await redis.get(`naklo:session:${sid}:valid`);
      if (sharedValue === "0") {
        cache.set(sid, { ok: false, at: now });
        return false;
      }
      if (sharedValue === "1") {
        cache.set(sid, { ok: true, at: now });
        seen.set(sid, now);
        if (!g.__nakloSeenTimer) g.__nakloSeenTimer = setTimeout(flushSeen, 60_000);
        return true;
      }
    } catch {
      // Continue to the database; Redis failure alone never authorizes a session.
    }
  }

  const hit = cache.get(sid);
  if (hit && now - hit.at < TTL) {
    if (hit.ok) {
      seen.set(sid, now);
      if (!g.__nakloSeenTimer) g.__nakloSeenTimer = setTimeout(flushSeen, 60_000);
    }
    return hit.ok;
  }
  let ok = false;
  try {
    const row = await prisma.authSession.findUnique({ where: { id: sid }, select: { revokedAt: true } });
    ok = !!row && !row.revokedAt;
  } catch {
    cache.set(sid, { ok: false, at: now });
    return false;
  }
  if (cache.size > 20_000) cache.clear();
  cache.set(sid, { ok, at: now });
  if (redis) {
    void redis.set(`naklo:session:${sid}:valid`, ok ? "1" : "0", "PX", TTL).catch(() => {});
  }
  if (ok) {
    seen.set(sid, now);
    if (!g.__nakloSeenTimer) g.__nakloSeenTimer = setTimeout(flushSeen, 60_000);
  }
  return ok;
}

/** The role was chosen on this device (owner / kitchen / waiter by name). */
export async function setSessionRole(sid: string | undefined, role: string, staffName?: string | null, staffId?: string | null) {
  if (!sid) return;
  await prisma.authSession.updateMany({ where: { id: sid, revokedAt: null }, data: { role, staffName: staffName ?? null, ...(staffId ? { staffId } : {}) } }).catch(() => {});
}

/** Link a personal waiter account to exactly one active device session. */
export async function activateWaiterSession(restaurantId: string, staffId: string, staffName: string, sid: string): Promise<string | null> {
  const redis = redisClient();
  const key = `waiter-device:${restaurantId}:${staffId}`;
  let release: (() => Promise<void>) | null = null;
  if (redis) {
    try {
      if (redis.status === "wait") await redis.connect();
      const token = `${process.pid}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
      if (await redis.set(key, token, "PX", 10_000, "NX") === "OK") {
        release = async () => {
          await redis.eval(
            "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
            1,
            key,
            token
          ).catch(() => 0);
        };
      }
    } catch {
      // The database pointer below remains the source of truth if Redis is unavailable.
    }
  }

  try {
    let previousId: string | null = null;
    await prisma.$transaction(async (tx) => {
      const staff = await tx.staffMember.findFirst({
        where: { id: staffId, restaurantId, role: "WAITER", active: true },
        select: { activeSessionId: true },
      });
      if (!staff) throw new Error("STAFF_NOT_FOUND");

      previousId = staff.activeSessionId;
      await tx.staffMember.update({
        where: { id: staffId },
        data: { activeSessionId: sid },
      });
      await tx.authSession.updateMany({
        where: { id: sid, revokedAt: null },
        data: { role: "WAITER", staffId, staffName: staffName },
      });
      const revokePrevious = shouldRevokePreviousWaiterDevice(previousId, sid) ? previousId : null;
      if (revokePrevious) {
        await tx.authSession.updateMany({
          where: { id: revokePrevious, revokedAt: null },
          data: { revokedAt: new Date(), revokedBy: "device_replaced" },
        });
      }
    });

    if (shouldRevokePreviousWaiterDevice(previousId, sid)) {
      cache.set(previousId, { ok: false, at: Date.now() });
      if (redis) await redis.set(`naklo:session:${previousId}:valid`, "0", "PX", TTL).catch(() => {});
    }
    cache.set(sid, { ok: true, at: Date.now() });
    if (redis) await redis.set(`naklo:session:${sid}:valid`, "1", "PX", TTL).catch(() => {});
    return previousId;
  } finally {
    if (release) await release();
  }
}

/** Clear the active-device pointer when this device signs out or leaves waiter mode. */
export async function deactivateWaiterSession(restaurantId: string, staffId: string, sid: string): Promise<void> {
  await prisma.staffMember.updateMany({
    where: { id: staffId, restaurantId, activeSessionId: sid },
    data: { activeSessionId: null },
  }).catch(() => {});
}

export async function sessionRevocationReason(sid: string): Promise<"device_replaced" | null> {
  try {
    const session = await prisma.authSession.findUnique({
      where: { id: sid },
      select: { revokedBy: true },
    });
    return session?.revokedBy === "device_replaced" ? "device_replaced" : null;
  } catch {
    return null;
  }
}

export function shouldRevokePreviousWaiterDevice(previousId: string | null, currentId: string): boolean {
  return !!previousId && previousId !== currentId;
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
  const redis = redisClient();
  if (redis) {
    await Promise.all(ids.map((id) => redis.set(`naklo:session:${id}:valid`, "0", "PX", TTL).catch(() => {})));
  }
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
