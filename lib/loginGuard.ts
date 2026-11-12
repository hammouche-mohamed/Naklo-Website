/**
 * Brute-force protection for sign-in, per ACCOUNT (the per-IP limit alone is not enough: an attacker can rotate IPs).
 *  - 5 wrong passwords within 15 minutes lock that e-mail for 15 minutes,
 *  - each further lock within 24 hours doubles (15 → 30 → 60 → 120 min, max 2 h),
 *  - the same message is shown whether or not the e-mail exists (no account enumeration),
 *  - a correct password clears the counter.
 * In memory, per server instance (like lib/rateLimit.ts): put a shared store behind it if Naklo ever runs on several servers.
 */
interface Entry {
  fails: number[];
  lockedUntil: number;
  locks: number;
  lastLock: number;
}
const shared = globalThis as unknown as { __nakloLogins?: Map<string, Entry> };
const accounts = (shared.__nakloLogins ??= new Map<string, Entry>());

const MAX_FAILS = 5;
const WINDOW = 15 * 60_000;
const BASE_LOCK = 15 * 60_000;
const MAX_LOCK = 120 * 60_000;
const RESET_AFTER = 24 * 3_600_000;

const key = (email: string) => email.trim().toLowerCase().slice(0, 200);

/** Milliseconds left on a lock (0 = free to try). */
export function loginLockedFor(email: string, now = Date.now()): number {
  const e = accounts.get(key(email));
  return e && e.lockedUntil > now ? e.lockedUntil - now : 0;
}

export function loginFailed(email: string, now = Date.now()) {
  const k = key(email);
  const e = accounts.get(k) ?? { fails: [], lockedUntil: 0, locks: 0, lastLock: 0 };
  if (now - e.lastLock > RESET_AFTER) e.locks = 0;
  e.fails = [...e.fails.filter((t) => now - t < WINDOW), now];
  if (e.fails.length >= MAX_FAILS) {
    e.lockedUntil = now + Math.min(MAX_LOCK, BASE_LOCK * 2 ** e.locks);
    e.locks++;
    e.lastLock = now;
    e.fails = [];
  }
  accounts.set(k, e);
  if (accounts.size > 5000) for (const [kk, v] of accounts) if (v.lockedUntil < now && now - (v.fails.at(-1) ?? 0) > WINDOW) accounts.delete(kk);
}

export function loginSucceeded(email: string) {
  const e = accounts.get(key(email));
  if (e) {
    e.fails = [];
    e.lockedUntil = 0;
  }
}

export const lockMessage = (ms: number) => `Too many attempts. Try again in ${Math.max(1, Math.ceil(ms / 60_000))} minute(s).`;
