import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { payerOf } from "@/lib/bills";
import { audit, actorOf } from "@/lib/audit";

/**
 * Cashier / owner shortcut: add a dish straight onto a table's receipt (bill) without creating a kitchen ticket.
 * GET returns the restaurant's menu items (id, name, price, category).
 * POST { orderId, menuItemId, qty } adds the line directly to the unpaid ready/completed order.
 */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "CSA-020" }, { status: 401 });
  const me = await payerOf(session);
  if (!me || !me.canPay) return NextResponse.json({ error: "Forbidden", code: "CSA-021" }, { status: 403 });

  const categories = await prisma.category.findMany({
    where: { restaurantId: session.restaurantId },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      name: true,
      items: {
        where: { available: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, price: true },
      },
    },
  });
  return NextResponse.json({ categories: categories.filter((c) => c.items.length > 0) });
}

export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "CSA-022" }, { status: 401 });
  const me = await payerOf(session);
  if (!me || !me.canPay) return NextResponse.json({ error: "Forbidden", code: "CSA-023" }, { status: 403 });

  const b = await request.json().catch(() => ({}));
  const orderId = String(b.orderId ?? "");
  const menuItemId = String(b.menuItemId ?? "");
  const qty = Math.max(1, Math.min(99, Math.round(Number(b.qty) || 1)));

  const [order, dish] = await Promise.all([
    prisma.order.findFirst({
      where: { id: orderId, restaurantId: session.restaurantId, paidAt: null },
      include: { items: true, table: { select: { number: true } } },
    }),
    prisma.menuItem.findFirst({
      where: { id: menuItemId, category: { restaurantId: session.restaurantId } },
      select: { id: true, name: true, price: true },
    }),
  ]);
  if (!order) return NextResponse.json({ error: "Order not found or already paid.", code: "CSA-024" }, { status: 404 });
  if (!dish) return NextResponse.json({ error: "Dish not found.", code: "CSA-025" }, { status: 404 });

  const addTotal = dish.price * qty;
  const existing = order.items.find((i) => i.menuItemId === dish.id && i.name === dish.name && i.price === dish.price && !i.notes);

  await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.orderItem.update({ where: { id: existing.id }, data: { qty: { increment: qty } } });
    } else {
      await tx.orderItem.create({
        data: { orderId: order.id, menuItemId: dish.id, name: dish.name, price: dish.price, qty, notes: null },
      });
    }
    await tx.order.update({
      where: { id: order.id },
      data: { total: { increment: addTotal } },
    });
  });

  await audit(
    session.restaurantId,
    actorOf(session),
    "order.add_at_till",
    `${order.table ? `Table ${order.table.number}` : "Takeaway"}: +${qty}× ${dish.name} (${addTotal} DA)`,
    order.id
  );

  return NextResponse.json({ success: true });
}
