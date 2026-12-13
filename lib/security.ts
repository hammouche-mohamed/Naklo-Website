import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/rateLimit";
import { publicAppOrigin } from "@/lib/hosts";

/**
 * Attack detector. Every sign-in event (see logAccess) is looked at as it happens, in memory, against these rules:
 *   BRUTE_FORCE   one address, many wrong passwords        10 in 10 min = medium, 30 = high
 *   STUFFING      one address, many different accounts     5 accounts in 10 min = high, 15 = critical
 *   DISTRIBUTED   one account, attacked from many addresses 4 addresses in 30 min = high, 10 = critical (+1 for the super admin)
 *   SUPER_TARGET  the super admin account being guessed    3 wrong in 10 min = high, 8 = critical
 *   TAKEOVER      a sign-in succeeds right after 5+ failures from the same address in 30 min: high, critical for the super admin
 *   SUPER_NEW_IP  the super admin signs in from an address never seen before: medium (listed, no e-mail)
 *   ROLE_GUESS    someone guessing a restaurant's staff codes / admin password   5 tries in 10 min = medium, 12 = high
 *   BOT           an automated tool (curl, script...) failing to sign in         3 in 10 min = medium
 * One alert per ongoing incident (saved in SecurityAlert). high and critical send an URGENT e-mail, once per level, at most 12 an hour.
 * Counters live in memory per server instance: an attack spread over several instances is seen at each one's own pace.
 */
export type Severity = "low" | "medium" | "high" | "critical";
const RANK: Record<string, number> = { low: 0, medium: 1, high: 2, critical: 3 };

export const RULES: Record<string, { title: string; advice: string }> = {
  BRUTE_FORCE: { title: "Many wrong passwords from one address", advice: "Block this address (24 h). Nothing was breached: the account waits longer after each wrong try." },
  STUFFING: { title: "One address is trying many different accounts", advice: "This is a credential-stuffing tool. Block this address now." },
  DISTRIBUTED: { title: "One account is being attacked from several addresses", advice: "Several machines target the same account. Check that the account owner uses a strong password; reset it if in doubt." },
  SUPER_TARGET: { title: "Your SUPER ADMIN account is being attacked", advice: "Block the addresses below and make sure the super admin password is long and unique. If you did not sign in, change it now." },
  TAKEOVER: { title: "A sign-in succeeded right after many failed ones: possible break-in", advice: "If it was not the owner: sign that session out now (Sécurité > Sessions), then reset the account password." },
  SUPER_NEW_IP: { title: "Super admin signed in from a new address", advice: "If it was you (new network or device) acknowledge it. If not, sign the session out and change the password." },
  ROLE_GUESS: { title: "Someone is guessing a restaurant's staff codes or admin password", advice: "Check with the restaurant. Change the codes if the guesses continue." },
  BOT: { title: "An automated tool is trying to sign in", advice: "Block this address if it keeps going." },
};

type Fail = { t: number; email: string | null; device: string | null };
const g = globalThis as unknown as {
  __secIp?: Map<string, Fail[]>;
  __secEmail?: Map<string, { t: number; ip: string }[]>;
  __secRole?: Map<string, number[]>;
  __secWrite?: Map<string, number>;
  __secMails?: number[];
  __secSuper?: { at: number; set: Set<string> };
  __secBlocked?: { at: number; set: Set<string>; cidrs: { base: number; mask: number }[] };
};
const byIp = (g.__secIp ??= new Map<string, Fail[]>());
const byEmail = (g.__secEmail ??= new Map<string, { t: number; ip: string }[]>());
const byRole = (g.__secRole ??= new Map<string, number[]>());
const lastWrite = (g.__secWrite ??= new Map<string, number>());
const mails = (g.__secMails ??= []);

const MIN = 60_000;
const fresh = <T extends { t: number }>(list: T[], ms: number, now: number) => list.filter((x) => now - x.t < ms);

async function superEmails(): Promise<Set<string>> {
  const c = (g.__secSuper ??= { at: 0, set: new Set() });
  if (Date.now() - c.at > 5 * MIN) {
    c.at = Date.now();
    try {
      c.set = new Set((await prisma.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { email: true } })).map((u) => u.email.toLowerCase()));
    } catch {}
  }
  return c.set;
}

export interface AuthEvent {
  kind: string;
  email?: string | null;
  ip?: string | null;
  device?: string | null;
  restaurantId?: string | null;
  restaurantName?: string | null;
  path?: string | null;
}

