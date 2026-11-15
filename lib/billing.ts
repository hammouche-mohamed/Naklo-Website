import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { clearLock } from "@/lib/lock";
import { addMonths, CYCLE_MONTHS, subscriptionState, type BillingCycle } from "@/lib/subscription";
import { createNotification } from "@/lib/notifications";
import { sendMail } from "@/lib/mailer";
import { invoiceEmail } from "@/lib/emails";
import { billingRecipient } from "@/lib/reminders";
import { getCheckout } from "@/lib/chargily";
import { noteTablePlanChange } from "@/lib/kits";

import type { Actor } from "@/lib/audit";
export type Activation = { status: "ok"; endDate: Date; emailed: boolean } | { status: "handled" } | { status: "notfound" };

/**
 * Pay an invoice: activate the plan and set the paid-until date. All or nothing, and only ONE call can win:
 * a double click, two admins, a repeated webhook or the return page racing the webhook never extend the subscription twice.
 * `from` lists the statuses that may still be turned into "paid" (an online payment that arrives late may even
 * come after the request was replaced or marked failed: the money was taken, so the plan is activated).
 */
export async function activateInvoice(id: string, actor: Actor, from: string[] = ["pending"], method?: string | null): Promise<Activation> {
  const invoice = await prisma.invoice.findUnique({ where: { id }, include: { restaurant: true } });
  if (!invoice) return { status: "notfound" };
  if (!from.includes(invoice.status)) return { status: "handled" };

  const cycle = (["monthly", "quarter", "semi", "yearly"].includes(invoice.billingCycle) ? invoice.billingCycle : "quarter") as BillingCycle;
  const now = new Date();
  const r = invoice.restaurant;
  // Where the paid period starts:
  //  - renewal while the subscription is running, or in the 5 grace days: right after the current end date (days already paid are kept,
  //    and the grace days are paid for, never free), so the period is continuous
  //  - upgrade, first payment after the free trial, or payment after the lock: today
  const priorSub = subscriptionState(r, now);
  const continuous = !invoice.isUpgrade && !r.isTrial && (priorSub.state === "ACTIVE" || priorSub.state === "GRACE_PERIOD") && !!(r.subscriptionEndDate ?? r.planExpiresAt);
  const end = addMonths(continuous ? ((r.subscriptionEndDate ?? r.planExpiresAt) as Date) : now, CYCLE_MONTHS[cycle]);
  // extra tables / waiters granted by the platform admin stay when the same plan is renewed on time; a plan change or a lapsed subscription brings the defaults back
  const keepExtras = r.plan === invoice.planId && r.extrasPlan === invoice.planId && priorSub.state !== "EXPIRED" && priorSub.state !== "SUSPENDED";
  const paidWith = method ?? invoice.paymentMethod;

  const claimed = await prisma.$transaction(async (tx) => {
    const c = await tx.invoice.updateMany({ where: { id, status: { in: from } }, data: { status: "paid", paidAt: now, failReason: null, ...(paidWith ? { paymentMethod: paidWith } : {}) } });
    if (c.count === 0) return false;
    await tx.restaurant.update({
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
    });
    await tx.subscriptionHistory.create({
      data: {
        restaurantId: r.id,
        action: r.plan === invoice.planId ? "RENEW" : "UPGRADE",
        fromTier: r.plan,
        toTier: invoice.planId,
        amountPaid: invoice.amount,
        paymentMethod: paidWith,
        startDate: now,
        endDate: end,
        notes: invoice.checkoutId ? `Chargily ${invoice.checkoutId}` : invoice.reference ? `Ref ${invoice.reference}` : null,
      },
    });
    return true;
  });
  if (!claimed) return { status: "handled" };

  clearLock(r.id);
  await noteTablePlanChange(r, invoice.planId); // a bigger / smaller table allowance: to-do for the platform, message for the owner
  await audit(r.id, actor, "invoice.approve", `${invoice.billingCycle} ${invoice.planId} ${invoice.amount} DZD (${invoice.provider})`, id);
  await createNotification({
    restaurantId: r.id,
    type: "staff_announcement",
    title: "Abonnement activé · Subscription active · تم تفعيل الاشتراك",
    description: `Merci ! Actif jusqu'au ${end.toLocaleDateString("fr-DZ")} · Thank you! Active until ${end.toLocaleDateString("en-GB")} · شكرًا! ساري حتى ${end.toLocaleDateString("ar-DZ", { numberingSystem: "latn" })}`,
    recipientRole: "OWNER",
  }).catch((e) => console.error("[INVOICE_NOTIFY]", e));

  // Receipt by e-mail (best effort: never fails the activation)
  let emailed = false;
  try {
    const to = await billingRecipient(r.id);
    if (to) {
      const plan = await prisma.platformPlan.findUnique({ where: { id: invoice.planId }, select: { name: true } });
      const mail = invoiceEmail({ restaurant: r.name, invoiceNo: `NK-${now.getFullYear()}-${invoice.id.slice(-6).toUpperCase()}`, plan: plan?.name ?? invoice.planId, cycle: invoice.billingCycle, amount: invoice.amount, method: paidWith, reference: invoice.reference ?? invoice.checkoutId, paidAt: now, from: now, until: end });
      emailed = (await sendMail({ to, ...mail })).ok;
    }
  } catch (err) {
    console.error("[INVOICE_EMAIL]", err);
  }
  return { status: "ok", endDate: end, emailed };
}

