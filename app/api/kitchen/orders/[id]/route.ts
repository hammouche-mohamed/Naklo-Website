import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { audit, actorOf } from "@/lib/audit";

const VALID_TRANSITIONS: Record<string, string[]> = {
  new: ["preparing", "cancelled"],
  preparing: ["new", "ready", "cancelled"],
  ready: ["preparing", "completed", "cancelled"],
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
    const restaurantId = session.restaurantId;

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

    if (!order || order.restaurantId !== restaurantId) {
      return NextResponse.json({ error: "Order not found", code: "KIT-007" }, { status: 404 });
    }

    const orderRef = order.id.slice(-4).toUpperCase();

    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.order.findFirst({
        where: { id, restaurantId },
        include: { table: true },
      });
      if (!current) return { kind: "missing" as const };

      let currentStatus = current.status;
      let targetStatus = status;
      const now = new Date();

      // Stations: mark only this station's lines, atomically with the order transition.
      if (stationDone) {
        if (currentStatus === "new") {
          const claimed = await tx.order.updateMany({
            where: { id, restaurantId, status: "new" },
            data: { status: "preparing", startedAt: current.startedAt ?? now },
          });
          if (claimed.count !== 1) return { kind: "conflict" as const };
          currentStatus = "preparing";
        }
        if (currentStatus !== "preparing") return { kind: "invalid" as const, error: "This order is not being prepared.", code: "KIT-008" };
        await tx.orderItem.updateMany({
          where: stationDone === "none"
            ? { orderId: id, readyAt: null, stationId: null }
            : { orderId: id, readyAt: null, stationId: String(stationDone) },
          data: { readyAt: now },
        });
        const left = await tx.orderItem.count({ where: { orderId: id, readyAt: null } });
        if (left > 0) {
          const updated = await tx.order.findUnique({ where: { id }, include: { items: true, table: true } });
          return { kind: "partial" as const, left, updated };
        }
        targetStatus = "ready";
      }

      if (targetStatus && targetStatus !== currentStatus) {
        if (role === "KITCHEN" && targetStatus === "completed" && current.orderType !== "takeaway") {
          return { kind: "kitchen_serve" as const };
        }
        if (!isOwner && (current.paidAt || (targetStatus === "cancelled" && ["ready", "completed"].includes(currentStatus)))) {
          return { kind: "forbidden" as const };
        }
        if (!(VALID_TRANSITIONS[currentStatus] ?? []).includes(targetStatus)) {
          return { kind: "transition" as const, from: currentStatus, to: targetStatus };
        }
      }

      const updateData: { status?: string; paidAt?: Date; startedAt?: Date; readyAt?: Date; servedAt?: Date; servedById?: string } = {};
      if (targetStatus && targetStatus !== currentStatus) updateData.status = targetStatus;
      if (targetStatus === "preparing" && !current.startedAt) updateData.startedAt = now;
      if (targetStatus === "ready" && targetStatus !== currentStatus) updateData.readyAt = now;
      if (targetStatus === "completed" && targetStatus !== currentStatus) {
        updateData.servedAt = now;
        if (session.staffId) updateData.servedById = session.staffId;
      }

      if (targetStatus && targetStatus !== currentStatus) {
        const claimed = await tx.order.updateMany({
          where: { id, restaurantId, status: currentStatus },
          data: updateData,
        });
        if (claimed.count !== 1) return { kind: "conflict" as const };
      }

      let freedTableNumber: string | null = null;
      if (current.tableId && current.orderType === "dine-in") {
        if (targetStatus === "preparing" && currentStatus === "new") {
          await tx.table.updateMany({
            where: { id: current.tableId, restaurantId },
            data: { reservedUntil: new Date(Date.now() + 4 * 60 * 60 * 1000), status: "occupied" },
          });
        }
        if (targetStatus === "cancelled") {
          const activeOrders = await tx.order.count({
            where: {
              tableId: current.tableId,
              restaurantId,
              id: { not: id },
              status: { in: ["new", "preparing", "ready"] },
            },
          });
          if (activeOrders === 0) {
            await tx.table.updateMany({
              where: { id: current.tableId, restaurantId },
              data: { reservedUntil: null, status: "available", waiterId: null },
            });
            const table = await tx.table.findFirst({ where: { id: current.tableId, restaurantId }, select: { number: true } });
            freedTableNumber = table?.number ?? null;
          }
        }
      }

      const updated = await tx.order.findUnique({ where: { id }, include: { items: true, table: true } });
      return { kind: "ok" as const, oldStatus: currentStatus, updated, freedTableNumber };
    });

    if (result.kind === "missing") return NextResponse.json({ error: "Order not found", code: "KIT-007" }, { status: 404 });
    if (result.kind === "conflict") return NextResponse.json({ error: "The order changed while you were updating it. Refresh and try again.", code: "KIT-010" }, { status: 409 });
    if (result.kind === "invalid") return NextResponse.json({ error: result.error, code: result.code }, { status: 400 });
    if (result.kind === "kitchen_serve") {
      return NextResponse.json({ error: "Only waiters or management can mark a dine-in order as served.", code: "KIT-012" }, { status: 403 });
    }
    if (result.kind === "forbidden") {
      await audit(restaurantId, actorOf(session), "order.change.refused", `#${orderRef} ${order.status} -> ${status}${order.paidAt ? " (paid)" : ""}`, order.id);
      return NextResponse.json({ error: "Only management can change a paid or prepared order.", code: "KIT-009" }, { status: 403 });
    }
    if (result.kind === "transition") return NextResponse.json({ error: `Cannot change order from "${result.from}" to "${result.to}"`, code: "KIT-010" }, { status: 400 });
    if (result.kind === "partial") return NextResponse.json({ success: true, partial: true, left: result.left });

    const updated = result.updated;
    const previousStatus = result.oldStatus;
    status = status ?? (stationDone ? "ready" : undefined);
    if (status === "cancelled" && previousStatus !== "cancelled") await audit(restaurantId, actorOf(session), "order.cancel", `#${orderRef} was "${previousStatus}", ${updated?.total ?? 0} DZD${updated?.paidAt ? " (already paid)" : ""}`, id);
    if (updated?.paidAt && status && status !== previousStatus) await audit(restaurantId, actorOf(session), "order.paid.changed", `#${orderRef} ${previousStatus} -> ${status}`, id);

    if (status === "ready" && previousStatus !== "ready") {
      const tableDesc = updated?.table
        ? `Table ${updated.table.number}  -  ready to serve`
        : "Takeaway order ready for pickup";

      await createNotification({
        restaurantId,
        type: "order_ready",
        title: `Order Ready #${orderRef}`,
        description: tableDesc,
        recipientRole: "WAITER",
        tableId: updated?.tableId,
        orderId: id,
      });
    }

    if (status === "completed" && previousStatus !== "completed") {
      const tableDesc = updated?.table
        ? `Table ${updated.table.number}  -  ${updated.total} DZD`
        : `Takeaway  -  ${updated?.total ?? 0} DZD`;

      await createNotification({
        restaurantId,
        type: "order_completed",
        title: `Order Completed #${orderRef}`,
        description: tableDesc,
        recipientRole: "BOTH",
      });
    }

    if (status === "cancelled" && previousStatus !== "cancelled") {
      const tableDesc = updated?.table
        ? `Table ${updated.table.number}  -  order cancelled (please inform the guests)`
        : "Takeaway order cancelled (please inform the customer)";

      await createNotification({
        restaurantId,
        type: "order_cancelled",
        title: `Order Cancelled #${orderRef}`,
        description: `${tableDesc}  -  by ${actorOf(session).name}`,
        tableId: updated?.tableId,
        orderId: id,
      });
    }

    if (status === "cancelled" && result.freedTableNumber) {
      await createNotification({
        restaurantId,
        type: "table_freed",
        title: `Table ${result.freedTableNumber} Available`,
        description: `Order #${orderRef} cancelled`,
      });
    }

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error("[PATCH_KITCHEN_ORDER]", error);
    return NextResponse.json({ error: "Server error", code: "KIT-011" }, { status: 500 });
  }
}
