import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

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
      include: { table: true }
    });
    
    if (!order || order.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updateData: any = { status };
    
    // If payment is being marked, set paidAt timestamp
    if (paidAt) {
      updateData.paidAt = new Date(paidAt);
    }

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
      include: { items: true, table: true },
    });

    // Handle table reservation logic based on status changes
    if (order.tableId && order.orderType === "dine-in") {
      // Reserve table when kitchen starts preparing
      if (status === "preparing" && !order.table?.reservedUntil) {
        const reservedUntil = new Date(Date.now() + 4 * 60 * 60 * 1000); // 4 hours
        await prisma.table.update({
          where: { id: order.tableId },
          data: { reservedUntil, status: "occupied" },
        });
      }

      // Release table when payment is made
      if (paidAt) {
        await prisma.table.update({
          where: { id: order.tableId },
          data: { reservedUntil: null, status: "available" },
        });
      }

      // Release table if order is cancelled
      if (status === "cancelled") {
        await prisma.table.update({
          where: { id: order.tableId },
          data: { reservedUntil: null, status: "available" },
        });
      }
    }

    return NextResponse.json({ success: true, order: updated });
  } catch (error) {
    console.error("[PATCH_KITCHEN_ORDER]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
