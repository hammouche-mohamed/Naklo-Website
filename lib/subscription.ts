/**
 * Single source of truth for Naklo billing.
 *
 * A restaurant is on one PlatformPlan (restaurant.plan). Paying extends
 * subscriptionEndDate; after it ends there is a 5-day grace period, then the
 * restaurant is locked (guests can't order, staff can't sign in to work: the owner
 * only sees the payment page) until the platform admin confirms a new payment.
 * The owner can also PAUSE: the days left are frozen, nothing is charged, and the
 * restaurant is closed until it is resumed. Restaurants never activate plans themselves: they create a
 * "pending" Invoice that the platform admin approves.
 */
export const GRACE_DAYS = 5;
/** Sold in blocks of 3, 6 or 12 months ("monthly" only exists on old invoices). */
export type BillingCycle = "monthly" | "quarter" | "semi" | "yearly";
export const CYCLE_MONTHS: Record<BillingCycle, number> = { monthly: 1, quarter: 3, semi: 6, yearly: 12 };
export const SOLD_CYCLES: BillingCycle[] = ["quarter", "semi", "yearly"];

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const target = d.getMonth() + months;
  d.setMonth(target);
  if (d.getMonth() !== ((target % 12) + 12) % 12) d.setDate(0);
  return d;
}

/** The total for a block of months: the monthly price (the promo price when set) times the number of months. */
export function planPrice(plan: { priceDzd: number }, cycle: BillingCycle): number {
  return plan.priceDzd * CYCLE_MONTHS[cycle];
}

/** 0 means "no limit" for tables and waiter accounts. */
export const withinLimit = (used: number, max: number) => max <= 0 || used < max;
export const overLimit = (used: number, max: number) => max > 0 && used > max;

/**
 * The limits a restaurant really has: its plan's, plus what the platform admin added for this restaurant only.
 * The extras count only while the restaurant is still on the plan they were granted on (they are cleared when the plan changes
 * or when a renewal arrives after the subscription lapsed). An unlimited plan (0) has nothing to extend.
 */
export function effectiveLimits(
  r: { plan: string; extraTables?: number; extraWaiters?: number; extrasPlan?: string | null },
  plan: { maxTables: number; maxWaiters: number } | null
) {
  const on = !!plan && r.extrasPlan === r.plan;
  const extraTables = on && plan!.maxTables > 0 ? Math.max(0, r.extraTables ?? 0) : 0;
  const extraWaiters = on && plan!.maxWaiters > 0 ? Math.max(0, r.extraWaiters ?? 0) : 0;
  return {
    tables: plan ? (plan.maxTables > 0 ? plan.maxTables + extraTables : 0) : 10,
    waiters: plan ? (plan.maxWaiters > 0 ? plan.maxWaiters + extraWaiters : 0) : 0,
    extraTables,
    extraWaiters,
  };
}

export type SubState = "ACTIVE" | "GRACE_PERIOD" | "EXPIRED" | "SUSPENDED" | "PAUSED";

/** What blocks a restaurant's sign-in and tools: suspended, not paid (EXPIRED), or paused by its owner. */
export type Lock = "EXPIRED" | "PAUSED" | "SUSPENDED";
export const lockOf = (state: SubState): Lock | null =>
  (state === "EXPIRED" || state === "PAUSED" || state === "SUSPENDED" ? state : null);

export function subscriptionState(
  r: {
    active: boolean;
    isAccessDisabled: boolean;
    subscriptionEndDate: Date | null;
    planExpiresAt?: Date | null;
    plan?: string;
    pausedAt?: Date | null;
    pausedDaysLeft?: number | null;
    pausedMsLeft?: number | null;
  },
  now = new Date()
): { state: SubState; endDate: Date | null; daysLeft: number | null; graceDaysLeft: number | null; canOperate: boolean } {
  if (!r.active) return { state: "SUSPENDED", endDate: null, daysLeft: null, graceDaysLeft: null, canOperate: false };
  // paused by the owner: the remaining days are frozen and nothing runs
  if (r.pausedAt) return { state: "PAUSED", endDate: r.subscriptionEndDate ?? r.planExpiresAt ?? null, daysLeft: r.pausedMsLeft != null ? Math.ceil(r.pausedMsLeft / 86_400_000) : r.pausedDaysLeft ?? 0, graceDaysLeft: null, canOperate: false };
  const end = r.subscriptionEndDate ?? r.planExpiresAt ?? null;
  // No end date = free/unlimited plan
  if (!end) return { state: r.isAccessDisabled ? "EXPIRED" : "ACTIVE", endDate: null, daysLeft: null, graceDaysLeft: null, canOperate: !r.isAccessDisabled };
  const day = 86_400_000;
  const daysLeft = Math.ceil((end.getTime() - now.getTime()) / day);
  if (daysLeft > 0 && !r.isAccessDisabled) return { state: "ACTIVE", endDate: end, daysLeft, graceDaysLeft: null, canOperate: true };
  const graceEnd = new Date(end.getTime() + GRACE_DAYS * day);
  const graceDaysLeft = Math.ceil((graceEnd.getTime() - now.getTime()) / day);
  if (graceDaysLeft > 0 && !r.isAccessDisabled) return { state: "GRACE_PERIOD", endDate: end, daysLeft: 0, graceDaysLeft, canOperate: true };
  return { state: "EXPIRED", endDate: end, daysLeft: 0, graceDaysLeft: 0, canOperate: false };
}

/** Extend from the later of now / current end date, so paying early never loses days. */
export function nextEndDate(currentEnd: Date | null, cycle: BillingCycle, now = new Date()): Date {
  const base = currentEnd && currentEnd > now ? currentEnd : now;
  return addMonths(base, CYCLE_MONTHS[cycle]);
}
