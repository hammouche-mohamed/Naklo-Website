import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

const VALID_TRANSITIONS: Record<string, string[]> = {
  new: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
  delayed: ["preparing", "cancelled"],
  completed: ["ready"],
};

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { status, paidAt } = await request.json();

    const order = await prisma.order.findUnique({
      where: { id },
      include: { table: true },
    });

    if (!order || order.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const orderRef = order.id.slice(-4).toUpperCase();

    if (status && status !== order.status) {
      const allowed = VALID_TRANSITIONS[order.status] ?? [];
      if (!allowed.includes(status)) {
        return NextResponse.json(
          { error: `Cannot change order from "${order.status}" to "${status}"` },
          { status: 400 }
        );
      }
    }

    const updateData: { status?: string; paidAt?: Date } = {};
    if (status) updateData.status = status;
    if (paidAt) updateData.paidAt = new Date(paidAt);

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
      include: { items: true, table: true },
    });

    if (status === "ready" && order.status !== "ready") {
      const tableDesc = order.table
        ? `Table ${order.table.number} — ready to serve`
        : "Takeaway order ready for pickup";

      await createNotification({
        restaurantId: session.restaurantId,
        type: "order_ready",
        title: `Order Ready #${orderRef}`,
        description: tableDesc,
        recipientRole: "WAITER",
      });
    }

    if (status === "completed" && order.status !== "completed") {
      const tableDesc = order.table
        ? `Table ${order.table.number} — ${order.total} DZD`
        : `Takeaway — ${order.total} DZD`;

      await createNotification({
        restaurantId: session.restaurantId,
        type: "order_completed",
        title: `Order Completed #${orderRef}`,
        description: tableDesc,
        recipientRole: "BOTH",
      });
    }

    if (status === "cancelled" && order.status !== "cancelled") {
      const tableDesc = order.table
        ? `Table ${order.table.number} — order cancelled`
        : "Takeaway order cancelled";

      await createNotification({
        restaurantId: session.restaurantId,
        type: "order_cancelled",
        title: `Order Cancelled #${orderRef}`,
        description: tableDesc,
      });
    }

    if (order.tableId && order.orderType === "dine-in") {
      if (status === "preparing" && order.status === "new") {
        const reservedUntil = new Date(Date.now() + 4 * 60 * 60 * 1000);
        await prisma.table.update({
          where: { id: order.tableId },
          data: { reservedUntil, status: "occupied" },
        });
      }

      if (paidAt) {
        const table = await prisma.table.update({
          where: { id: order.tableId },
          data: { reservedUntil: null, status: "available" },
        });

        await createNotification({
          restaurantId: session.restaurantId,
          type: "order_paid",
          title: `Payment Received #${orderRef}`,
          description: `Table ${table.number} — ${order.total} DZD`,
        });

        await createNotification({
          restaurantId: session.restaurantId,
          type: "table_freed",
          title: `Table ${table.number} Available`,
          description: "Payment received — table is free",
        });
      }

      if (status === "cancelled") {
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
            data: { reservedUntil: null, status: "available" },
          });

          await createNotification({
            restaurantId: session.restaurantId,
            type: "table_freed",
            title: `Table ${table.number} Available`,
            description: `Order #${orderRef} cancelled`,
          });
        }
      }
    }

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error("[PATCH_KITCHEN_ORDER]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
