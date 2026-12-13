import { createHash } from "crypto";
import { prisma } from "@/lib/db";

/**
 * Built-in error monitoring. Every error from the server or from a guest's / staff member's browser lands here,
 * grouped: the same problem is ONE row with a counter, so 5,000 identical crashes do not become 5,000 rows.
 * It never throws (monitoring must not become a new source of errors) and never stores request bodies,
 * passwords, cookies or query strings.
 */
const MAX_MESSAGE = 1000;
const MAX_STACK = 4000;

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");

/** Remove what must not be stored: e-mail addresses, long tokens and anything that looks like a secret. */
export function scrub(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/\b(?:eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}|[A-Za-z0-9_-]{32,})\b/g, "[token]")
    .replace(/((?:password|passwd|secret|token|code)["'\s:=]+)[^\s"',;]+/gi, "$1[hidden]");
}

/** Same problem = same fingerprint: digits and ids in the message are ignored, the first stack frame is kept. */
function fingerprint(source: string, where: string, message: string, stack: string) {
  const norm = message.replace(/c[a-z0-9]{24}/g, "ID").replace(/\d+/g, "N").slice(0, 200);
  const frame = (stack.split("\n").find((l) => /\bat\b/.test(l)) ?? "").replace(/:\d+:\d+/g, "").trim().slice(0, 160);
  return createHash("sha1").update([source, where, norm, frame].join("|")).digest("hex");
}

export async function logError(input: { source: "server" | "client"; message: unknown; stack?: unknown; route?: unknown; restaurantId?: string | null; userAgent?: unknown }) {
  try {
    const message = scrub(clip(typeof input.message === "string" ? input.message : (input.message as Error)?.message ?? String(input.message), MAX_MESSAGE)) || "Unknown error";
    const stack = scrub(clip(input.stack ?? (input.message as Error)?.stack ?? "", MAX_STACK));
    const route = clip(input.route, 200).split("?")[0] || null;
    const fp = fingerprint(input.source, route ?? "", message, stack);
    const now = new Date();
    const row = await prisma.errorLog.upsert({
      where: { fingerprint: fp },
      update: { count: { increment: 1 }, lastSeen: now, resolved: false },
      create: { fingerprint: fp, source: input.source, message, stack: stack || null, route, restaurantId: input.restaurantId ?? null, userAgent: clip(input.userAgent, 200) || null },
    });
    // tell the platform admin: a new problem, or one that keeps happening (10th, 100th time), at most once an hour per problem
    const worth = row.count === 1 || row.count === 10 || row.count === 100 || row.count % 1000 === 0;
    if (worth && (!row.notifiedAt || now.getTime() - row.notifiedAt.getTime() > 3_600_000)) {
      await prisma.errorLog.update({ where: { id: row.id }, data: { notifiedAt: now } });
      void notifyAdmin(row.message, row.route, row.count, row.source);
    }
  } catch {
    /* monitoring must never break the app */
  }
}

const mailsThisHour: number[] = [];
async function notifyAdmin(message: string, route: string | null, count: number, source: string) {
  try {
    const now = Date.now();
    while (mailsThisHour.length && now - mailsThisHour[0] > 3_600_000) mailsThisHour.shift();
    if (mailsThisHour.length >= 10) return; // never flood your inbox
    const { getPlatformSettings } = await import("@/lib/platform");
    const { sendMail } = await import("@/lib/mailer");
    const s = await getPlatformSettings();
    const to = s.supportEmail;
    if (!to) return;
    mailsThisHour.push(now);
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    await sendMail({
      to,
      subject: `Naklo  -  ${count === 1 ? "nouvelle erreur" : `erreur répétée (${count}×)`} : ${message.slice(0, 80)}`,
      html: `<p><b>${esc(message)}</b></p><p>Source : ${source}${route ? ` · ${esc(route)}` : ""} · ${count} fois</p><p>Voir le détail dans le panneau plateforme, onglet « Erreurs ».</p>`,
    });
  } catch {
    /* ignore */
  }
}

/** Housekeeping: resolved errors older than 30 days, anything older than 90 days. */
export async function pruneErrors() {
  const day = 86_400_000;
  const now = Date.now();
  return prisma.errorLog.deleteMany({ where: { OR: [{ resolved: true, lastSeen: { lt: new Date(now - 30 * day) } }, { lastSeen: { lt: new Date(now - 90 * day) } }] } });
}
