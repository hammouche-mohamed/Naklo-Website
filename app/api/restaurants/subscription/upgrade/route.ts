import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

// Pricing for each tier (monthly in smallest currency unit)
const TIER_PRICING: Record<string, number> = {
  BASIC: 50000,    // 500 DZD/month
  MID: 100000,     // 1000 DZD/month
  ADVANCED: 150000, // 1500 DZD/month
};

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { toTier, paymentMethod } = await request.json();

    if (!toTier || !TIER_PRICING[toTier]) {
      return NextResponse.json({ error: "Invalid tier" }, { status: 400 });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: session.restaurantId },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const currentTier = restaurant.subscriptionTier;

    // Check if trying to downgrade
    const tierOrder: Record<string, number> = { BASIC: 0, MID: 1, ADVANCED: 2 };
    const toTierOrder = tierOrder[toTier] ?? -1;
    const currentTierOrder = tierOrder[currentTier] ?? 0;
    
    if (toTierOrder < currentTierOrder) {
      return NextResponse.json(
        { error: "Cannot downgrade mid-month. Downgrade scheduled for month-end.", status: 403 },
        { status: 403 }
      );
    }

    // If already at this tier
    if (toTier === currentTier) {
      return NextResponse.json({ error: "Already subscribed to this tier" }, { status: 400 });
    }

    const now = new Date();
    let proratedAmount = 0;
    let chargeAmount = 0;
    let newEndDate = new Date(now);

    // Calculate prorated amount for upgrade
    if (toTier !== currentTier) {
      const currentPrice = TIER_PRICING[currentTier];
      const newPrice = TIER_PRICING[toTier];
      const priceDifference = newPrice - currentPrice;

      // Get days remaining in current billing cycle
      const subscriptionStart = restaurant.subscriptionStartDate || now;
      const subscriptionEnd = restaurant.subscriptionEndDate || new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());

      const daysInCycle = Math.ceil(
        (subscriptionEnd.getTime() - subscriptionStart.getTime()) / (1000 * 60 * 60 * 24)
      );
      const daysRemaining = Math.ceil(
        (subscriptionEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );

      // If within first 15 days: pay prorated difference + full next month
      // If after 15 days: pay full price for rest of month + next month
      if (daysInCycle - daysRemaining <= 15) {
        // First 15 days: prorated difference
        proratedAmount = Math.ceil((priceDifference * daysRemaining) / daysInCycle);
        // Plus full next month
        chargeAmount = proratedAmount + newPrice;
      } else {
        // After 15 days: full price for remaining + next month
        chargeAmount = newPrice + newPrice;
      }

      // Update end date to one month from payment date
      const nextMonthDate = new Date(now);
      nextMonthDate.setMonth(nextMonthDate.getMonth() + 1);
      newEndDate = nextMonthDate;
    }

    // Update restaurant subscription
    const updated = await prisma.restaurant.update({
      where: { id: session.restaurantId },
      data: {
        subscriptionTier: toTier,
        subscriptionStatus: "ACTIVE",
        subscriptionStartDate: now,
        subscriptionEndDate: newEndDate,
        subscriptionGracePeriodEnd: null,
        isAccessDisabled: false,
        lastPaymentDate: now,
      },
    });

    // Record subscription history
    await prisma.subscriptionHistory.create({
      data: {
        restaurantId: session.restaurantId,
        action: currentTier === toTier ? "RENEW" : "UPGRADE",
        fromTier: currentTier,
        toTier,
        amountPaid: chargeAmount,
        proratedAmount: proratedAmount > 0 ? proratedAmount : null,
        paymentMethod,
        startDate: now,
        endDate: newEndDate,
        notes: proratedAmount > 0 
          ? `Prorated upgrade: ${proratedAmount} for remaining days, ${TIER_PRICING[toTier]} for next month`
          : undefined,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Subscription upgraded successfully",
      subscription: {
        tier: updated.subscriptionTier,
        status: updated.subscriptionStatus,
        endDate: updated.subscriptionEndDate,
      },
      chargeAmount,
      proratedAmount,
    });
  } catch (error) {
    console.error("[POST_UPGRADE_SUBSCRIPTION]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
