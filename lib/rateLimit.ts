/**
 * Distributed sliding-window limiter. Redis is preferred for atomic operations
 * across PM2 instances. The process memory map is a bounded fallback only when
 * Redis is unavailable or not configured.
 */
// shared by every route in the process (routes are bundled separately: a module-level Map would give each route its own counters)
const shared = globalThis as unknown as { __nakloHits?: Map<string, number[]> };
const hits = (shared.__nakloHits ??= new Map<string, number[]>());
let lastSweep = 0;

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const { redisClient } = await import("@/lib/redis");
  const redis = redisClient();
  if (redis) {
    try {
      if (redis.status === "wait") await redis.connect();
      const redisKey = `naklo:ratelimit:${key}`;
      const count = await redis.eval(
        "local c=redis.call('INCR',KEYS[1]); if c==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]) end; return c",
        1,
        redisKey,
        String(windowMs)
      ) as number;
      if (count <= limit) return true;
      return false;
    } catch {
      // Redis outage: bounded process-local fallback keeps the app available.
    }
  }
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  // sweep dead keys at most every 30 s: sweeping on every call cost ~1 ms per request once tens of thousands of addresses were tracked
  if (hits.size > 5000 && now - lastSweep > 30_000) {
    lastSweep = now;
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  }
  return true;
}

/**
 * The address a limit is counted against. X-Forwarded-For is written by the CLIENT too, so its first entry can be anything:
 * an attacker would rotate it to dodge every limit. Only the entries added by OUR proxy are trustworthy, i.e. counted
 * from the right. TRUSTED_PROXY_HOPS = how many proxies sit in front of the app (default 1 in production, 0 in development,
 * where the header is ignored). Set it to 0 if the app is exposed directly.
 */
export function clientIp(headers: Headers): string {
  const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? (process.env.NODE_ENV === "production" ? 1 : 0));
  if (hops > 0) {
    const chain = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    if (chain.length) return chain[Math.max(0, chain.length - hops)];
    return headers.get("x-real-ip") || "unknown";
  }
  return "local";
}
