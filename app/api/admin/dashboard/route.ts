import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized", code: "DSH-006" }, { status: 401 });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Fetch stats for today (exclude cancelled orders from revenue)
    const orders = await prisma.order.findMany({
      where: {
        restaurantId: session.restaurantId,
        createdAt: { gte: today },
        status: { not: "cancelled" },
      },
      include: { items: true, table: true },
    });

    const activeTables = await prisma.table.count({
      where: {
        restaurantId: session.restaurantId,
        status: { in: ["occupied", "cleaning"] },
      },
    });

    const totalRevenue = orders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = orders.length;

    // Simple top items calculation
    const itemCounts: Record<string, number> = {};
    const itemRevenues: Record<string, number> = {};
    for (const order of orders) {
      for (const item of order.items) {
        itemCounts[item.name] = (itemCounts[item.name] || 0) + item.qty;
        itemRevenues[item.name] = (itemRevenues[item.name] || 0) + (item.price * item.qty);
      }
    }

    const topItems = Object.entries(itemCounts)
      .map(([name, qty]) => ({ name, qty, revenue: itemRevenues[name] }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return NextResponse.json({
      success: true,
      stats: {
        revenue: totalRevenue,
        orders: totalOrders,
        activeTables,
        recentOrders: orders.slice(0, 5),
        topItems,
      },
    });
  } catch (error) {
    console.error("[GET_ADMIN_DASHBOARD]", error);
    return NextResponse.json({ error: "Server error", code: "DSH-007" }, { status: 500 });
  }
}
