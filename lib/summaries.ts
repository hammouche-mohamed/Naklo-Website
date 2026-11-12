import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { summaryEmail, nudgeEmail } from "@/lib/emails";
import { getPlatformSettings } from "@/lib/platform";
import { billingRecipient } from "@/lib/reminders";
import { createNotification } from "@/lib/notifications";

/**
 * "Naklo brought you X orders": a first-week e-mail and a monthly summary.
 * They are only sent once the restaurant has at least `PlatformSettings.summaryMinOrders` orders in the period,
 * so nobody gets a sad "you had 2 orders" e-mail. A restaurant with zero orders after a week gets ONE friendly
 * "need a hand?" nudge instead. Each e-mail is sent once (ReminderLog).
 */
const DAY = 86_400_000;

export interface PeriodStats {
  orders: number;
  revenue: number;
  avgTicket: number;
  top: { name: string; qty: number }[];
  bestDay: string | null;
  rating: number | null;
  ratings: number;
  newCustomers: number;
}

export async function periodStats(restaurantId: string, from: Date, to: Date): Promise<PeriodStats> {
  const where = { restaurantId, createdAt: { gte: from, lt: to }, status: { not: "cancelled" } };
  const [agg, items, orders, rating, newCustomers] = await Promise.all([
    prisma.order.aggregate({ where, _count: true, _sum: { total: true } }),
    prisma.orderItem.groupBy({ by: ["name"], where: { order: where }, _sum: { qty: true }, orderBy: { _sum: { qty: "desc" } }, take: 3 }),
    prisma.order.findMany({ where, select: { createdAt: true } }),
    prisma.review.aggregate({ where: { restaurantId, createdAt: { gte: from, lt: to } }, _avg: { rating: true }, _count: true }),
    prisma.customer.count({ where: { restaurantId, createdAt: { gte: from, lt: to } } }),
  ]);
  const perDay = new Map<string, number>();
  for (const o of orders) {
    const k = o.createdAt.toISOString().slice(0, 10);
    perDay.set(k, (perDay.get(k) ?? 0) + 1);
  }
  const best = [...perDay.entries()].sort((a, b) => b[1] - a[1])[0];
  const n = agg._count;
  const revenue = agg._sum.total ?? 0;
  return {
    orders: n,
    revenue,
    avgTicket: n ? Math.round(revenue / n) : 0,
    top: items.map((i) => ({ name: i.name, qty: i._sum.qty ?? 0 })),
    bestDay: best ? best[0] : null,
    rating: rating._avg.rating ? Math.round(rating._avg.rating * 10) / 10 : null,
    ratings: rating._count,
    newCustomers,
  };
}

const monthLabel = (d: Date) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(d);

export async function runSummaries(baseUrl: string) {
  const out = { sent: 0, nudges: 0, skipped: 0, notConfigured: false };
  const settings = await getPlatformSettings();
  const min = Math.max(1, settings.summaryMinOrders);
  const now = new Date();

  const restaurants = await prisma.restaurant.findMany({ where: { active: true, pausedAt: null }, select: { id: true, name: true, createdAt: true, isAccessDisabled: true } });
  for (const r of restaurants) {
    const to = await billingRecipient(r.id);
    if (!to) continue;
    const logged = new Set((await prisma.reminderLog.findMany({ where: { restaurantId: r.id, OR: [{ dedupeKey: "firstweek" }, { dedupeKey: { startsWith: "monthly:" } }] }, select: { dedupeKey: true } })).map((x) => x.dedupeKey));
    const log = (key: string) => prisma.reminderLog.upsert({ where: { restaurantId_dedupeKey: { restaurantId: r.id, dedupeKey: key } }, update: {}, create: { restaurantId: r.id, dedupeKey: key } });

    // ── first week (between day 7 and day 30 of the restaurant's life) ──
    const age = now.getTime() - r.createdAt.getTime();
    if (!logged.has("firstweek") && age >= 7 * DAY && age < 30 * DAY) {
      const st = await periodStats(r.id, r.createdAt, new Date(r.createdAt.getTime() + 7 * DAY));
      if (st.orders >= min) {
        const res = await sendMail({ to, ...summaryEmail({ restaurant: r.name, title: "Votre première semaine avec Naklo", period: "vos 7 premiers jours", stats: st, url: `${baseUrl}/dashboard`, first: true }) });
        if (res.ok) {
          out.sent++;
          await log("firstweek");
          await createNotification({ restaurantId: r.id, type: "staff_announcement", title: "Votre première semaine", description: `${st.orders} commandes passées avec Naklo.`, recipientRole: "OWNER" }).catch(() => null);
        } else if (res.error?.includes("not set up")) out.notConfigured = true;
      } else if (st.orders === 0) {
        const res = await sendMail({ to, ...nudgeEmail({ restaurant: r.name, url: `${baseUrl}/dashboard` }) });
        if (res.ok) {
          out.nudges++;
          await log("firstweek");
        } else if (res.error?.includes("not set up")) out.notConfigured = true;
      } else {
        out.skipped++;
        await log("firstweek"); // a few orders only: no e-mail, and do not look again
      }
    }

    // ── monthly summary for the month that just ended ──
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 1);
    const key = `monthly:${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
    if (!logged.has(key) && r.createdAt < end && now.getDate() <= 15) {
      const st = await periodStats(r.id, start, end);
      if (st.orders >= min) {
        const res = await sendMail({ to, ...summaryEmail({ restaurant: r.name, title: `Votre mois de ${monthLabel(start)}`, period: monthLabel(start), stats: st, url: `${baseUrl}/analytics` }) });
        if (res.ok) {
          out.sent++;
          await log(key);
          await createNotification({ restaurantId: r.id, type: "staff_announcement", title: `Résumé de ${monthLabel(start)}`, description: `${st.orders} commandes · ${st.revenue.toLocaleString("fr-FR")} DA.`, recipientRole: "OWNER" }).catch(() => null);
        } else if (res.error?.includes("not set up")) out.notConfigured = true;
      } else {
        out.skipped++;
        await log(key);
      }
    }
  }
  return out;
}