/** Look at one sign-in event. Never throws, never blocks the request. */
export function detect(e: AuthEvent) {
  void run(e).catch((err) => console.error("[SECURITY]", err instanceof Error ? err.message : err));
}

async function run(e: AuthEvent) {
  const now = Date.now();
  const ip = e.ip || "";
  const email = e.email?.toLowerCase() || null;
  const supers = await superEmails();
  const isSuper = !!email && supers.has(email);

  const roleAttempt = e.kind === "role_failed" || (e.kind === "locked" && e.path === "select-role");
  if (!roleAttempt && (e.kind === "login_failed" || e.kind === "locked")) {
    if (ip) {
      const list = fresh(byIp.get(ip) ?? [], 30 * MIN, now);
      list.push({ t: now, email, device: e.device ?? null });
      byIp.set(ip, list);
      const recent = list.filter((x) => now - x.t < 10 * MIN);
      const distinct = new Set(recent.map((x) => x.email).filter(Boolean)).size;
      const base = { ip, device: e.device ?? null };
      if (recent.length >= 10) await raise({ ...base, rule: "BRUTE_FORCE", severity: recent.length >= 30 ? "high" : "medium", subject: ip, count: recent.length, detail: `${recent.length} wrong tries in 10 minutes from this address (${distinct} account(s))` });
      if (distinct >= 5) await raise({ ...base, rule: "STUFFING", severity: distinct >= 15 ? "critical" : "high", subject: ip, count: distinct, detail: `${distinct} different accounts tried in 10 minutes from this address` });
      if (/script|curl|python|node|k6|bot/i.test(e.device ?? "") && recent.length >= 3) await raise({ ...base, rule: "BOT", severity: "medium", subject: ip, count: recent.length, detail: `Automated client (${e.device}) failed ${recent.length} times` });
    }
    if (email) {
      const list = fresh(byEmail.get(email) ?? [], 30 * MIN, now);
      list.push({ t: now, ip });
      byEmail.set(email, list);
      const ips = new Set(list.map((x) => x.ip).filter(Boolean)).size;
      const who = await accountOf(email);
      if (ips >= 4) await raise({ rule: "DISTRIBUTED", severity: ips >= 10 || isSuper ? "critical" : "high", subject: email, email, count: ips, ...who, detail: `${ips} different addresses tried this account in 30 minutes` });
      const recent = list.filter((x) => now - x.t < 10 * MIN).length;
      if (isSuper && recent >= 3) await raise({ rule: "SUPER_TARGET", severity: recent >= 8 ? "critical" : "high", subject: email, email, ip: ip || null, device: e.device ?? null, count: recent, ...who, detail: `${recent} wrong tries on the super admin account in 10 minutes` });
    }
    trim();
    return;
  }

  if (roleAttempt && e.restaurantId) {
    const list = (byRole.get(e.restaurantId) ?? []).filter((t) => now - t < 10 * MIN);
    list.push(now);
    byRole.set(e.restaurantId, list);
    if (list.length >= 5) await raise({ rule: "ROLE_GUESS", severity: list.length >= 12 ? "high" : "medium", subject: e.restaurantId, restaurantId: e.restaurantId, restaurantName: e.restaurantName ?? null, ip: ip || null, device: e.device ?? null, count: list.length, detail: `${list.length} wrong codes / admin passwords in 10 minutes` });
    return;
  }

  if (e.kind === "login" && email) {
    const failures = ip ? fresh(byIp.get(ip) ?? [], 30 * MIN, now).length : 0;
    if (failures >= 5) {
      const who = await accountOf(email);
      await raise({ rule: "TAKEOVER", severity: isSuper ? "critical" : "high", subject: `${ip}|${email}`, email, ip, device: e.device ?? null, count: failures, ...who, detail: `Signed in as ${email} after ${failures} failed tries from the same address in the last 30 minutes` });
    }
    if (isSuper && ip) {
      const before = await prisma.accessLog.count({ where: { kind: "login", email, ip, createdAt: { lt: new Date(now - 5000) } } }).catch(() => 1);
      if (before === 0) await raise({ rule: "SUPER_NEW_IP", severity: "medium", subject: `${email}|${ip}`, email, ip, device: e.device ?? null, count: 1, detail: `Super admin signed in from ${ip} (${e.device ?? "unknown device"}), an address never seen before` });
    }
  }
}

