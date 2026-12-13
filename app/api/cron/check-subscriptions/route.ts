import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runReminders } from "@/lib/reminders";
import { reconcilePending } from "@/lib/billing";
import { runSummaries } from "@/lib/summaries";
import { pruneErrors } from "@/lib/errorLog";
import { pruneAccessLogs } from "@/lib/accessLog";
import { pruneSessions } from "@/lib/sessions";
import { GRACE_DAYS } from "@/lib/subscription";
import { runAddressRelease } from "@/lib/address";
import { runBackupReminder } from "@/lib/backupReminder";
import { sweepMedia } from "@/lib/media";
import { publicAppOrigin, publicRequestOrigin } from "@/lib/hosts";
import { clearLock } from "@/lib/lock";
import { acquireLock } from "@/lib/distributedLock";

// This endpoint should be called by a cron job (e.g., EasyCron, AWS Lambda, etc.)
// It checks for expired subscriptions and moves them to GRACE_PERIOD or EXPIRED status

export async function POST(request: NextRequest) {
  try {
    // Verify this is called from authorized source (simple token check)
    const authHeader = request.headers.get("authorization");
    const expectedToken = process.env.CRON_SECRET_TOKEN;

    const given = authHeader?.startsWith("Bearer ") ? Buffer.from(authHeader.slice(7)) : null;
    const want = expectedToken ? Buffer.from(expectedToken) : null;
    if (!want || want.length < 16 || !given || given.length !== want.length || !timingSafeEqual(given, want)) {
      return NextResponse.json({ error: "Unauthorized", code: "CRN-001" }, { status: 401 });
    }

    const lock = await acquireLock("cron:subscriptions", 55 * 60_000);
    if (!lock.acquired) {
      return NextResponse.json({ success: true, skipped: "already_running" });
    }
    try {

    const now = new Date();

    // Find subscriptions that have ended
    const expiredSubscriptions = await prisma.restaurant.findMany({
      where: {
        subscriptionEndDate: {
          lt: now,
        },
        subscriptionStatus: { not: "EXPIRED" },
        isAccessDisabled: false,
        pausedAt: null,
      },
    });

    let graceCount = 0;
    let suspendCount = 0;

    for (const restaurant of expiredSubscriptions) {
      const gracePeriodEnd = restaurant.subscriptionGracePeriodEnd || 
        new Date(restaurant.subscriptionEndDate!.getTime() + GRACE_DAYS * 24 * 60 * 60 * 1000);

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
        clearLock(restaurant.id);
        suspendCount++;
      }
    }

    // E-mail reminders (7 / 1 day before the end, and when it expires)
    await pruneErrors().catch(() => null);
    await pruneAccessLogs().catch(() => null);
    await pruneSessions().catch(() => null);
    const base = publicAppOrigin() ?? publicRequestOrigin(request.headers.get("host"));
    const reminders = await runReminders(base);
    const addresses = await runAddressRelease(base).catch(() => null); // unpaid trials: 30 days, then the address is free again
    const backupReminder = await runBackupReminder(base).catch(() => "failed"); // the newest backup is too old
    const media = await sweepMedia().catch(() => null); // photos nothing uses any more
    const online = await reconcilePending().catch(() => null); // online payments whose webhook never arrived
    const summaries = await runSummaries(base).catch(() => null);

    return NextResponse.json({
      success: true,
      reminders,
      addresses,
      backupReminder,
      media,
      online,
      message: "Subscription check completed",
      graceCount,
      suspendCount,
      totalProcessed: expiredSubscriptions.length,
    });
    } finally {
      await lock.release();
    }
  } catch (error) {
    console.error("[POST_CHECK_SUBSCRIPTIONS]", error);
    return NextResponse.json({ error: "Server error", code: "CRN-002" }, { status: 500 });
  }
}
