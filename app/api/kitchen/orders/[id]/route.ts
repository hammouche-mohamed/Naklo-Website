import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { audit, actorOf } from "@/lib/audit";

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
      return NextResponse.json({ error: "Unauthorized", code: "KIT-005" }, { status: 401 });
    }

    const { id } = await params;
    const reqBody = await request.json();
    let status: string | undefined = reqBody.status;
    // Payments are never recorded here (only PATCH /api/orders/[id] { action: "pay" } does, with its role and state checks).
    const role = session.selectedRole || session.role;
    const isOwner = role === "RESTAURANT_OWNER" || role === "ADMIN";
    if (status !== undefined && !(typeof status === "string" && ["new", "preparing", "ready", "completed", "cancelled", "delayed"].includes(status))) {
      return NextResponse.json({ error: "Invalid status", code: "KIT-006" }, { status: 400 });
    }
    const stationDone: string | undefined = reqBody.stationDone;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { table: true },
    });

    if (!order || order.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Order not found", code: "KIT-007" }, { status: 404 });
    }

    const orderRef = order.id.slice(-4).toUpperCase();

    // Stations: one station finished its dishes. The order is "ready" only when every station is done.
    if (stationDone) {
      if (order.status === "new") {
        await prisma.order.update({ where: { id }, data: { status: "preparing", startedAt: order.startedAt ?? new Date() } });
        order.status = "preparing";
      }
      if (order.status !== "preparing") return NextResponse.json({ error: "This order is not being prepared.", code: "KIT-008" }, { status: 400 });
      await prisma.orderItem.updateMany({
        where: { orderId: id, readyAt: null, ...(stationDone === "none" ? { stationId: null } : { stationId: String(stationDone) }) },
        data: { readyAt: new Date() },
      });
      const left = await prisma.orderItem.count({ where: { orderId: id, readyAt: null } });
      if (left > 0) return NextResponse.json({ success: true, partial: true, left });
      status = "ready";
    }

    if (status && status !== order.status) {
      // money integrity: once an order is paid or prepared, only management can undo it (cancelling a sale after the cash is taken is the classic skim)
      if (!isOwner && (order.paidAt || (status === "cancelled" && ["ready", "completed"].includes(order.status)))) {
        await audit(session.restaurantId, actorOf(session), "order.change.refused", `#${orderRef} ${order.status} -> ${status}${order.paidAt ? " (paid)" : ""}`, order.id);
        return NextResponse.json({ error: "Only management can change a paid or prepared order.", code: "KIT-009" }, { status: 403 });
      }
      const allowed = VALID_TRANSITIONS[order.status] ?? [];
      if (!allowed.includes(status)) {
        return NextResponse.json({ error: `Cannot change order from "${order.status}" to "${status}"`, code: "KIT-010" },
          { status: 400 }
        );
      }
    }

    const updateData: { status?: string; paidAt?: Date; startedAt?: Date; readyAt?: Date; servedAt?: Date; servedById?: string } = {};
    if (status) updateData.status = status;
    const now = new Date();
    if (status === "preparing" && !order.startedAt) updateData.startedAt = now;
    if (status === "ready" && status !== order.status) updateData.readyAt = now;
    if (status === "completed" && status !== order.status) {
      updateData.servedAt = now;
      if (session.staffId) updateData.servedById = session.staffId;
    }

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
      include: { items: true, table: true },
    });
    if (status === "cancelled" && order.status !== "cancelled") await audit(session.restaurantId, actorOf(session), "order.cancel", `#${orderRef} was \"${order.status}\", ${order.total} DZD${order.paidAt ? " (already paid)" : ""}`, order.id);
    if (order.paidAt && status && status !== order.status) await audit(session.restaurantId, actorOf(session), "order.paid.changed", `#${orderRef} ${order.status} -> ${status}`, order.id);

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
        tableId: order.tableId,
        orderId: order.id,
        targetStaffId: order.waiterId ?? order.table?.waiterId ?? null,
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
        description: `${tableDesc} — by ${actorOf(session).name}`,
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
            data: { reservedUntil: null, status: "available", waiterId: null },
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
    return NextResponse.json({ error: "Server error", code: "KIT-011" }, { status: 500 });
  }
}
