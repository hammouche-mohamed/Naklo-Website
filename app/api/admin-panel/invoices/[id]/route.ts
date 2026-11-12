import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clearLock } from "@/lib/lock";
import { getSessionFromRequest } from "@/lib/auth";
import { nextEndDate, subscriptionState, type BillingCycle } from "@/lib/subscription";
import { createNotification } from "@/lib/notifications";
import { sendMail } from "@/lib/mailer";
import { invoiceEmail } from "@/lib/emails";
import { billingRecipient } from "@/lib/reminders";

/**
 * Confirm or reject a restaurant's payment request.
 * Approving activates the plan and extends the paid-until date by the cycle.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await params;
    const { action } = await request.json();
    const invoice = await prisma.invoice.findUnique({ where: { id }, include: { restaurant: true } });
    if (!invoice) return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    if (invoice.status !== "pending") return NextResponse.json({ error: "This request was already handled." }, { status: 409 });

    if (action === "reject") {
      await prisma.invoice.update({ where: { id }, data: { status: "rejected" } });
      return NextResponse.json({ success: true });
    }
    if (action !== "approve") return NextResponse.json({ error: "Invalid action" }, { status: 400 });

    const cycle = (["monthly", "quarter", "semi", "yearly"].includes(invoice.billingCycle) ? invoice.billingCycle : "quarter") as BillingCycle;
    const now = new Date();
    const r = invoice.restaurant;
    const end = nextEndDate(r.subscriptionEndDate ?? r.planExpiresAt, cycle, now);
    // extra tables / waiters granted by the platform admin stay when the same plan is renewed on time; a plan change or a lapsed subscription brings the defaults back
    const priorState = subscriptionState(r, now).state;
    const keepExtras = r.plan === invoice.planId && r.extrasPlan === invoice.planId && priorState !== "EXPIRED" && priorState !== "SUSPENDED";

    clearLock(r.id);
    await audit(r.id, { name: session.name ?? "Naklo", role: "PLATFORM" }, "invoice.approve", `${invoice.billingCycle} ${invoice.planId} ${invoice.amount} DZD`, id);
    await prisma.$transaction([
      prisma.invoice.update({ where: { id }, data: { status: "paid", paidAt: now } }),
      prisma.restaurant.update({
        where: { id: r.id },
        data: {
          plan: invoice.planId,
          subscriptionStatus: "ACTIVE",
          subscriptionStartDate: now,
          subscriptionEndDate: end,
          planExpiresAt: end,
          subscriptionGracePeriodEnd: null,
          isAccessDisabled: false,
          pausedAt: null,
          pausedDaysLeft: null,
          pausedMsLeft: null,
          lastPaymentDate: now,
          isTrial: false, // the first payment ends the trial
          ...(keepExtras ? {} : { extraTables: 0, extraWaiters: 0, extrasPlan: null }),
        },
      }),
      prisma.subscriptionHistory.create({
        data: {
          restaurantId: r.id,
          action: r.plan === invoice.planId ? "RENEW" : "UPGRADE",
          fromTier: r.plan,
          toTier: invoice.planId,
          amountPaid: invoice.amount,
          paymentMethod: invoice.paymentMethod,
          startDate: now,
          endDate: end,
          notes: invoice.reference ? `Ref ${invoice.reference}` : null,
        },
      }),
    ]);

    await createNotification({
      restaurantId: r.id,
      type: "staff_announcement",
      title: "Abonnement activé",
      description: `Merci ! Votre offre est active jusqu'au ${end.toLocaleDateString("fr-DZ")}.`,
      recipientRole: "OWNER",
    });

    // Receipt by e-mail (best effort: approving never fails because mail is down or not set up)
    let emailed = false;
    try {
      const to = await billingRecipient(r.id);
      if (to) {
        const plan = await prisma.platformPlan.findUnique({ where: { id: invoice.planId }, select: { name: true } });
        const mail = invoiceEmail({ restaurant: r.name, invoiceNo: `NK-${now.getFullYear()}-${invoice.id.slice(-6).toUpperCase()}`, plan: plan?.name ?? invoice.planId, cycle: invoice.billingCycle, amount: invoice.amount, method: invoice.paymentMethod, reference: invoice.reference, paidAt: now, from: now, until: end });
        emailed = (await sendMail({ to, ...mail })).ok;
      }
    } catch (err) {
      console.error("[INVOICE_EMAIL]", err);
    }

    return NextResponse.json({ success: true, endDate: end, emailed });
  } catch (error) {
    console.error("[APPROVE_INVOICE]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
