import { prisma } from "@/lib/db";

/** The single row of platform settings (trial length, e-mail setup, support contact...). Created on first use. */
export async function getPlatformSettings() {
  return prisma.platformSettings.upsert({ where: { id: "platform" }, update: {}, create: { id: "platform" } });
}

/** What restaurant owners are allowed to see about the platform operator (never the SMTP password). */
export async function publicSupportInfo() {
  const s = await getPlatformSettings();
  return {
    name: s.supportName,
    email: s.supportEmail,
    phone: s.supportPhone,
    hours: s.supportHours,
    message: s.supportMessage,
    replyHours: s.supportReplyHours,
  };
}

/** "7,1" -> [7, 1] (days before the end of a subscription at which a reminder e-mail is sent) */
export const parseReminderDays = (s: string | null | undefined) =>
  [...new Set((s ?? "").split(",").map((x) => Math.round(Number(x.trim()))).filter((n) => Number.isFinite(n) && n >= 1 && n <= 60))].sort((a, b) => b - a);
