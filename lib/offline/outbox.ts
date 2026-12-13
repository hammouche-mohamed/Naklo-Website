"use client";

/**
 * Offline outbox. When a staff device can't reach the server, orders and kitchen
 * status changes are kept here (localStorage) and sent in order as soon as the
 * connection is back. New orders carry a clientRef so a retry never duplicates them.
 */
import { useSyncExternalStore } from "react";

export interface OutboxItem {
  id: string;
  url: string;
  method: "POST" | "PATCH";
  body: unknown;
  at: number;
  attempts?: number;
}
export interface OutboxState {
  /** actions waiting to be sent */
  pending: number;
  /** false when the last request to the server failed */
  online: boolean;
  /** true while queued actions are being sent */
  sending: boolean;
  /** actions the server refused (e.g. a dish was removed meanwhile) */
  rejected: number;
  /** actions delivered in the last few seconds (for a short "all sent" message) */
  justSent: number;
}

const KEY = "naklo_outbox_v1";
const PING_MS = 15000;

let items: OutboxItem[] = [];
let state: OutboxState = { pending: 0, online: true, sending: false, rejected: 0, justSent: 0 };
let started = false;
let flushing = false;
const listeners = new Set<() => void>();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    items = Array.isArray(parsed) ? parsed : [];
  } catch {
    items = [];
  }
  state = { ...state, pending: items.length };
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {}
}
function set(patch: Partial<OutboxState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** Network failure (as opposed to the server answering with an error). */
const isNetworkError = (e: unknown) => e instanceof TypeError || (e instanceof DOMException && e.name === "AbortError");

async function send(it: OutboxItem): Promise<"sent" | "rejected" | "retry"> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    let res: Response;
    try {
      res = await fetch(it.url, { method: it.method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(it.body), signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    set({ online: true });
    it.attempts = (it.attempts ?? 0) + 1;
    if ((it.attempts ?? 0) >= 20 && res.status === 429) return "rejected";
    if (res.ok) return "sent";
    // 4xx: the server understood and refused; retrying the same request can't help
    return res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429 && res.status !== 401 ? "rejected" : "retry";
  } catch (e) {
    if (isNetworkError(e)) set({ online: false });
    return "retry";
  }
}

export async function flushOutbox() {
  if (flushing || items.length === 0) return;
  flushing = true;
  set({ sending: true });
  let sent = 0;
  let rejected = 0;
  try {
    while (items.length) {
      const outcome = await send(items[0]);
      if (outcome === "retry") {
        items[0].attempts = (items[0].attempts ?? 0) + 1;
        save();
        break;
      }
      items = items.slice(1);
      save();
      outcome === "sent" ? sent++ : rejected++;
      set({ pending: items.length });
    }
  } finally {
    flushing = false;
    set({ sending: false, pending: items.length, rejected: state.rejected + rejected, justSent: sent });
    if (sent || rejected) window.dispatchEvent(new CustomEvent("naklo:outbox", { detail: { sent, rejected } }));
    if (sent) setTimeout(() => set({ justSent: 0 }), 4000);
  }
}

/**
 * Send a request now; if the server can't be reached keep it for later.
 * Resolves { queued: true } when it was kept, otherwise the real Response.
 */
export async function sendOrQueue(url: string, method: "POST" | "PATCH", body: Record<string, unknown>): Promise<{ queued: true } | { queued: false; res: Response }> {
  // Anything already waiting goes first so actions keep their order
  if (items.length) {
    queue(url, method, body);
    flushOutbox();
    return { queued: true };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    let res: Response;
    try {
      res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
    set({ online: true });
    return { queued: false, res };
  } catch (e) {
    if (!isNetworkError(e)) throw e;
    set({ online: false });
    queue(url, method, body);
    return { queued: true };
  }
}

function queue(url: string, method: "POST" | "PATCH", body: unknown) {
  items = [...items, { id: newId(), url, method, body, at: Date.now() }];
  save();
  set({ pending: items.length });
}

async function ping() {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    set({ online: res.ok || res.status < 500 });
  } catch {
    set({ online: false });
  }
  if (state.online) flushOutbox();
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  load();
  window.addEventListener("online", ping);
  window.addEventListener("offline", () => set({ online: false }));
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && ping());
  setInterval(() => document.visibilityState === "visible" && ping(), PING_MS);
  if (!navigator.onLine) set({ online: false });
  if (items.length) flushOutbox();
}

export function dismissRejected() {
  set({ rejected: 0 });
}

const subscribe = (cb: () => void) => {
  start();
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const SERVER: OutboxState = { pending: 0, online: true, sending: false, rejected: 0, justSent: 0 };

export function useOutbox(): OutboxState {
  return useSyncExternalStore(subscribe, () => state, () => SERVER);
}

/** Tell the service worker to forget private screens and saved data (call on logout). Waiting orders are kept so none is lost. */
export function clearOfflineData() {
  try {
    navigator.serviceWorker?.controller?.postMessage("clear-data");
  } catch {}
}
