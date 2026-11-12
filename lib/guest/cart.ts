"use client";

import { useSyncExternalStore } from "react";

/** One option set on a menu item, parsed from its JSON columns */
export interface ItemSize { name: string; extraPrice: number }
export interface ItemExtra { name: string; price?: number; nameAr?: string; nameEn?: string }

export interface CartLine {
  /** unique per item + options combination */
  key: string;
  menuItemId: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  image?: string | null;
  unitPrice: number;
  qty: number;
  size?: string | null;
  extras: ItemExtra[];
  without: string[];
  /** translations of the chosen / removed ingredient names, so the cart reads in the guest's language */
  labels?: Record<string, { nameAr?: string; nameEn?: string }>;
}

/** An ingredient name in the guest's language (the stored name is the base one, which the server matches on). */
export function lineLabel(l: Pick<CartLine, "labels">, name: string, lang: "fr" | "en" | "ar"): string {
  const t = l.labels?.[name];
  return (lang === "ar" ? t?.nameAr : lang === "en" ? t?.nameEn : undefined) || name;
}

const CART_KEY = "naklo_cart_v2";
const ORDERS_KEY = "naklo_my_orders";

let lines: CartLine[] = [];
let loaded = false;
const listeners = new Set<() => void>();
const EMPTY: CartLine[] = [];

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) lines = parsed;
    }
  } catch {}
}

function commit(next: CartLine[]) {
  lines = next;
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  load();
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CART_KEY) {
      loaded = false;
      load();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshot() {
  load();
  return lines;
}

export function useCart() {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

export function lineKey(menuItemId: string, size: string | null | undefined, extras: ItemExtra[], without: string[]) {
  const ex = extras.map((e) => e.name).sort().join("+");
  const wo = [...without].sort().join("+");
  return `${menuItemId}|${size ?? ""}|${ex}|${wo}`;
}

export const cart = {
  add(line: Omit<CartLine, "key" | "qty">, qty = 1) {
    const key = lineKey(line.menuItemId, line.size, line.extras, line.without);
    const existing = lines.find((l) => l.key === key);
    commit(
      existing
        ? lines.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
        : [...lines, { ...line, key, qty }]
    );
  },
  setQty(key: string, qty: number) {
    commit(qty <= 0 ? lines.filter((l) => l.key !== key) : lines.map((l) => (l.key === key ? { ...l, qty } : l)));
  },
  /** Decrement the most recently added line for a menu item */
  removeOne(menuItemId: string) {
    const target = [...lines].reverse().find((l) => l.menuItemId === menuItemId);
    if (target) cart.setQty(target.key, target.qty - 1);
  },
  clear() {
    commit([]);
  },
};

export function cartCount(ls: CartLine[]) {
  return ls.reduce((s, l) => s + l.qty, 0);
}
export function cartTotal(ls: CartLine[]) {
  return ls.reduce((s, l) => s + l.unitPrice * l.qty, 0);
}

/* ── Orders placed from this device ───────────────────────── */
export interface MyOrderRef { id: string; at: string }

export function rememberOrder(id: string) {
  try {
    const list: MyOrderRef[] = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    const next = [{ id, at: new Date().toISOString() }, ...list.filter((o) => o.id !== id)].slice(0, 20);
    localStorage.setItem(ORDERS_KEY, JSON.stringify(next));
  } catch {}
}

export function myOrders(): MyOrderRef[] {
  try {
    const list = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/* ── Session context set by the QR scan route ─────────────── */
export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
