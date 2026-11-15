/**
 * Tiny in-memory sliding-window limiter for public endpoints (orders, waiter
 * calls, login). Per server instance — good enough to stop casual abuse; put a
 * shared store (Redis) behind it if Naklo ever runs on several instances.
 */
// shared by every route in the process (routes are bundled separately: a module-level Map would give each route its own counters)
const shared = globalThis as unknown as { __nakloHits?: Map<string, number[]> };
const hits = (shared.__nakloHits ??= new Map<string, number[]>());
let lastSweep = 0;

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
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