async function accountOf(email: string) {
  try {
    const u = await prisma.user.findUnique({ where: { email }, select: { restaurantId: true, restaurant: { select: { name: true } } } });
    return { restaurantId: u?.restaurantId ?? null, restaurantName: u?.restaurant?.name ?? null };
  } catch {
    return { restaurantId: null, restaurantName: null };
  }
}

function trim() {
  if (byIp.size > 5000) byIp.clear();
  if (byEmail.size > 5000) byEmail.clear();
  if (byRole.size > 2000) byRole.clear();
}

interface Raise {
  rule: string;
  severity: Severity;
  subject: string;
  count: number;
  detail: string;
  ip?: string | null;
  device?: string | null;
  email?: string | null;
  restaurantId?: string | null;
  restaurantName?: string | null;
}

const chain = new Map<string, Promise<void>>();
/** Writes for the same alert run one after the other (a burst of attempts must not create it twice). */
async function raise(a: Raise) {
  const key = `${a.rule}|${a.subject}|${Math.floor(Date.now() / (6 * 3_600_000))}`; // one alert per incident, a fresh one after 6 hours
  const next = (chain.get(key) ?? Promise.resolve()).then(() => write(a, key)).catch((e) => console.error("[SECURITY]", e instanceof Error ? e.message : e));
  chain.set(key, next);
  await next;
  if (chain.get(key) === next) chain.delete(key);
}

async function write(a: Raise, key: string) {
  const now = Date.now();
  const prev = lastWrite.get(key) ?? 0;
  const existing = await prisma.securityAlert.findUnique({ where: { dedupeKey: key } });
  // under a flood, rewrite the same alert at most every 5 seconds, unless it just became more serious
  if (existing && now - prev < 5000 && RANK[a.severity] <= RANK[existing.severity]) return;
  lastWrite.set(key, now);
  if (lastWrite.size > 5000) lastWrite.clear();

  const severity = existing && RANK[existing.severity] > RANK[a.severity] ? (existing.severity as Severity) : a.severity;
  const data = { rule: a.rule, severity, ip: a.ip ?? null, device: a.device ?? null, email: a.email ?? null, restaurantId: a.restaurantId ?? null, restaurantName: a.restaurantName ?? null, count: Math.max(a.count, existing?.count ?? 0), detail: a.detail.slice(0, 1000) };
  const saved = existing
    ? await prisma.securityAlert.update({ where: { id: existing.id }, data: { ...data, ...(RANK[severity] > RANK[existing.severity] ? { status: "open" } : {}) } })
    : await prisma.securityAlert.create({ data: { dedupeKey: key, ...data } }).catch(async () => {
        // another server instance created it a moment ago: update that one instead
        const row = await prisma.securityAlert.findUnique({ where: { dedupeKey: key } });
        if (!row) throw new Error("alert not saved");
        return prisma.securityAlert.update({ where: { id: row.id }, data });
      });

  // high and critical: an URGENT e-mail, once per level (a worse level sends another)
  if (RANK[severity] >= RANK.high && (!saved.emailedSeverity || RANK[severity] > RANK[saved.emailedSeverity])) {
    const sent = await urgentEmail(saved);
    if (sent) await prisma.securityAlert.update({ where: { id: saved.id }, data: { emailedSeverity: severity, emailedAt: new Date() } });
  }
}