const FAIL: Record<string, string> = { failed: "failed", canceled: "canceled", expired: "expired" };

/** A payment that did not go through: remember why, and tell the owner. Never touches an invoice that is already paid. */
export async function markInvoiceFailed(id: string, reason: "failed" | "canceled" | "expired") {
  const inv = await prisma.invoice.findUnique({ where: { id } });
  if (!inv) return false;
  const c = await prisma.invoice.updateMany({ where: { id, status: "pending" }, data: { status: FAIL[reason], failReason: reason } });
  if (c.count === 0) return false;
  await audit(inv.restaurantId, { name: "Chargily", role: "PLATFORM" }, `invoice.${reason}`, `${inv.billingCycle} ${inv.planId} ${inv.amount} DZD`, id);
  const text = {
    failed: ["Paiement échoué · Payment failed · فشل الدفع", "Le paiement n'a pas abouti. Aucun montant n'a été pris. Réessayez depuis la page Abonnement. / The payment did not go through and nothing was charged. Try again from the Subscription page. / لم تتم عملية الدفع ولم يُخصم أي مبلغ. حاول مرة أخرى من صفحة الاشتراك."],
    canceled: ["Paiement annulé · Payment cancelled · أُلغي الدفع", "Vous avez annulé le paiement. Rien n'a été pris. / You cancelled the payment. Nothing was charged. / ألغيت الدفع ولم يُخصم شيء."],
    expired: ["Paiement expiré · Payment expired · انتهت مهلة الدفع", "Le lien de paiement a expiré. Recommencez depuis la page Abonnement. / The payment link expired. Start again from the Subscription page. / انتهت صلاحية رابط الدفع. ابدأ من جديد من صفحة الاشتراك."],
  }[reason];
  await createNotification({ restaurantId: inv.restaurantId, type: "staff_announcement", title: text[0], description: text[1], recipientRole: "OWNER" }).catch(() => {});
  return true;
}

/**
 * Ask Chargily what happened to a pending online invoice and apply it. Used when the owner comes back from the payment page and
 * by the daily job: a lost or late webhook never leaves a paid invoice unactivated.
 */
export async function reconcileInvoice(id: string): Promise<"paid" | "failed" | "pending" | "unknown"> {
  const inv = await prisma.invoice.findUnique({ where: { id } });
  if (!inv) return "unknown";
  if (inv.status === "paid") return "paid";
  if (inv.provider !== "chargily" || !inv.checkoutId) return inv.status === "pending" ? "pending" : "unknown";
  let co;
  try {
    co = await getCheckout(inv.checkoutId);
  } catch (e) {
    console.error("[CHARGILY_RECONCILE]", e);
    return "unknown";
  }
  if (co.status === "paid") {
    if (co.amount !== inv.amount) {
      await audit(inv.restaurantId, { name: "Chargily", role: "PLATFORM" }, "invoice.amount_mismatch", `paid ${co.amount} but invoice ${inv.amount} DZD`, id);
      return "unknown"; // a person must look at it: the invoice stays as it is
    }
    const r = await activateInvoice(id, { name: "Chargily", role: "PLATFORM" }, ["pending", "rejected", "failed", "canceled", "expired"], co.payment_method ?? "chargily");
    return r.status === "notfound" ? "unknown" : "paid";
  }
  if (co.status === "failed" || co.status === "canceled" || co.status === "expired") {
    await markInvoiceFailed(id, co.status);
    return "failed";
  }
  // never paid and the payment page is a day old: it is over
  if (Date.now() - inv.createdAt.getTime() > 24 * 3600_000) {
    await markInvoiceFailed(id, "expired");
    return "failed";
  }
  return "pending";
}

/** The daily job: settle online invoices still pending after 10 minutes. */
export async function reconcilePending() {
  const rows = await prisma.invoice.findMany({ where: { provider: "chargily", status: "pending", createdAt: { lt: new Date(Date.now() - 10 * 60_000) } }, select: { id: true }, take: 100 });
  let paid = 0;
  for (const r of rows) if ((await reconcileInvoice(r.id)) === "paid") paid++;
  return { checked: rows.length, paid };
}
