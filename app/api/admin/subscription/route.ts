import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const targetMonth = result.getMonth() + months;
  result.setMonth(targetMonth);
  if (result.getMonth() !== ((targetMonth % 12) + 12) % 12) {
    result.setDate(0);
  }
  return result;
}

function computeExpiry(billingCycle: string): Date {
  const now = new Date();
  if (billingCycle === "semi") {
    return addMonths(now, 6);
  } else if (billingCycle === "yearly") {
    return addMonths(now, 12);
  }
  return addMonths(now, 1);
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { planId, billingCycle = "monthly" } = await request.json();
    if (!planId) {
      return NextResponse.json({ error: "Plan ID is required" }, { status: 400 });
    }

    // Verify plan exists
    const plan = await prisma.platformPlan.findUnique({ where: { id: planId } });
    if (!plan) {
      return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    }

    const planExpiresAt = computeExpiry(billingCycle);

    // Update restaurant plan + expiry
    const updated = await prisma.restaurant.update({
      where: { id: session.restaurantId },
      data: { plan: planId, planExpiresAt },
    });

    return NextResponse.json({
      success: true,
      plan: updated.plan,
      planExpiresAt: updated.planExpiresAt,
      billingCycle,
    });
  } catch (error: any) {
    console.error("[POST_SUBSCRIPTION]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
