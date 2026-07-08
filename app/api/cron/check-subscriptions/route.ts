import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// This endpoint should be called by a cron job (e.g., EasyCron, AWS Lambda, etc.)
// It checks for expired subscriptions and moves them to GRACE_PERIOD or EXPIRED status

export async function POST(request: NextRequest) {
  try {
    // Verify this is called from authorized source (simple token check)
    const authHeader = request.headers.get("authorization");
    const expectedToken = process.env.CRON_SECRET_TOKEN;

    if (!authHeader?.startsWith("Bearer ") || authHeader.slice(7) !== expectedToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();

    // Find subscriptions that have ended
    const expiredSubscriptions = await prisma.restaurant.findMany({
      where: {
        subscriptionEndDate: {
          lt: now,
        },
        subscriptionStatus: { not: "EXPIRED" },
        isAccessDisabled: false,
      },
    });

    let graceCount = 0;
    let suspendCount = 0;

    for (const restaurant of expiredSubscriptions) {
      const gracePeriodEnd = restaurant.subscriptionGracePeriodEnd || 
        new Date(restaurant.subscriptionEndDate!.getTime() + 3 * 24 * 60 * 60 * 1000); // 3 days grace

      if (now < gracePeriodEnd) {
        // Still in grace period
        await prisma.restaurant.update({
          where: { id: restaurant.id },
          data: {
            subscriptionStatus: "GRACE_PERIOD",
            subscriptionGracePeriodEnd: gracePeriodEnd,
          },
        });
        graceCount++;
      } else {
        // Grace period ended, suspend access
        await prisma.restaurant.update({
          where: { id: restaurant.id },
          data: {
            subscriptionStatus: "EXPIRED",
            isAccessDisabled: true,
          },
        });
        suspendCount++;
      }
    }

    return NextResponse.json({
      success: true,
      message: "Subscription check completed",
      graceCount,
      suspendCount,
      totalProcessed: expiredSubscriptions.length,
    });
  } catch (error) {
    console.error("[POST_CHECK_SUBSCRIPTIONS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