export async function securityRecipients(): Promise<string[]> {
  try {
    const { getPlatformSettings } = await import("@/lib/platform");
    const s = (await getPlatformSettings()) as { securityEmail?: string | null; supportEmail?: string | null };
    const one = s.securityEmail?.trim() || s.supportEmail?.trim();
    if (one) return [one];
    return (await prisma.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { email: true } })).map((u) => u.email);
  } catch {
    return [];
  }
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The URGENT e-mail. Returns true when it was sent. */
export async function urgentEmail(a: { rule: string; severity: string; ip: string | null; device: string | null; email: string | null; restaurantName: string | null; count: number; detail: string | null; createdAt: Date }, test = false): Promise<boolean> {
  const now = Date.now();
  while (mails.length && now - mails[0] > 3_600_000) mails.shift();
  if (!test && mails.length >= 12) return false; // never flood the inbox
  const to = await securityRecipients();
  if (!to.length) return false;
  const { sendMail } = await import("@/lib/mailer");
  const rule = RULES[a.rule] ?? { title: a.rule, advice: "" };
  const base = publicAppOrigin() ?? "";
  const sev = a.severity.toUpperCase();
  const row = (k: string, v: string | null) => (v ? `<tr><td style="padding:4px 14px 4px 0;color:#6b6258">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : "");
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1b1612">
<div style="background:${a.severity === "critical" ? "#b91c1c" : "#c2410c"};color:#fff;padding:14px 18px;border-radius:10px 10px 0 0;font-size:18px"><b>URGENT  -  Naklo security (${sev})</b></div>
<div style="border:1px solid #e5ded2;border-top:0;padding:18px;border-radius:0 0 10px 10px">
<p style="font-size:17px;margin:0 0 12px"><b>${esc(rule.title)}</b></p>
${a.detail ? `<p style="margin:0 0 12px">${esc(a.detail)}</p>` : ""}
<table style="font-size:14px;border-collapse:collapse">
${row("Address (IP)", a.ip)}${row("Device", a.device)}${row("Account", a.email)}${row("Restaurant", a.restaurantName)}${row("Attempts", String(a.count))}${row("Detected", a.createdAt.toISOString().replace("T", " ").slice(0, 19) + " UTC")}
</table>
<p style="margin:16px 0 8px"><b>What to do:</b> ${esc(rule.advice)}</p>
${base ? `<p><a href="${base}/admin-panel" style="background:#1b1612;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;display:inline-block">Open the platform panel &rarr; Sécurité</a></p>` : ""}
${test ? `<p style="color:#6b6258;font-size:13px">This is a test message: nothing is wrong.</p>` : ""}
</div></div>`;
  let ok = false;
  for (const addr of to) {
    const r = await sendMail({ to: addr, subject: `${test ? "[TEST] " : ""}URGENT  -  Naklo security: ${rule.title}`, html });
    if (r.ok) ok = true;
  }
  if (ok && !test) mails.push(now);
  return ok;
}

/* ── blocked addresses ── */
const v4 = (ip: string): number | null => {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return null;
  const p = m.slice(1).map(Number);
  return p.some((x) => x > 255) ? null : ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
};
/** "41.200.0.0/16" -> { base, mask }; null if it is not an IPv4 range. */
export function parseCidr(x: string): { base: number; mask: number } | null {
  const m = /^([\d.]+)\/(\d{1,2})$/.exec(x);
  if (!m) return null;
  const ip = v4(m[1]);
  const bits = Number(m[2]);
  if (ip === null || bits < 8 || bits > 32) return null;
  const mask = bits === 32 ? 0xffffffff : (~((1 << (32 - bits)) - 1)) >>> 0;
  return { base: (ip & mask) >>> 0, mask };
}
/** Does this address (or range) fall inside the range? Used to refuse blocking the super admin's own address. */
export function rangeHas(range: string, ip: string): boolean {
  const c = parseCidr(range);
  const n = v4(ip);
  return c !== null && n !== null && ((n & c.mask) >>> 0) === c.base;
}

async function blockedState() {
  const c = (g.__secBlocked ??= { at: 0, set: new Set(), cidrs: [] });
  if (Date.now() - c.at > 30_000) {
    c.at = Date.now();
    try {
      const rows = (await prisma.blockedIp.findMany({ where: { until: { gt: new Date() } }, select: { ip: true } })).map((b) => b.ip);
      c.set = new Set(rows.filter((x) => !x.includes("/")));
      c.cidrs = rows.map(parseCidr).filter((x): x is { base: number; mask: number } => !!x);
    } catch {}
  }
  return c;
}

/** Is this address blocked (exact address, or inside a blocked range)? */
export async function isBlockedIp(ip: string): Promise<boolean> {
  if (!ip || ip === "unknown" || ip === "local") return false;
  const c = await blockedState();
  if (c.set.has(ip)) return true;
  const n = v4(ip);
  return n !== null && c.cidrs.some((r) => ((n & r.mask) >>> 0) === r.base);
}
export const refreshBlocked = () => {
  if (g.__secBlocked) g.__secBlocked.at = 0;
};

/** For the sign-in / sign-up / password-reset routes: a ready 403 when the caller's address is blocked, else null. */
export async function blockedResponse(headers: Headers): Promise<NextResponse | null> {
  const ip = clientIp(headers);
  if (!(await isBlockedIp(ip))) return null;
  return NextResponse.json({ error: "Access from this address is blocked. Please contact support.", code: "AUT-026" }, { status: 403 });
}
