/**
 * Promotions: automatic offers (happy hour, -20% on a category...) and offers that need a code.
 * The server is the only judge of prices: the menu only displays what this file computes.
 */
export interface PromoLike {
  id: string;
  name: string;
  kind: string; // percent | fixed
  value: number;
  scope: string; // all | category | dish
  categoryId: string | null;
  menuItemId: string | null;
  code: string | null;
  startsAt: Date | string | null;
  endsAt: Date | string | null;
  days: string | null;
  fromTime: string | null;
  toTime: string | null;
  active: boolean;
}

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Is this promotion running right now? (active flag, dates, weekday, happy-hour window) */
export function isLive(p: PromoLike, now = new Date()): boolean {
  if (!p.active) return false;
  if (p.startsAt && now < new Date(p.startsAt)) return false;
  if (p.endsAt && now > new Date(p.endsAt)) return false;
  if (p.days) {
    try {
      const d = JSON.parse(p.days);
      if (Array.isArray(d) && d.length && !d.includes(now.getDay())) return false;
    } catch {}
  }
  if (p.fromTime && p.toTime) {
    const cur = now.getHours() * 60 + now.getMinutes();
    const from = mins(p.fromTime);
    const to = mins(p.toTime);
    const inside = from <= to ? cur >= from && cur < to : cur >= from || cur < to; // a window may pass midnight
    if (!inside) return false;
  }
  return true;
}

export const matchesDish = (p: PromoLike, dish: { id: string; categoryId: string }) =>
  p.scope === "all" || (p.scope === "category" && p.categoryId === dish.categoryId) || (p.scope === "dish" && p.menuItemId === dish.id);

/** Amount taken off one unit priced `unit`. */
export const amountOff = (p: PromoLike, unit: number) => Math.max(0, Math.min(unit, p.kind === "fixed" ? Math.round(p.value) : Math.round((unit * Math.min(100, p.value)) / 100)));

/**
 * Best live promotion for a dish. Offers with a code only count when `code` matches.
 * One promotion per line (no stacking): the one that saves the most.
 */
export function bestPromo<T extends PromoLike>(promos: T[], dish: { id: string; categoryId: string }, unit: number, code: string | null, now = new Date()): { promo: T | null; amount: number } {
  const c = code?.trim().toUpperCase() || null;
  let best: { promo: T | null; amount: number } = { promo: null, amount: 0 };
  for (const p of promos) {
    if (!isLive(p, now) || !matchesDish(p, dish)) continue;
    if (p.code && p.code.trim().toUpperCase() !== c) continue;
    const a = amountOff(p, unit);
    if (a > best.amount) best = { promo: p, amount: a };
  }
  return best;
}

/** Is there a live promotion with this code? (so a wrong code can be reported instead of silently ignored) */
export const codeExists = (promos: PromoLike[], code: string, now = new Date()) =>
  promos.some((p) => p.code && p.code.trim().toUpperCase() === code.trim().toUpperCase() && isLive(p, now));
