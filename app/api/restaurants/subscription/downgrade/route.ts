import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { toTier } = await request.json();

    if (!toTier || !["BASIC", "MID", "ADVANCED"].includes(toTier)) {
      return NextResponse.json({ error: "Invalid tier" }, { status: 400 });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: session.restaurantId },
      select: { subscriptionTier: true, subscriptionEndDate: true },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    // Check if trying to downgrade
    const tierOrder: Record<string, number> = { BASIC: 0, MID: 1, ADVANCED: 2 };
    const toTierOrder = tierOrder[toTier] ?? -1;
    const currentTierOrder = tierOrder[restaurant.subscriptionTier] ?? 0;
    
    if (toTierOrder >= currentTierOrder) {
      return NextResponse.json({ error: "Can only downgrade to lower tier" }, { status: 400 });
    }

    // Record downgrade request (will be applied at end of current month)
    const downgradeStartDate = restaurant.subscriptionEndDate || new Date();

    await prisma.subscriptionHistory.create({
      data: {
        restaurantId: session.restaurantId,
        action: "DOWNGRADE",
        fromTier: restaurant.subscriptionTier,
        toTier,
        startDate: downgradeStartDate,
        notes: "Downgrade scheduled for month-end. No refund will be issued.",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Downgrade scheduled for month-end",
      effectiveDate: downgradeStartDate,
      newTier: toTier,
    });
  } catch (error) {
    console.error("[POST_SCHEDULE_DOWNGRADE]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
