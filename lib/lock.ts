import { prisma } from "@/lib/db";
import { lockOf, subscriptionState, type Lock } from "@/lib/subscription";

/**
 * Is this restaurant locked (subscription not paid after the grace period, or paused)?
 * Short in-memory cache so the checks on every API call stay cheap; payments, pauses and resumes clear it.
 */
// One store for the whole server process (the proxy and every route are bundled separately; a plain module-level Map would be copied,
// and clearing it from a route would not clear the proxy's copy).
const shared = globalThis as unknown as { __nakloLock?: Map<string, { at: number; lock: Lock | null; epoch: number }> };
const cache = (shared.__nakloLock ??= new Map());
const TTL = 15_000;

/** The lock plus the session epoch (bumped on password / code resets so older sessions can be refused). */
export async function restaurantGuard(restaurantId: string): Promise<{ lock: Lock | null; epoch: number }> {
  const hit = cache.get(restaurantId);
  if (hit && Date.now() - hit.at < TTL) return { lock: hit.lock, epoch: hit.epoch };
  const r = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    select: { active: true, isAccessDisabled: true, subscriptionEndDate: true, planExpiresAt: true, pausedAt: true, pausedDaysLeft: true, pausedMsLeft: true, sessionEpoch: true },
  });
  const lock = r ? lockOf(subscriptionState(r).state) : null;
  const epoch = r?.sessionEpoch ?? 0;
  cache.set(restaurantId, { at: Date.now(), lock, epoch });
  return { lock, epoch };
}

export const clearLock = (restaurantId: string) => void cache.delete(restaurantId);

/** What a locked restaurant can still reach: pay, resume, contact support, switch branch, and read its own header info. */
const OPEN_WHEN_LOCKED = ["/subscription", "/support", "/login", "/select-role", "/api/auth", "/api/plans", "/api/admin/subscription", "/api/admin/support", "/api/admin/branches", "/api/admin/settings"];
export const openWhenLocked = (pathname: string, method = "GET") => {
  if (pathname.startsWith("/api/admin/settings") && method !== "GET") return false;
  return OPEN_WHEN_LOCKED.some((p) => pathname === p || pathname.startsWith(p + "/"));
};
