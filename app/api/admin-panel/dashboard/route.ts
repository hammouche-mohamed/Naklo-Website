import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { subscriptionState, planPrice } from "@/lib/subscription";
import { getPlatformSettings } from "@/lib/platform";

const DAY = 86_400_000;

/** Platform dashboard: business numbers and restaurants that need your attention. */
export async function GET(request: NextRequest) {
  if ((await getSessionFromRequest(request))?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "PLT-001" }, { status: 401 });
  try {
    const settings = await getPlatformSettings();
    const now = new Date();
    const [restaurants, plans, paidInvoices, pending, lastOrders, histories] = await Promise.all([
      prisma.restaurant.findMany({ orderBy: { createdAt: "desc" }, include: { organization: { select: { name: true } } } }),
      prisma.platformPlan.findMany(),
      prisma.invoice.findMany({ where: { status: "paid" }, select: { amount: true, paidAt: true, restaurantId: true } }),
      prisma.invoice.findMany({ where: { status: "pending" }, include: { restaurant: { select: { name: true } } } }),
      prisma.order.groupBy({ by: ["restaurantId"], _max: { createdAt: true }, where: { status: { not: "cancelled" } } }),
      prisma.subscriptionHistory.findMany({ where: { action: "TRIAL_STARTED" }, select: { restaurantId: true, endDate: true } }),
    ]);
    const planBy = new Map(plans.map((p) => [p.id, p]));
    const lastBy = new Map(lastOrders.map((o) => [o.restaurantId, o._max.createdAt]));
    const paidBy = new Set(paidInvoices.map((i) => i.restaurantId));

    const states = { trial: 0, active: 0, grace: 0, expired: 0, suspended: 0, paused: 0 };
    let mrr = 0;
    const rows = restaurants.map((r) => {
      const st = subscriptionState(r);
      if (st.state === "SUSPENDED") states.suspended++;
      else if (st.state === "PAUSED") states.paused++;
      else if (st.state === "EXPIRED") states.expired++;
      else if (st.state === "GRACE_PERIOD") states.grace++;
      else if (r.isTrial) states.trial++;
      else states.active++;
      if ((st.state === "ACTIVE" || st.state === "GRACE_PERIOD") && !r.isTrial) mrr += planBy.get(r.plan) ? planPrice(planBy.get(r.plan)!, "monthly") : 0;
      return { r, st };
    });

    // sign-ups per week, last 8 weeks (oldest first)
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const start = new Date(now.getTime() - (7 - i) * 7 * DAY);
      start.setHours(0, 0, 0, 0);
      return { start, end: new Date(start.getTime() + 7 * DAY), signups: 0 };
    });
    restaurants.forEach((r) => weeks.forEach((w) => r.createdAt >= w.start && r.createdAt < w.end && w.signups++));

    // revenue per month, last 6 months
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, start: d, end: new Date(d.getFullYear(), d.getMonth() + 1, 1), revenue: 0 };
    });
    paidInvoices.forEach((i) => i.paidAt && months.forEach((m) => i.paidAt! >= m.start && i.paidAt! < m.end && (m.revenue += i.amount)));

    // trial -> paid conversion among trials that have already ended
    const endedTrials = histories.filter((h) => h.endDate && h.endDate < now);
    const converted = endedTrials.filter((h) => paidBy.has(h.restaurantId)).length;

    // restaurants that need attention
    const alerts: { restaurantId: string; name: string; kind: string; severity: "high" | "medium" | "low"; detail: string }[] = [];
    for (const { r, st } of rows) {
      if (st.state === "SUSPENDED" || st.state === "PAUSED") continue;
      const last = lastBy.get(r.id) ?? null;
      const idleDays = last ? Math.floor((now.getTime() - last.getTime()) / DAY) : null;
      const ageDays = Math.floor((now.getTime() - r.createdAt.getTime()) / DAY);
      if ((st.state === "ACTIVE" || st.state === "GRACE_PERIOD") && ageDays >= settings.healthDays && (idleDays === null || idleDays >= settings.healthDays)) {
        alerts.push({ restaurantId: r.id, name: r.name, kind: "no_orders", severity: r.isTrial ? "high" : "medium", detail: idleDays === null ? `never` : `${idleDays}` });
      }
      if (st.state === "ACTIVE" && st.daysLeft !== null && st.daysLeft <= 3) alerts.push({ restaurantId: r.id, name: r.name, kind: r.isTrial ? "trial_ending" : "ending_soon", severity: r.isTrial ? "high" : "medium", detail: String(st.daysLeft) });
      if (st.state === "GRACE_PERIOD") alerts.push({ restaurantId: r.id, name: r.name, kind: "grace", severity: "high", detail: String(st.graceDaysLeft ?? 0) });
      if (st.state === "EXPIRED" && r.subscriptionEndDate && now.getTime() - r.subscriptionEndDate.getTime() <= 14 * DAY && r.subscriptionEndDate <= now) alerts.push({ restaurantId: r.id, name: r.name, kind: "expired_recent", severity: "low", detail: String(Math.floor((now.getTime() - r.subscriptionEndDate.getTime()) / DAY)) });
    }
    pending.filter((i) => now.getTime() - i.createdAt.getTime() > 2 * DAY).forEach((i) => alerts.push({ restaurantId: i.restaurantId, name: i.restaurant.name, kind: "pending_invoice", severity: "high", detail: String(Math.floor((now.getTime() - i.createdAt.getTime()) / DAY)) }));
    const order = { high: 0, medium: 1, low: 2 } as const;
    alerts.sort((a, b) => order[a.severity] - order[b.severity]);

    return NextResponse.json({
      totals: { restaurants: restaurants.length, mrr, states, pendingPayments: pending.length, trialConversion: endedTrials.length ? Math.round((converted / endedTrials.length) * 100) : null, endedTrials: endedTrials.length },
      weeks: weeks.map((w) => ({ start: w.start.toISOString().slice(0, 10), signups: w.signups })),
      months: months.map((m) => ({ month: m.key, revenue: m.revenue })),
      alerts,
      healthDays: settings.healthDays,
    });
  } catch (error) {
    console.error("[PLATFORM_DASHBOARD]", error);
    return NextResponse.json({ error: "Server error", code: "PLT-002" }, { status: 500 });
  }
}
