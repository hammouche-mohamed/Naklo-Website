import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { payerOf } from "@/lib/bills";

/** One bill with everything a printed receipt needs. Staff of the same restaurant only. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "CSA-012" }, { status: 401 });
  const me = await payerOf(session);
  if (!me) return NextResponse.json({ error: "Forbidden", code: "CSA-013" }, { status: 403 });
  const { id } = await params;
  const bill = await prisma.bill.findFirst({
    where: { id, restaurantId: session.restaurantId },
    include: {
      payments: { select: { method: true, amount: true } },
      orders: { select: { id: true, items: { select: { name: true, qty: true, price: true, notes: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!bill) return NextResponse.json({ error: "Bill not found.", code: "CSA-014" }, { status: 404 });
  const r = await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { name: true, address: true, phone: true, settings: { select: { vatRate: true } } } });
  return NextResponse.json({
    bill: {
      id: bill.id,
      number: bill.number,
      tableLabel: bill.tableLabel,
      subtotal: bill.subtotal,
      discount: bill.discount,
      discountKind: bill.discountKind,
      discountValue: bill.discountValue,
      discountReason: bill.discountReason,
      total: bill.total,
      staffName: bill.staffName,
      createdAt: bill.createdAt,
      payments: bill.payments,
      items: bill.orders.flatMap((o) => o.items),
    },
    restaurant: { name: r?.name ?? "", address: r?.address ?? null, phone: r?.phone ?? null, vatRate: r?.settings?.vatRate ?? 0 },
  });
}
