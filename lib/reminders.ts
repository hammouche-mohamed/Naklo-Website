import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { expiredEmail, graceEmail, reminderEmail } from "@/lib/emails";
import { getPlatformSettings, parseReminderDays } from "@/lib/platform";
import { subscriptionState } from "@/lib/subscription";

/** Where a restaurant's invoices and reminders go: the address the platform admin set, else the owner's e-mail. */
export async function billingRecipient(restaurantId: string): Promise<string | null> {
  const r = await prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { billingEmail: true, users: { where: { role: "RESTAURANT_OWNER" }, select: { email: true }, take: 1 } } });
  return r?.billingEmail?.trim() || r?.users[0]?.email || null;
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/**
 * E-mail reminders N days before a subscription (or free trial) ends, and a notice when it expires.
 * Each reminder is sent once (ReminderLog). If e-mail is not set up nothing is logged, so it is retried later.
 */
export async function runReminders(baseUrl: string) {
  const settings = await getPlatformSettings();
  const days = parseReminderDays(settings.reminderDays);
  const out = { sent: 0, failed: 0, notConfigured: false };

  const list = await prisma.restaurant.findMany({ where: { active: true, pausedAt: null, subscriptionEndDate: { not: null } }, select: { id: true, name: true, isTrial: true, active: true, isAccessDisabled: true, subscriptionEndDate: true, planExpiresAt: true } });
  for (const r of list) {
    const st = subscriptionState({ ...r, active: true });
    const end = r.subscriptionEndDate!;
    const to = await billingRecipient(r.id);
    if (!to) continue;
    const renewUrl = `${baseUrl}/subscription`;

    let key: string | null = null;
    let mail: { subject: string; html: string } | null = null;
    let alsoLog: string[] = [];

    if (st.state === "ACTIVE" && st.daysLeft !== null && st.daysLeft > 0) {
      const eligible = days.filter((d) => st.daysLeft! <= d);
      if (eligible.length) {
        const target = Math.min(...eligible);
        key = `${target}d:${dayKey(end)}`;
        alsoLog = eligible.map((d) => `${d}d:${dayKey(end)}`);
        mail = reminderEmail({ restaurant: r.name, daysLeft: st.daysLeft, endDate: end, trial: r.isTrial, renewUrl });
      }
    } else if (st.state === "GRACE_PERIOD") {
      // one e-mail per grace day: they keep hearing from us until they pay
      key = `grace:${dayKey(end)}:${st.graceDaysLeft}`;
      mail = graceEmail({ restaurant: r.name, renewUrl, daysLeft: st.graceDaysLeft ?? 0 });
    } else if (st.state === "EXPIRED") {
      key = `expired:${dayKey(end)}`;
      mail = expiredEmail({ restaurant: r.name, renewUrl });
    }
    if (!key || !mail) continue;
    if (await prisma.reminderLog.findUnique({ where: { restaurantId_dedupeKey: { restaurantId: r.id, dedupeKey: key } } })) continue;

    const res = await sendMail({ to, ...mail });
    if (res.ok) {
      out.sent++;
      for (const k of alsoLog.length ? alsoLog : [key]) await prisma.reminderLog.upsert({ where: { restaurantId_dedupeKey: { restaurantId: r.id, dedupeKey: k } }, update: {}, create: { restaurantId: r.id, dedupeKey: k } });
    } else if (res.error?.includes("not set up")) {
      out.notConfigured = true;
    } else {
      out.failed++;
    }
  }
  return out;
}
