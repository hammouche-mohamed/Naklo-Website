import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        table: true,
        restaurant: {
          select: { name: true, logo: true },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("[GET_ORDER]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { action } = body;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { table: true, items: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const orderRef = order.id.slice(-4).toUpperCase();

    if (action === "cancel") {
      if (order.status !== "new") {
        return NextResponse.json(
          { error: "Order can only be cancelled before kitchen starts preparing" },
          { status: 400 }
        );
      }

      const updated = await prisma.order.update({
        where: { id },
        data: { status: "cancelled" },
        include: { items: true, table: true },
      });

      if (order.tableId && order.orderType === "dine-in") {
        const activeOrders = await prisma.order.count({
          where: {
            tableId: order.tableId,
            id: { not: id },
            status: { in: ["new", "preparing", "ready"] },
          },
        });

        if (activeOrders === 0) {
          const table = await prisma.table.update({
            where: { id: order.tableId },
            data: { status: "available", reservedUntil: null },
          });

          await createNotification({
            restaurantId: order.restaurantId,
            type: "table_freed",
            title: `Table ${table.number} Available`,
            description: `Order #${orderRef} cancelled — table is free`,
          });
        }
      }

      const tableDesc = order.table
        ? `Table ${order.table.number} — order cancelled by customer`
        : "Takeaway order cancelled by customer";

      await createNotification({
        restaurantId: order.restaurantId,
        type: "order_cancelled",
        title: `Order Cancelled #${orderRef}`,
        description: tableDesc,
      });

      return NextResponse.json({ success: true, order: updated });
    }

    if (action === "pay") {
      if (order.paidAt) {
        return NextResponse.json({ error: "Order already paid" }, { status: 400 });
      }
      if (!["ready", "completed"].includes(order.status)) {
        return NextResponse.json({ error: "Order is not ready for payment yet" }, { status: 400 });
      }

      const paidAt = new Date();
      const updated = await prisma.order.update({
        where: { id },
        data: {
          paidAt,
          status: order.status === "ready" ? "completed" : order.status,
        },
        include: { items: true, table: true },
      });

      if (order.tableId && order.orderType === "dine-in") {
        const table = await prisma.table.update({
          where: { id: order.tableId },
          data: { status: "available", reservedUntil: null },
        });

        await createNotification({
          restaurantId: order.restaurantId,
          type: "table_freed",
          title: `Table ${table.number} Available`,
          description: `Payment received — ${order.total} DZD`,
        });
      }

      const payDesc = order.table
        ? `Table ${order.table.number} — ${order.total} DZD paid`
        : `Takeaway — ${order.total} DZD paid`;

      await createNotification({
        restaurantId: order.restaurantId,
        type: "order_paid",
        title: `Payment Received #${orderRef}`,
        description: payDesc,
      });

      return NextResponse.json({ success: true, order: updated });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("[PATCH_ORDER]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
