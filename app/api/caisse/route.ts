import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { payerOf } from "@/lib/bills";

/**
 * The till's worklist: what is waiting to be paid, grouped by table (takeaways one by one), and who is asking.
 * Allowed: cashier, owner, and waiters (who only get it if the owner lets them take payments).
 */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "CSA-001" }, { status: 401 });
  const me = await payerOf(session);
  if (!me) return NextResponse.json({ error: "Forbidden", code: "CSA-002" }, { status: 403 });
  if (!me.canPay) return NextResponse.json({ error: "Payments are handled by management.", code: "CSA-003" }, { status: 403 });
  const restaurantId = session.restaurantId;

  const [orders, settings, till] = await Promise.all([
    prisma.order.findMany({
      where: { restaurantId, paidAt: null, status: { in: ["new", "preparing", "ready", "completed"] } },
      include: { table: { select: { id: true, number: true } }, items: { select: { name: true, qty: true, price: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.restaurantSettings.findUnique({ where: { restaurantId }, select: { discountLimitPct: true } }),
    prisma.cashSession.findFirst({ where: { restaurantId, closedAt: null }, orderBy: { openedAt: "desc" }, select: { id: true, openedAt: true, openedBy: true, openingFloat: true } }),
  ]);

  const row = (o: (typeof orders)[number]) => ({ id: o.id, ref: o.id.slice(-6).toUpperCase(), status: o.status, total: o.total, createdAt: o.createdAt, ready: ["ready", "completed"].includes(o.status), items: o.items });
  const sum = (rows: ReturnType<typeof row>[]) => ({ payable: rows.filter((o) => o.ready).reduce((s, o) => s + o.total, 0), waiting: rows.filter((o) => !o.ready).length });
  const byTable = new Map<string, { tableId: string; label: string; orders: ReturnType<typeof row>[] }>();
  const takeaways: { label: string; customerName: string | null; orders: ReturnType<typeof row>[] }[] = [];
  for (const o of orders) {
    if (o.tableId && o.table) {
      const g = byTable.get(o.tableId) ?? { tableId: o.tableId, label: o.table.number, orders: [] };
      g.orders.push(row(o));
      byTable.set(o.tableId, g);
    } else takeaways.push({ label: "takeaway", customerName: o.customerName, orders: [row(o)] });
  }
  const tables = [...byTable.values()].map((g) => ({ ...g, ...sum(g.orders) })).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  return NextResponse.json({
    me: { kind: me.kind, name: me.name, canDiscount: me.canDiscount, owner: me.owner },
    limitPct: settings?.discountLimitPct ?? 10,
    till,
    tables,
    takeaways: takeaways.map((g) => ({ ...g, ...sum(g.orders) })),
  });
}
