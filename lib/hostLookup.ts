import { prisma } from "@/lib/db";
import { restaurantGuard } from "@/lib/lock";
import { isLookupName } from "@/lib/hosts";

/** What a restaurant address (the first label of the host) leads to. */
export type HostTarget =
  | { kind: "ok"; slug: string }
  | { kind: "unavailable" } // the restaurant exists but is closed (subscription ended / paused / suspended)
  | { kind: "moved"; slug: string } // the restaurant changed its address: send the visitor to the new one
  | { kind: "missing" };

// One store for the whole server process (the proxy and the routes are bundled separately, see lib/lock.ts).
const shared = globalThis as unknown as { __nakloHosts?: Map<string, { at: number; v: HostTarget }> };
const cache = (shared.__nakloHosts ??= new Map());
const TTL = 60_000;
const MAX = 5000; // random names tried by bots must not fill the memory

export const clearHostCache = (...slugs: string[]) => slugs.forEach((s) => cache.delete(s));

export async function resolveHost(label: string): Promise<HostTarget> {
  const hit = cache.get(label);
  if (hit && Date.now() - hit.at < TTL) return hit.v;

  let v: HostTarget;
  if (!isLookupName(label)) {
    v = { kind: "missing" }; // not even a possible name (reserved, wrong characters): no database call
  } else {
    try {
      const r = await prisma.restaurant.findUnique({ where: { slug: label }, select: { id: true, slug: true, active: true, isAccessDisabled: true } });
      if (r) {
        const locked = !r.active || r.isAccessDisabled || (await restaurantGuard(r.id)).lock !== null;
        v = locked ? { kind: "unavailable" } : { kind: "ok", slug: r.slug };
      } else {
        const old = await prisma.slugAlias.findUnique({ where: { slug: label } });
        const now = old ? await prisma.restaurant.findUnique({ where: { id: old.restaurantId }, select: { slug: true } }) : null;
        v = now ? { kind: "moved", slug: now.slug } : { kind: "missing" };
      }
    } catch {
      return { kind: "unavailable" }; // database trouble: do not cache, do not pretend the restaurant does not exist
    }
  }
  if (cache.size >= MAX) cache.clear();
  cache.set(label, { at: Date.now(), v });
  return v;
}
