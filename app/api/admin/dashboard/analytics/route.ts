import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get last 7 days of data and last 28 days for weekly buckets
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const twentyEightDaysAgo = new Date(now);
    twentyEightDaysAgo.setDate(twentyEightDaysAgo.getDate() - 28);
    twentyEightDaysAgo.setHours(0, 0, 0, 0);

    const orders28 = await prisma.order.findMany({
      where: {
        restaurantId: session.restaurantId,
        createdAt: { gte: twentyEightDaysAgo },
        status: { not: "cancelled" },
      },
      include: {
        items: {
          include: {
            menuItem: {
              include: { category: true },
            },
          },
        },
      },
    });

    const orders = orders28.filter((order) => order.createdAt >= sevenDaysAgo);

    // Calculate summary metrics for last 7 days
    const totalRevenue = orders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = orders.length;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Get previous 7 days for trend calculation
    const twoWeeksAgo = new Date(sevenDaysAgo);
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 7);

    const previousOrders = orders28.filter(
      (order) => order.createdAt >= twoWeeksAgo && order.createdAt < sevenDaysAgo,
    );

    const prevRevenue = previousOrders.reduce((sum, order) => sum + order.total, 0);
    const prevOrders = previousOrders.length;
    const prevAvgValue = prevOrders > 0 ? prevRevenue / prevOrders : 0;

    // Calculate trends
    const revenueTrend = prevRevenue > 0 ? ((totalRevenue - prevRevenue) / prevRevenue) * 100 : 0;
    const ordersTrend = prevOrders > 0 ? ((totalOrders - prevOrders) / prevOrders) * 100 : 0;
    const avgValueTrend = prevAvgValue > 0 ? ((avgOrderValue - prevAvgValue) / prevAvgValue) * 100 : 0;

    const canonicalWeekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    const dayNames: string[] = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date(sevenDaysAgo);
      date.setDate(date.getDate() + i);
      dayNames.push(canonicalWeekDays[date.getDay()]);
    }

    const dailyData: Record<string, { revenue: number; orders: number }> = {};
    for (const dayName of dayNames) {
      dailyData[dayName] = { revenue: 0, orders: 0 };
    }

    for (const order of orders) {
      const orderDayName = canonicalWeekDays[order.createdAt.getDay()];
      if (dailyData[orderDayName]) {
        dailyData[orderDayName].revenue += order.total;
        dailyData[orderDayName].orders += 1;
      }
    }

    const todayName = canonicalWeekDays[now.getDay()];
    const revenueOverTime = dayNames.map((name) => ({
      name,
      revenue: dailyData[name]?.revenue || 0,
      orders: dailyData[name]?.orders || 0,
      today: name === todayName,
    }));

    const weeklyData = Array.from({ length: 4 }, (_, index) => ({
      week: `W${index + 1}`,
      revenue: 0,
    }));

    for (const order of orders28) {
      const daysSinceStart = Math.floor((order.createdAt.getTime() - twentyEightDaysAgo.getTime()) / (1000 * 60 * 60 * 24));
      const bucket = Math.min(3, Math.max(0, Math.floor(daysSinceStart / 7)));
      weeklyData[bucket].revenue += order.total;
    }

    const weeklyRevenue = weeklyData.map((item, index) => ({
      day: item.week,
      value: item.revenue,
      pct: 0,
      today: index === 3,
    }));

    const maxWeekly = Math.max(...weeklyRevenue.map((item) => item.value), 1);
    const weeklyChart = weeklyRevenue.map((item) => ({
      ...item,
      pct: Math.round((item.value / maxWeekly) * 100),
    }));

    // Calculate sales by category - access through menuItem relation
    const categoryMap: Record<string, number> = {};
    for (const order of orders) {
      for (const item of order.items) {
        const categoryName = (item as any).menuItem?.category?.name || "Uncategorized";
        categoryMap[categoryName] = (categoryMap[categoryName] || 0) + item.qty;
      }
    }

    const salesByCategory = Object.entries(categoryMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    return NextResponse.json({
      success: true,
      metrics: {
        totalRevenue,
        totalOrders,
        avgOrderValue,
        revenueTrend,
        ordersTrend,
        avgValueTrend,
      },
      revenueOverTime,
      weeklyRevenue: weeklyChart,
      salesByCategory,
    });
  } catch (error) {
    console.error("[GET_ADMIN_ANALYTICS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
