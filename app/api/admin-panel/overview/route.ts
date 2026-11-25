import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { platformAccess } from "@/lib/platformAccess";
import { subscriptionState, planPrice } from "@/lib/subscription";
import { publicPlan } from "@/lib/plans";

/** Everything the platform admin home needs in one call. */
export async function GET(request: NextRequest) {
  const session = await platformAccess(request);
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "PLT-007" }, { status: 401 });
  // an assistant without the restaurants right still opens the console (for support, QR codes...), on an empty overview
  if (!session.perms.has("restaurants")) {
    // only the names, for the pickers of the QR codes / journal screens they may use
    const pick = session.perms.has("qr") || session.perms.has("logs") ? await prisma.restaurant.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }) : [];
    const none = { state: "ACTIVE", endDate: null, daysLeft: null, graceDaysLeft: null };
    return NextResponse.json({ success: true, stats: { restaurants: 0, active: 0, grace: 0, blocked: 0, ordersToday: 0 }, restaurants: pick.map((r) => ({ ...r, slug: "", sub: none, owner: null })), plans: [], invoices: [] });
  }

  try {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    const [restaurants, plans, invoices, ordersToday, revenueToday, lastOrders] = await Promise.all([
      prisma.restaurant.findMany({
        orderBy: { createdAt: "desc" },
        include: { users: { where: { role: "RESTAURANT_OWNER" }, select: { name: true, email: true } }, _count: { select: { tables: true, orders: true } } },
      }),
      prisma.platformPlan.findMany({ orderBy: { priceDzd: "asc" } }),
      prisma.invoice.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { restaurant: { select: { name: true, slug: true } } } }),
      prisma.order.count({ where: { createdAt: { gte: since }, status: { not: "cancelled" } } }),
      prisma.order.aggregate({ _sum: { total: true }, where: { createdAt: { gte: since }, status: { not: "cancelled" } } }),
      prisma.order.groupBy({ by: ["restaurantId"], _max: { createdAt: true } }),
    ]);

    const lastBy = new Map(lastOrders.map((o) => [o.restaurantId, o._max.createdAt]));
    const planBy = new Map(plans.map((p) => [p.id, p]));
    const list = restaurants.map((r) => {
      const sub = subscriptionState(r);
      const { adminPassword, kitchenCode, waiterCode, ...safe } = r;
      return {
        ...safe,
        owner: r.users[0] ?? null,
        tables: r._count.tables,
        orders: r._count.orders,
        lastOrderAt: lastBy.get(r.id) ?? null,
        sub,
        planName: planBy.get(r.plan)?.name ?? r.plan,
      };
    });

    const mrr = list
      .filter((r) => r.sub.state === "ACTIVE" || r.sub.state === "GRACE_PERIOD")
      .reduce((s, r) => {
        const p = planBy.get(r.plan);
        return s + (p ? planPrice(p, "monthly") : 0);
      }, 0);

    // an assistant without the "money" permission never receives a figure of money
    const money = session.perms.has("money");
    return NextResponse.json({
      success: true,
      stats: {
        restaurants: list.length,
        active: list.filter((r) => r.sub.state === "ACTIVE").length,
        grace: list.filter((r) => r.sub.state === "GRACE_PERIOD").length,
        blocked: list.filter((r) => r.sub.state === "EXPIRED" || r.sub.state === "SUSPENDED" || r.sub.state === "PAUSED").length,
        ...(money ? { mrr, pending: invoices.filter((i) => i.status === "pending").length, gmvToday: revenueToday._sum.total ?? 0 } : {}),
        ordersToday,
      },
      restaurants: list,
      plans: money ? plans.map(publicPlan) : plans.map((p) => ({ id: p.id, name: p.name })),
      invoices: money ? invoices : [],
    });
  } catch (error) {
    console.error("[ADMIN_PANEL_OVERVIEW]", error);
    return NextResponse.json({ error: "Server error", code: "PLT-008" }, { status: 500 });
  }
}
