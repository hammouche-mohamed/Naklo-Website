import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/**
 * Full tracking profile for one waiter or cashier.
 * Query params:
 *  - month=YYYY-MM (optional; filters orders/bills to that month)
 *  - day=YYYY-MM-DD (optional; narrows down to a single day)
 *  - since=ISO (optional; owner chose to start a new track from this moment)
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "STF-020" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "STF-021" }, { status: 403 });

  const { id } = await params;
  const staff = await prisma.staffMember.findFirst({
    where: { id, restaurantId: session.restaurantId },
    select: { id: true, name: true, role: true, active: true, code: true, createdAt: true },
  });
  if (!staff) return NextResponse.json({ error: "Not found", code: "STF-022" }, { status: 404 });

  const sp = request.nextUrl.searchParams;
  const month = /^\d{4}-\d{2}$/.test(sp.get("month") ?? "") ? sp.get("month")! : "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.get("day") ?? "") ? sp.get("day")! : "";
  const sinceRaw = sp.get("since");
  const sinceDate = sinceRaw && !Number.isNaN(Date.parse(sinceRaw)) ? new Date(sinceRaw) : null;

  const isCashier = staff.role === "CASHIER";

  if (isCashier) {
    const allBills = await prisma.bill.findMany({
      where: {
        restaurantId: session.restaurantId,
        staffId: staff.id,
        ...(sinceDate ? { createdAt: { gte: sinceDate } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 1000,
      select: { id: true, number: true, tableLabel: true, total: true, discount: true, createdAt: true },
    });

    const monthMap = new Map<string, { month: string; count: number; total: number; discounts: number }>();
    for (const b of allBills) {
      const m = b.createdAt.toISOString().slice(0, 7);
      const cur = monthMap.get(m) ?? { month: m, count: 0, total: 0, discounts: 0 };
      cur.count += 1;
      cur.total += b.total;
      cur.discounts += b.discount;
      monthMap.set(m, cur);
    }

    const filtered = allBills.filter((b) => {
      const iso = b.createdAt.toISOString();
      if (day) return iso.slice(0, 10) === day;
      if (month) return iso.slice(0, 7) === month;
      return true;
    });

    return NextResponse.json({
      staff,
      months: [...monthMap.values()].sort((a, b) => b.month.localeCompare(a.month)),
      summary: {
        bills: filtered.length,
        total: filtered.reduce((n, b) => n + b.total, 0),
        discounts: filtered.reduce((n, b) => n + b.discount, 0),
      },
      rows: filtered.slice(0, 150),
    });
  }

  const allOrders = await prisma.order.findMany({
    where: {
      restaurantId: session.restaurantId,
      status: { not: "cancelled" },
      OR: [{ waiterId: staff.id }, { servedById: staff.id }, { paidById: staff.id }],
      ...(sinceDate ? { createdAt: { gte: sinceDate } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 1500,
    select: {
      id: true,
      status: true,
      total: true,
      orderType: true,
      waiterId: true,
      servedById: true,
      paidById: true,
      readyAt: true,
      servedAt: true,
      createdAt: true,
      table: { select: { number: true } },
    },
  });

  const monthMap = new Map<string, { month: string; taken: number; served: number; paid: number; revenue: number }>();
  for (const o of allOrders) {
    const m = o.createdAt.toISOString().slice(0, 7);
    const cur = monthMap.get(m) ?? { month: m, taken: 0, served: 0, paid: 0, revenue: 0 };
    if (o.waiterId === staff.id) {
      cur.taken += 1;
      cur.revenue += o.total;
    }
    if (o.servedById === staff.id) cur.served += 1;
    if (o.paidById === staff.id) cur.paid += 1;
    monthMap.set(m, cur);
  }

  const filtered = allOrders.filter((o) => {
    const iso = o.createdAt.toISOString();
    if (day) return iso.slice(0, 10) === day;
    if (month) return iso.slice(0, 7) === month;
    return true;
  });

  const taken = filtered.filter((o) => o.waiterId === staff.id);
  const served = filtered.filter((o) => o.servedById === staff.id);
  const waits = served
    .filter((o) => o.readyAt && o.servedAt)
    .map((o) => (o.servedAt!.getTime() - o.readyAt!.getTime()) / 60_000);

  return NextResponse.json({
    staff,
    months: [...monthMap.values()].sort((a, b) => b.month.localeCompare(a.month)),
    summary: {
      taken: taken.length,
      revenue: taken.reduce((n, o) => n + o.total, 0),
      served: served.length,
      paid: filtered.filter((o) => o.paidById === staff.id).length,
      avgServeMins: waits.length ? Math.round((waits.reduce((a, b) => a + b, 0) / waits.length) * 10) / 10 : null,
    },
    rows: filtered.slice(0, 150).map((o) => ({
      id: o.id,
      status: o.status,
      total: o.total,
      table: o.table?.number ?? null,
      orderType: o.orderType,
      createdAt: o.createdAt,
      took: o.waiterId === staff.id,
      served: o.servedById === staff.id,
      paid: o.paidById === staff.id,
    })),
  });
}
