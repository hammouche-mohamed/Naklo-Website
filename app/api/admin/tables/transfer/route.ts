import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

/**
 * Move a table's open orders to another table (guests changed seats). If the destination
 * already has a bill the two are merged. The source table is freed.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "TBL-022" }, { status: 401 });
    const restaurantId = session.restaurantId;
    const body = await request.json().catch(() => ({}));
    const fromId = String(body.fromId ?? "");
    const toId = String(body.toId ?? "");
    if (!fromId || !toId || fromId === toId) return NextResponse.json({ error: "Choose two different tables", code: "TBL-023" }, { status: 400 });

    const [from, to] = await Promise.all([
      prisma.table.findFirst({ where: { id: fromId, restaurantId } }),
      prisma.table.findFirst({ where: { id: toId, restaurantId } }),
    ]);
    if (!from || !to) return NextResponse.json({ error: "Table not found", code: "TBL-024" }, { status: 404 });
    if (to.status === "cleaning") return NextResponse.json({ error: "That table is being cleaned.", code: "TBL-025" }, { status: 409 });

    // everything still on the bill: live orders and served-but-unpaid ones
    const open = await prisma.order.findMany({
      where: { restaurantId, tableId: from.id, OR: [{ status: { in: ["new", "preparing", "ready"] } }, { status: "completed", paidAt: null }] },
      select: { id: true },
    });
    if (open.length === 0) return NextResponse.json({ error: "Nothing to move: this table has no open order.", code: "TBL-026" }, { status: 400 });

    await prisma.$transaction([
      prisma.order.updateMany({ where: { id: { in: open.map((o) => o.id) } }, data: { tableId: to.id } }),
      prisma.table.update({ where: { id: to.id }, data: { status: "occupied", reservedUntil: new Date(Date.now() + 4 * 3_600_000), waiterId: to.waiterId ?? from.waiterId ?? session.staffId ?? null } }),
      prisma.table.update({ where: { id: from.id }, data: { status: "available", reservedUntil: null, waiterId: null } }),
    ]);

    await createNotification({
      restaurantId,
      type: "table_occupied",
      title: `Table ${from.number} → ${to.number}`,
      description: `${open.length} order(s) moved from table ${from.number} to table ${to.number}`,
      recipientRole: "BOTH",
    });
    return NextResponse.json({ success: true, moved: open.length });
  } catch (error) {
    console.error("[TRANSFER_TABLE]", error);
    return NextResponse.json({ error: "Server error", code: "TBL-027" }, { status: 500 });
  }
}
