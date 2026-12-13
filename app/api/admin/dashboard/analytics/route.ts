import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { addDays, dayKey, parseRange } from "@/lib/reportRange";

/**
 * Owner reports for a period (today, 7/30/90 days or a custom range), compared
 * with the period of the same length just before. Cancelled orders are
 * excluded from sales and counted separately.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "DSH-004" }, { status: 401 });
    const restaurantId = session.restaurantId;

    const { start, end, days, prevStart, custom } = parseRange(request.nextUrl.searchParams);

    const late = (await prisma.restaurantSettings.findUnique({ where: { restaurantId }, select: { lateAfterMins: true } }))?.lateAfterMins ?? 15;
    const [orders, menu] = await Promise.all([
      prisma.order.findMany({
        where: { restaurantId, createdAt: { gte: prevStart, lt: end } },
        select: {
          total: true,
          createdAt: true,
          orderType: true,
          status: true,
          readyAt: true,
          table: { select: { number: true } },
          items: { select: { name: true, qty: true, price: true, menuItemId: true, menuItem: { select: { name: true, category: { select: { name: true } } } } } },
        },
      }),
      prisma.menuItem.findMany({ where: { category: { restaurantId } }, select: { id: true, name: true, available: true, category: { select: { name: true } } } }),
    ]);

    const live = orders.filter((o) => o.status !== "cancelled");
    const cur = live.filter((o) => o.createdAt >= start);
    const prev = live.filter((o) => o.createdAt < start);
    const cancelled = orders.filter((o) => o.status === "cancelled" && o.createdAt >= start).length;
    const allCur = orders.filter((o) => o.createdAt >= start).length;

    const sum = (list: typeof orders) => list.reduce((s, o) => s + o.total, 0);
    const itemCount = (list: typeof orders) => list.reduce((s, o) => s + o.items.reduce((n, i) => n + i.qty, 0), 0);
    const revenue = sum(cur);
    const prevRevenue = sum(prev);
    const avg = cur.length ? revenue / cur.length : 0;
    const prevAvg = prev.length ? prevRevenue / prev.length : 0;
    const trend = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null);

    const daily = Array.from({ length: days }, (_, i) => ({ date: dayKey(addDays(start, i)), revenue: 0, orders: 0 }));
    const byKey = new Map(daily.map((d) => [d.date, d]));
    const hourly = Array.from({ length: 24 }, (_, h) => ({ hour: h, orders: 0 }));
    // Monday-first weekday x hour grid of order counts
    const heat = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
    const cats = new Map<string, { name: string; qty: number; revenue: number }>();
    const dishes = new Map<string, { id: string | null; name: string; qty: number; revenue: number }>();
    const tables = new Map<string, { name: string; orders: number; revenue: number }>();
    const mix = { dineIn: 0, takeaway: 0 };

    for (const o of cur) {
      const d = byKey.get(dayKey(o.createdAt));
      if (d) {
        d.revenue += o.total;
        d.orders += 1;
      }
      const h = o.createdAt.getHours();
      hourly[h].orders += 1;
      heat[(o.createdAt.getDay() + 6) % 7][h] += 1;
      if (o.orderType === "takeaway") mix.takeaway += o.total;
      else mix.dineIn += o.total;
      if (o.table?.number) {
        const t = tables.get(o.table.number) ?? { name: o.table.number, orders: 0, revenue: 0 };
        t.orders += 1;
        t.revenue += o.total;
        tables.set(o.table.number, t);
      }
      for (const it of o.items) {
        const line = it.price * it.qty;
        const cat = it.menuItem?.category?.name ?? " - ";
        const c = cats.get(cat) ?? { name: cat, qty: 0, revenue: 0 };
        c.qty += it.qty;
        c.revenue += line;
        cats.set(cat, c);
        // one entry per dish: sized variants ("Pizza (Large)") fold into the dish
        const base = it.name.replace(/\s*\(.*\)\s*$/, "");
        const key = it.menuItemId ?? base;
        const dsh = dishes.get(key) ?? { id: it.menuItemId, name: it.menuItem?.name ?? base, qty: 0, revenue: 0 };
        dsh.qty += it.qty;
        dsh.revenue += line;
        dishes.set(key, dsh);
      }
    }

    // Preparation time: from the order arriving to the kitchen marking it ready
    const timed = cur.filter((o) => o.readyAt).map((o) => ({ mins: (o.readyAt!.getTime() - o.createdAt.getTime()) / 60000, hour: o.createdAt.getHours(), items: o.items }));
    let prep: null | { count: number; avgMins: number; p90Mins: number; lateRate: number; late: number; byHour: { hour: number; avg: number; n: number }[]; slow: { name: string; avgMins: number; n: number }[] } = null;
    if (timed.length) {
      const sorted = timed.map((x) => x.mins).sort((a, b) => a - b);
      const avgOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      const perHour = new Map<number, number[]>();
      const perDish = new Map<string, number[]>();
      for (const x of timed) {
        perHour.set(x.hour, [...(perHour.get(x.hour) ?? []), x.mins]);
        for (const name of new Set(x.items.map((i) => i.menuItem?.name ?? i.name.replace(/\s*\(.*\)\s*$/, "")))) perDish.set(name, [...(perDish.get(name) ?? []), x.mins]);
      }
      prep = {
        count: timed.length,
        avgMins: Math.round(avgOf(sorted) * 10) / 10,
        p90Mins: Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))] * 10) / 10,
        late,
        lateRate: Math.round((sorted.filter((m) => m > late).length / sorted.length) * 100),
        byHour: [...perHour.entries()].sort((a, b) => a[0] - b[0]).map(([hour, xs]) => ({ hour, avg: Math.round(avgOf(xs) * 10) / 10, n: xs.length })),
        // dishes whose orders take longest (needs at least 3 orders so one slow evening doesn't decide)
        slow: [...perDish.entries()].filter(([, xs]) => xs.length >= 3).map(([name, xs]) => ({ name, avgMins: Math.round(avgOf(xs) * 10) / 10, n: xs.length })).sort((a, b) => b.avgMins - a.avgMins).slice(0, 6),
      };
    }

    const peak = hourly.reduce((b, h) => (h.orders > b.orders ? h : b), hourly[0]);
    const best = daily.reduce((b, d) => (d.revenue > b.revenue ? d : b), daily[0]);

    // Dishes on the menu that sell least (zero sellers included)
    const slowItems = menu
      .filter((m) => m.available)
      .map((m) => ({ name: m.name, category: m.category?.name ?? " - ", qty: dishes.get(m.id)?.qty ?? 0, revenue: dishes.get(m.id)?.revenue ?? 0 }))
      .sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name))
      .slice(0, 8);

    return NextResponse.json({
      success: true,
      days,
      custom,
      range: { from: dayKey(start), to: dayKey(addDays(end, -1)) },
      metrics: {
        revenue,
        orders: cur.length,
        avgTicket: Math.round(avg),
        itemsPerOrder: cur.length ? Math.round((itemCount(cur) / cur.length) * 10) / 10 : 0,
        cancelled,
        cancelRate: allCur ? Math.round((cancelled / allCur) * 100) : 0,
        revenueTrend: trend(revenue, prevRevenue),
        ordersTrend: trend(cur.length, prev.length),
        avgTrend: trend(avg, prevAvg),
        peakHour: peak.orders > 0 ? peak.hour : null,
        bestDay: best && best.revenue > 0 ? { date: best.date, revenue: best.revenue } : null,
      },
      daily,
      hourly,
      heat,
      categories: [...cats.values()].sort((a, b) => b.revenue - a.revenue),
      items: [...dishes.values()].sort((a, b) => b.qty - a.qty).slice(0, 50),
      slowItems,
      prep,
      tables: [...tables.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 8),
      mix,
    });
  } catch (error) {
    console.error("[GET_ADMIN_ANALYTICS]", error);
    return NextResponse.json({ error: "Server error", code: "DSH-005" }, { status: 500 });
  }
}
