"use client";

/**
 * Watches every call a staff / owner screen makes to our own API and tells the person, in one place, when something is wrong
 * that the screen itself would not say: a screen that cannot load its data otherwise looks exactly like an empty one
 * ("Aucun ticket" while the server is down).
 *
 *   expired : the sign-in ended (cut off by the owner, password changed, too old): nothing will load until they sign in again
 *   server  : the server answers with an error, or cannot be reached while the device itself is online
 *   denied  : a screen asked for something this account may not see (shown for a few seconds)
 *
 * Started once, when ConnectionBanner is first loaded. It never changes a request or a response.
 */
import { useSyncExternalStore } from "react";

export type Trouble = "expired" | "replaced" | "server" | "denied" | null;

let trouble: Trouble = null;
let installed = false;
let deniedTimer: ReturnType<typeof setTimeout> | null = null;
let checking = false;
let retryTimer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function set(next: Trouble) {
  if (next === trouble) return;
  // the sign-in having ended matters more than anything else
  if (trouble === "expired" && next !== null) return;
  // a refusal never hides a server problem
  if (trouble === "server" && next === "denied") return;
  trouble = next;
  if (deniedTimer) clearTimeout(deniedTimer);
  if (next === "denied") deniedTimer = setTimeout(() => set(null), 8000);
  listeners.forEach((l) => l());
  if (next === "server" && !retryTimer) retryTimer = setInterval(recheck, 10_000);
  if (next !== "server" && retryTimer) {
    clearInterval(retryTimer);
    retryTimer = null;
  }
}

let original: typeof fetch;
let rechecking = false;

/** Is the person still signed in? (a wrong manager password also answers 401/403, which is not the same thing) */
async function confirmExpiry() {
  if (checking) return;
  checking = true;
  try {
    const res = await original("/api/auth/session", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (data.session === null) set(data.reason === "device_replaced" ? "replaced" : "expired");
  } catch {
    /* no answer: the other checks cover it */
  } finally {
    checking = false;
  }
}

async function recheck() {
  if (rechecking || document.visibilityState !== "visible") return;
  rechecking = true;
  try {
    const res = await original("/api/auth/session", { cache: "no-store" });
    if (res.status < 500) {
      const j = res.ok ? await res.json().catch(() => ({})) : {};
      if (j.session === null) set(j.reason === "device_replaced" ? "replaced" : "expired");
      else if (trouble === "server") set(null);
    }
  } catch {
    /* still down */
  } finally {
    rechecking = false;
  }
}

// our own housekeeping calls and the sign-in screens say their own things
const IGNORED = /^\/api\/(auth\/|log-error|cron\/|webhooks\/)/;

export function installNetWatch() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  original = window.fetch.bind(window);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && trouble === "server") void recheck();
  });
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let path = "";
    try {
      const u = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
      if (u.origin === location.origin) path = u.pathname;
    } catch {}
    const watched = path.startsWith("/api/") && !IGNORED.test(path);
    const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
    try {
      const res = await original(input, init);
      if (watched) {
        if (res.status === 401) confirmExpiry();
        else if (res.status === 403 && method === "GET") set("denied");
        else if (res.status >= 500) set("server");
        else if (trouble === "server" && res.ok) set(null);
      } else if (path === "/api/auth/session" && res.ok) {
        // the regular check of the offline system doubles as the check that the sign-in is still valid
        res.clone().json().then((j) => {
          if (j?.session === null) set(j.reason === "device_replaced" ? "replaced" : "expired");
        }).catch(() => {});
      }
      return res;
    } catch (e) {
      // offline is the offline banner's business; a failure while the device says it is online is a server problem
      if (watched && navigator.onLine && !(e instanceof DOMException && e.name === "AbortError")) set("server");
      throw e;
    }
  };
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useTrouble(): Trouble {
  return useSyncExternalStore(subscribe, () => trouble, () => null);
}
