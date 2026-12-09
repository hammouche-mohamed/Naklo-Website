import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { getPlatformSettings } from "@/lib/platform";
import { sendMail } from "@/lib/mailer";
import { testEmail } from "@/lib/emails";
import { runReminders } from "@/lib/reminders";
import { runSummaries } from "@/lib/summaries";
import { publicAppOrigin, publicRequestOrigin } from "@/lib/hosts";

async function isSuper(request: NextRequest) {
  return (await getSessionFromRequest(request))?.role === "SUPER_ADMIN";
}
const str = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) || null : null);

/** Platform settings. The SMTP password is write-only: it is never sent back. */
export async function GET(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "PLT-009" }, { status: 401 });
  const { smtpPass, ...s } = await getPlatformSettings();
  return NextResponse.json({ settings: { ...s, smtpPassSet: !!smtpPass } });
}

export async function PATCH(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "PLT-010" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const d: Record<string, unknown> = {};
  if (b.defaultTrialDays !== undefined) d.defaultTrialDays = Math.max(0, Math.min(365, Math.round(Number(b.defaultTrialDays) || 0)));
  if (b.summaryMinOrders !== undefined) d.summaryMinOrders = Math.max(1, Math.min(1000, Math.round(Number(b.summaryMinOrders) || 10)));
  if (b.kitPriceDzd !== undefined) d.kitPriceDzd = Math.max(0, Math.min(10_000_000, Math.round(Number(b.kitPriceDzd) || 0)));
  if (b.healthDays !== undefined) d.healthDays = Math.max(1, Math.min(90, Math.round(Number(b.healthDays) || 7)));
  if (b.reminderDays !== undefined) d.reminderDays = String(b.reminderDays).replace(/[^\d,]/g, "").slice(0, 30) || "7,1";
  for (const k of ["smtpHost", "smtpUser", "fromName", "fromEmail", "supportName", "supportEmail", "supportPhone", "supportHours"] as const) if (b[k] !== undefined) d[k] = str(b[k], 120);
  if (b.supportMessage !== undefined) d.supportMessage = str(b.supportMessage, 1000);
  if (b.supportWelcome !== undefined) d.supportWelcome = str(b.supportWelcome, 1000);
  if (b.supportReplyHours !== undefined) d.supportReplyHours = Math.max(1, Math.min(168, Math.round(Number(b.supportReplyHours) || 24)));
  if (b.smtpPort !== undefined) d.smtpPort = b.smtpPort === "" || b.smtpPort === null ? null : Math.max(1, Math.min(65535, Math.round(Number(b.smtpPort) || 587)));
  if (b.smtpSecure !== undefined) d.smtpSecure = !!b.smtpSecure;
  if (typeof b.smtpPass === "string" && b.smtpPass.length > 0) d.smtpPass = b.smtpPass.slice(0, 200); // empty = keep the current one
  await getPlatformSettings();
  await prisma.platformSettings.update({ where: { id: "platform" }, data: d });
  return NextResponse.json({ success: true });
}

/** { action: "test", to } sends a test e-mail; { action: "reminders" } runs the reminder check now. */
export async function POST(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "PLT-011" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  if (b.action === "test") {
    const to = str(b.to, 200);
    if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return NextResponse.json({ error: "Enter a valid e-mail address", code: "PLT-012" }, { status: 400 });
    const res = await sendMail({ to, ...testEmail() });
    return res.ok ? NextResponse.json({ success: true }) : NextResponse.json({ error: res.error || "Send failed", code: "PLT-014" }, { status: 502 });
  }
  if (b.action === "reminders") {
    const base = publicAppOrigin() ?? publicRequestOrigin(request.headers.get("host"));
    const reminders = await runReminders(base);
    const summaries = await runSummaries(base);
    return NextResponse.json({ success: true, ...reminders, summariesSent: summaries.sent + summaries.nudges, notConfigured: reminders.notConfigured || summaries.notConfigured });
  }
  return NextResponse.json({ error: "Invalid action", code: "PLT-013" }, { status: 400 });
}
