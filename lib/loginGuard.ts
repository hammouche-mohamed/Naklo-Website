/**
 * Brute-force protection for sign-in, per ACCOUNT (the per-IP limit alone is not enough: an attacker can rotate IPs).
 * Wrong passwords in a row, and the wait before the next try:
 *   1st, 2nd, 3rd  no wait          7th  10 min
 *   after the 3rd  15 seconds       8th  15 min
 *   after the 4th  60 seconds       9th  20 min
 *   after the 5th  3 minutes        10th 25 min   ... and so on, 5 more minutes each time (never more than 12 hours)
 *   after the 6th  5 minutes
 * - tries made during a wait are refused and do not make it longer,
 * - the same answer whether or not the e-mail exists (no account enumeration),
 * - a correct password clears the count; so does 24 hours without a wrong try.
 * In memory, per server instance (like lib/rateLimit.ts): put a shared store behind it if Naklo ever runs on several servers.
 */
interface Entry {
  fails: number;
  lockedUntil: number;
  lastFail: number;
}
const shared = globalThis as unknown as { __nakloLogins?: Map<string, Entry> };
const accounts = (shared.__nakloLogins ??= new Map<string, Entry>());

const FREE_TRIES = 3;
const STEPS_SECONDS = [15, 60, 180, 300, 600, 900]; // after the 3rd, 4th, 5th, 6th, 7th, 8th wrong try
const MAX_MINUTES = 12 * 60;
const RESET_AFTER = 24 * 3_600_000;

const key = (email: string) => email.trim().toLowerCase().slice(0, 200);

/** Seconds to wait after the n-th wrong password in a row (0 = none). */
export function waitSeconds(n: number): number {
  if (n < FREE_TRIES) return 0;
  const i = n - FREE_TRIES;
  if (i < STEPS_SECONDS.length) return STEPS_SECONDS[i];
  return Math.min(MAX_MINUTES, 20 + 5 * (i - STEPS_SECONDS.length)) * 60; // 20, 25, 30 ... minutes
}

/** Milliseconds left on a wait (0 = free to try). */
export function loginLockedFor(email: string, now = Date.now()): number {
  const e = accounts.get(key(email));
  return e && e.lockedUntil > now ? e.lockedUntil - now : 0;
}

export function loginFailed(email: string, now = Date.now()) {
  const k = key(email);
  const e = accounts.get(k) ?? { fails: 0, lockedUntil: 0, lastFail: 0 };
  if (now - e.lastFail > RESET_AFTER) e.fails = 0;
  e.fails++;
  e.lastFail = now;
  e.lockedUntil = now + waitSeconds(e.fails) * 1000;
  accounts.set(k, e);
  if (accounts.size > 5000) for (const [kk, v] of accounts) if (v.lockedUntil < now && now - v.lastFail > RESET_AFTER) accounts.delete(kk);
}

export function loginSucceeded(email: string) {
  accounts.delete(key(email));
}

export function lockMessage(ms: number) {
  const s = Math.max(1, Math.ceil(ms / 1000));
  if (s < 60) return `Too many wrong tries. Try again in ${s} second(s).`;
  if (s < 3600) return `Too many wrong tries. Try again in ${Math.ceil(s / 60)} minute(s).`;
  const h = Math.floor(s / 3600), m = Math.ceil((s % 3600) / 60);
  return `Too many wrong tries. Try again in ${h} hour(s)${m && m < 60 ? ` ${m} minute(s)` : ""}.`;
}
