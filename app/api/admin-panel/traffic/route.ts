import { NextRequest, NextResponse } from "next/server";
import { platformAccess } from "@/lib/platformAccess";
import { prisma } from "@/lib/db";
import { clampInt, clean} from "@/lib/logFilters";

/** Traffic per restaurant over the last N days (menu views, orders, sign-ins) plus the day-by-day total.  ?days=7|30|90 ?q= */
export async function GET(request: NextRequest) {
  if (!(await platformAccess(request, "traffic"))) return NextResponse.json({ error: "Unauthorized", code: "TRF-001" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const days = clampInt(sp.get("days"), 7, 1, 90), q = clean(sp.get("q"));
  const since = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);

  const [counters, restaurants] = await Promise.all([
    prisma.trafficDay.findMany({ where: { day: { gte: since } } }),
    prisma.restaurant.findMany({ where: q ? { name: { contains: q } } : {}, select: { id: true, name: true, plan: true, isTrial: true, active: true } }),
  ]);
  const per = new Map<string, { menuViews: number; orders: number; signIns: number }>();
  const perDay = new Map<string, { menuViews: number; orders: number; signIns: number }>();
  for (const c of counters) {
    const a = per.get(c.restaurantId) ?? { menuViews: 0, orders: 0, signIns: 0 };
    a.menuViews += c.menuViews; a.orders += c.orders; a.signIns += c.signIns;
    per.set(c.restaurantId, a);
    const d = perDay.get(c.day) ?? { menuViews: 0, orders: 0, signIns: 0 };
    d.menuViews += c.menuViews; d.orders += c.orders; d.signIns += c.signIns;
    perDay.set(c.day, d);
  }
  const ids = restaurants.map((r) => r.id);
  const [lastOrders, lastLogins] = await Promise.all([
    prisma.order.groupBy({ by: ["restaurantId"], where: { restaurantId: { in: ids } }, _max: { createdAt: true } }),
    prisma.accessLog.groupBy({ by: ["restaurantId"], where: { restaurantId: { in: ids }, kind: { in: ["login", "role"] } }, _max: { createdAt: true } }),
  ]);
  const lo = new Map(lastOrders.map((o) => [o.restaurantId, o._max.createdAt]));
  const ll = new Map(lastLogins.map((o) => [o.restaurantId as string, o._max.createdAt]));
  const rows = restaurants
    .map((r) => ({ id: r.id, name: r.name, plan: r.plan, trial: r.isTrial, active: r.active, ...(per.get(r.id) ?? { menuViews: 0, orders: 0, signIns: 0 }), lastOrder: lo.get(r.id) ?? null, lastSignIn: ll.get(r.id) ?? null }))
    .sort((a, b) => b.menuViews + b.orders * 5 - (a.menuViews + a.orders * 5));
  const series: { day: string; menuViews: number; orders: number; signIns: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    series.push({ day, ...(perDay.get(day) ?? { menuViews: 0, orders: 0, signIns: 0 }) });
  }
  const total = series.reduce((a, d) => ({ menuViews: a.menuViews + d.menuViews, orders: a.orders + d.orders, signIns: a.signIns + d.signIns }), { menuViews: 0, orders: 0, signIns: 0 });
  return NextResponse.json({ days, rows, series, total, silent: rows.filter((r) => r.active && r.menuViews === 0 && r.orders === 0).length });
}
