import nodemailer from "nodemailer";
import { getPlatformSettings } from "@/lib/platform";

export interface MailResult {
  ok: boolean;
  error?: string;
}

/**
 * Send an e-mail with the SMTP account the platform admin entered in the panel
 * (Plateforme > E-mails). Never throws: when e-mail is not set up the caller just gets { ok: false }.
 */
export async function sendMail({ to, subject, html, text }: { to: string; subject: string; html: string; text?: string }): Promise<MailResult> {
  try {
    const p = await getPlatformSettings();
    // the panel's settings win; otherwise the server's .env (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE, MAIL_FROM_EMAIL, MAIL_FROM_NAME)
    const env = process.env;
    const s = {
      smtpHost: p.smtpHost || env.SMTP_HOST || null,
      smtpPort: p.smtpHost ? p.smtpPort : env.SMTP_PORT ? Number(env.SMTP_PORT) : p.smtpPort,
      smtpSecure: p.smtpHost ? p.smtpSecure : env.SMTP_SECURE ? env.SMTP_SECURE === "true" : p.smtpSecure,
      smtpUser: p.smtpHost ? p.smtpUser : env.SMTP_USER || p.smtpUser,
      smtpPass: p.smtpHost ? p.smtpPass : env.SMTP_PASS || p.smtpPass,
      fromEmail: p.fromEmail || env.MAIL_FROM_EMAIL || null,
      fromName: p.fromName || env.MAIL_FROM_NAME || "Naklo",
      supportEmail: p.supportEmail,
    };
    if (!s.smtpHost || !s.fromEmail) return { ok: false, error: "E-mail is not set up yet." };
    const transport = nodemailer.createTransport({
      host: s.smtpHost,
      port: s.smtpPort ?? (s.smtpSecure ? 465 : 587),
      secure: s.smtpSecure,
      auth: s.smtpUser ? { user: s.smtpUser, pass: s.smtpPass ?? "" } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transport.sendMail({
      from: `"${(s.fromName || "Naklo").replace(/"/g, "")}" <${s.fromEmail}>`,
      to,
      subject,
      html,
      text: text ?? html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
      replyTo: s.supportEmail || undefined,
    });
    return { ok: true };
  } catch (e) {
    console.error("[MAIL]", e instanceof Error ? e.message : e);
    return { ok: false, error: e instanceof Error ? e.message : "Send failed" };
  }
}
