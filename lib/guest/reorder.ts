"use client";

import { useSyncExternalStore } from "react";
import { cart, parseJsonArray, type ItemExtra, type ItemSize } from "@/lib/guest/cart";
import { discounted } from "@/lib/guest/promo";
import { parseIngredients } from "@/lib/ingredients";
import type { GuestMenuItem } from "@/components/guest/types";

/* Everything here lives on the guest's own phone: no account, nothing to sign in to. */

const LINES_KEY = "naklo_order_lines";
const FAVS_KEY = "naklo_favorites";

export interface SavedLine {
  menuItemId: string;
  qty: number;
  size: string | null;
  extras: string[];
  without: string[];
}
interface SavedOrder {
  slug: string;
  lines: SavedLine[];
}

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

/** Keep what was in the cart when the order was sent, so "order again" can rebuild it exactly. */
export function saveOrderLines(orderId: string, slug: string, lines: { menuItemId: string; qty: number; size?: string | null; extras: ItemExtra[]; without: string[] }[]) {
  try {
    const all = read<Record<string, SavedOrder>>(LINES_KEY, {});
    all[orderId] = { slug, lines: lines.map((l) => ({ menuItemId: l.menuItemId, qty: l.qty, size: l.size ?? null, extras: l.extras.map((e) => e.name), without: l.without })) };
    const ids = Object.keys(all);
    // keep the 20 most recent (insertion order)
    ids.slice(0, Math.max(0, ids.length - 20)).forEach((k) => delete all[k]);
    localStorage.setItem(LINES_KEY, JSON.stringify(all));
  } catch {}
}

export const savedOrder = (orderId: string): SavedOrder | null => read<Record<string, SavedOrder>>(LINES_KEY, {})[orderId] ?? null;

export const currentSlug = (): string | null => {
  try {
    return localStorage.getItem("naklo_restaurant_slug");
  } catch {
    return null;
  }
};

/**
 * Put a past order back in the cart at today's prices and availability.
 * Dishes that are gone are skipped; options that no longer exist are dropped.
 */
export async function reorder(orderId: string): Promise<{ added: number; skipped: number } | null> {
  const saved = savedOrder(orderId);
  const slug = currentSlug();
  if (!saved || !slug || saved.slug !== slug) return null;
  let tableId: string | null = null;
  try {
    tableId = document.cookie.match(/(?:^|; )naklo_table_id=([^;]*)/)?.[1] ?? null;
  } catch {}
  const res = await fetch(`/api/restaurants/${encodeURIComponent(slug)}/menu${tableId ? `?tableId=${encodeURIComponent(tableId)}` : ""}`, { cache: "no-store" });
  if (!res.ok) return null;
  const data = await res.json();
  const byId = new Map<string, GuestMenuItem>();
  for (const c of data.categories ?? []) for (const i of c.items ?? []) byId.set(i.id, i);

  let added = 0;
  let skipped = 0;
  for (const l of saved.lines) {
    const item = byId.get(l.menuItemId);
    if (!item || !item.available) {
      skipped++;
      continue;
    }
    const sizes = parseJsonArray<ItemSize>(item.sizes);
    const size = sizes.length ? sizes.find((s) => s.name === l.size) ?? sizes[0] : null;
    const all = parseIngredients(item.ingredients);
    const extras: ItemExtra[] = all.filter((i) => i.kind === "extra" && l.extras.includes(i.name)).map((i) => ({ name: i.name, price: i.price }));
    const removable = new Set(all.filter((i) => i.kind === "default").map((i) => i.name));
    const without = l.without.filter((n) => removable.has(n));
    const full = item.price + (size?.extraPrice ?? 0) + extras.reduce((s, e) => s + (e.price ?? 0), 0);
    const labels = Object.fromEntries(all.filter((i) => extras.some((e) => e.name === i.name) || without.includes(i.name)).map((i) => [i.name, { nameAr: i.nameAr, nameEn: i.nameEn }]));
    cart.add({ menuItemId: item.id, name: item.name, nameAr: item.nameAr, nameEn: item.nameEn, image: item.image, unitPrice: discounted(full, item.promo), size: size?.name ?? null, extras, without, labels }, l.qty);
    added++;
  }
  return { added, skipped };
}

/* ── Favorites: a heart on a dish, remembered on this phone ───────────────── */
let favs: string[] = [];
let favsLoaded = false;
const favListeners = new Set<() => void>();
const NONE: string[] = [];

function loadFavs() {
  if (favsLoaded || typeof window === "undefined") return;
  favsLoaded = true;
  const v = read<unknown>(FAVS_KEY, []);
  favs = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function toggleFavorite(id: string) {
  loadFavs();
  favs = favs.includes(id) ? favs.filter((x) => x !== id) : [id, ...favs].slice(0, 100);
  try {
    localStorage.setItem(FAVS_KEY, JSON.stringify(favs));
  } catch {}
  favListeners.forEach((l) => l());
}

export function useFavorites(): string[] {
  return useSyncExternalStore(
    (cb) => {
      loadFavs();
      favListeners.add(cb);
      return () => favListeners.delete(cb);
    },
    () => {
      loadFavs();
      return favs;
    },
    () => NONE
  );
}
