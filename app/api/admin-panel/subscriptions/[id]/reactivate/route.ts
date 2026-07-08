import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

const TIER_PRICING: Record<string, number> = {
  BASIC: 50000,
  MID: 100000,
  ADVANCED: 150000,
};

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { paymentMethod, customEndDate } = await request.json();

    const restaurant = await prisma.restaurant.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        subscriptionTier: true,
        subscriptionEndDate: true,
      },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const now = new Date();
    const nextMonthStart = customEndDate
      ? new Date(customEndDate)
      : new Date(now);
    nextMonthStart.setMonth(nextMonthStart.getMonth() + 1);

    // Reactivate subscription
    const updated = await prisma.restaurant.update({
      where: { id },
      data: {
        subscriptionStatus: "ACTIVE",
        subscriptionStartDate: now,
        subscriptionEndDate: nextMonthStart,
        subscriptionGracePeriodEnd: null,
        isAccessDisabled: false,
        lastPaymentDate: now,
      },
    });

    // Record in subscription history
    await prisma.subscriptionHistory.create({
      data: {
        restaurantId: id,
        action: "REACTIVATED",
        fromTier: null,
        toTier: restaurant.subscriptionTier,
        amountPaid: TIER_PRICING[restaurant.subscriptionTier],
        paymentMethod,
        startDate: now,
        endDate: nextMonthStart,
        notes: "Reactivated after grace period payment",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Subscription reactivated",
      subscription: {
        tier: updated.subscriptionTier,
        status: updated.subscriptionStatus,
        startDate: updated.subscriptionStartDate,
        endDate: updated.subscriptionEndDate,
      },
    });
  } catch (error) {
    console.error("[PATCH_REACTIVATE_SUBSCRIPTION]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
