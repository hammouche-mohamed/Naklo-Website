import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { getValidatedSession } from "@/lib/auth";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { audit, actorOf } from "@/lib/audit";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // public (the guest follows their order by its link): slow down anyone trying many ids
    if (!rateLimit(`order-view:${clientIp(request.headers)}`, 240, 60_000)) return NextResponse.json({ error: "Too many requests", code: "ORD-007" }, { status: 429 });
    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        table: true,
        restaurant: {
          select: { name: true, logo: true, address: true, phone: true, settings: { select: { vatRate: true } } },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found", code: "ORD-008" }, { status: 404 });
    }

    // How long this restaurant usually takes (last 14 days), so the guest sees a real estimate
    let avgPrepMins: number | null = null;
    if (order.status === "new" || order.status === "preparing") {
      const since = new Date(Date.now() - 14 * 86_400_000);
      const done = await prisma.order.findMany({
        where: { restaurantId: order.restaurantId, readyAt: { not: null }, createdAt: { gte: since } },
        select: { createdAt: true, readyAt: true },
        take: 200,
        orderBy: { createdAt: "desc" },
      });
      if (done.length >= 3) {
        const mins = done.map((o) => (o.readyAt!.getTime() - o.createdAt.getTime()) / 60000);
        avgPrepMins = Math.max(3, Math.round(mins.reduce((a, b) => a + b, 0) / mins.length));
      }
    }
    const review = await prisma.review.findUnique({ where: { orderId: order.id }, select: { rating: true } });

    // The link is the only secret, so a stranger who gets hold of it must not also get the guest's phone number, name or the staff who served.
    // Staff of THIS restaurant still see everything.
    const viewer = await getValidatedSession(request);
    const isStaff = !!viewer && viewer.restaurantId === order.restaurantId;
    const { customerPhone, customerName, waiterId, paidById, servedById, clientRef, specialInstructions, ...safe } = order;
    void customerPhone; void customerName; void waiterId; void paidById; void servedById; void clientRef;
    // the table's id / QR code are the key of its link: a guest only needs the table NUMBER
    const guestView = { ...safe, tableId: null, table: order.table ? { number: order.table.number } : null, specialInstructions };
    return NextResponse.json({ success: true, order: { ...(isStaff ? order : guestView), avgPrepMins, review } });
  } catch (error) {
    console.error("[GET_ORDER]", error);
    return NextResponse.json({ error: "Server error", code: "ORD-009" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!rateLimit(`order-act:${clientIp(request.headers)}`, 60, 60_000)) return NextResponse.json({ error: "Too many requests", code: "ORD-010" }, { status: 429 });
    const { id } = await params;
    const body = await request.json();
    const { action } = body;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { table: true, items: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found", code: "ORD-011" }, { status: 404 });
    }

    const orderRef = order.id.slice(-4).toUpperCase();

    if (action === "cancel") {
      if (order.status !== "new") {
        return NextResponse.json({ error: "Order can only be cancelled before kitchen starts preparing", code: "ORD-012" },
          { status: 400 }
        );
      }

      await audit(order.restaurantId, { name: "Guest", role: "GUEST" }, "order.cancel", `#${orderRef} cancelled by the guest (${order.total} DZD)`, order.id);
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
            data: { status: "available", reservedUntil: null, waiterId: null },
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
      // Recording a payment is a staff action — diners can only cancel
      const session = await getValidatedSession(request);
      const role = session?.selectedRole || session?.role || "";
      if (!session || session.restaurantId !== order.restaurantId || !["RESTAURANT_OWNER", "ADMIN", "WAITER"].includes(role)) {
        return NextResponse.json({ error: "Unauthorized", code: "ORD-013" }, { status: 401 });
      }
      if (role === "WAITER") {
        // The owner decides whether waiters may record payments (Settings › Features)
        const settings = await prisma.restaurantSettings.findUnique({ where: { restaurantId: order.restaurantId }, select: { waiterCanPay: true } });
        if (settings && !settings.waiterCanPay) {
          return NextResponse.json({ error: "Payments are handled by management.", code: "ORD-014" }, { status: 403 });
        }
      }
      if (order.paidAt) {
        return NextResponse.json({ error: "Order already paid", code: "ORD-015" }, { status: 400 });
      }
      if (!["ready", "completed"].includes(order.status)) {
        return NextResponse.json({ error: "Order is not ready for payment yet", code: "ORD-016" }, { status: 400 });
      }

      const paidAt = new Date();
      // atomic: two staff pressing "pay" at once record ONE payment (the second one finds it already paid)
      const claimed = await prisma.order.updateMany({ where: { id, paidAt: null }, data: { paidAt } });
      if (claimed.count === 0) return NextResponse.json({ error: "Order already paid", code: "ORD-017" }, { status: 400 });
      await audit(order.restaurantId, actorOf(session), "order.pay", `#${orderRef} ${order.total} DZD (${["cash", "card", "other"].includes(body.method) ? body.method : "cash"})`, order.id);
      const updated = await prisma.order.update({
        where: { id },
        data: {
          paidAt,
          paidById: session.staffId ?? null,
          paymentMethod: ["cash", "card", "other"].includes(body.method) ? body.method : "cash",
          status: order.status === "ready" ? "completed" : order.status,
        },
        include: { items: true, table: true },
      });

      if (order.tableId && order.orderType === "dine-in") {
        const table = await prisma.table.update({
          where: { id: order.tableId },
          data: { status: "available", reservedUntil: null, waiterId: null },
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

    return NextResponse.json({ error: "Invalid action", code: "ORD-018" }, { status: 400 });
  } catch (error) {
    console.error("[PATCH_ORDER]", error);
    return NextResponse.json({ error: "Server error", code: "ORD-019" }, { status: 500 });
  }
}
