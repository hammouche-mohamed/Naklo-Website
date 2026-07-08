import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get all restaurants with subscription info
    const restaurants = await prisma.restaurant.findMany({
      select: {
        id: true,
        name: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        subscriptionStartDate: true,
        subscriptionEndDate: true,
        subscriptionGracePeriodEnd: true,
        isAccessDisabled: true,
        lastPaymentDate: true,
        createdAt: true,
      },
      orderBy: {
        subscriptionStatus: "asc",
      },
    });

    // Add calculated fields
    const now = new Date();
    const enriched = restaurants.map((r) => ({
      ...r,
      daysUntilExpiry: r.subscriptionEndDate
        ? Math.ceil((r.subscriptionEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        : null,
      isInGracePeriod: r.subscriptionGracePeriodEnd
        ? r.subscriptionGracePeriodEnd > now
        : false,
      daysUntilSuspension: r.subscriptionGracePeriodEnd
        ? Math.ceil((r.subscriptionGracePeriodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        : null,
    }));

    return NextResponse.json({
      success: true,
      restaurants: enriched,
    });
  } catch (error) {
    console.error("[GET_ADMIN_SUBSCRIPTIONS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
