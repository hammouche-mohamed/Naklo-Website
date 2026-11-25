import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/rateLimit";
import { clampInt, clean } from "@/lib/logFilters";
import { platformAccess } from "@/lib/platformAccess";
import { activeSince, revokeSessions } from "@/lib/sessions";
import { refreshBlocked, securityRecipients, urgentEmail, parseCidr, rangeHas } from "@/lib/security";
import { getPlatformSettings } from "@/lib/platform";
import { audit } from "@/lib/audit";

const RANK = { critical: 3, high: 2, medium: 1, low: 0 } as const;

/**
 * Platform security.  GET: alerts (?status=open|ack|all), blocked addresses, signed-in devices (?q= &role=), e-mail settings.  GET ?summary=1: counts only.
 * POST { action }: ack | ackAll | block | unblock | revoke | revokeUser | setEmail | test
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const viewer = await platformAccess(request, sp.get("only") === "blocked" ? "blocking" : "security");
  if (!viewer) return NextResponse.json({ error: "Unauthorized", code: "SEC-001" }, { status: 401 });
  if (sp.get("only") === "blocked") return NextResponse.json({ blocked: await prisma.blockedIp.findMany({ where: { until: { gt: new Date() } }, orderBy: { createdAt: "desc" }, take: 500 }), yourIp: clientIp(request.headers) });
  const open = await prisma.securityAlert.findMany({ where: { status: "open" }, select: { severity: true } });
  const counts = { open: open.length, critical: open.filter((a) => a.severity === "critical").length, high: open.filter((a) => a.severity === "high").length };
  if (sp.get("summary")) return NextResponse.json({ counts });

  const status = clean(sp.get("status"), 6);
  const q = clean(sp.get("q"));
  const role = clean(sp.get("role"), 20);
  const [alertsRaw, blocked, sessionsRaw, settings, recipients] = await Promise.all([
    prisma.securityAlert.findMany({ where: status === "all" ? {} : { status: status === "ack" ? "ack" : "open" }, orderBy: { updatedAt: "desc" }, take: 150 }),
    prisma.blockedIp.findMany({ where: { until: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
    prisma.authSession.findMany({
      where: { revokedAt: null, ...(role ? { role } : {}), ...(q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }, { staffName: { contains: q } }, { restaurantName: { contains: q } }, { ip: { contains: q } }, { device: { contains: q } }] } : {}) },
      orderBy: { lastSeenAt: "desc" },
      take: 300,
    }),
    getPlatformSettings() as Promise<{ securityEmail?: string | null; supportEmail?: string | null }>,
    securityRecipients(),
  ]);
  const alerts = alertsRaw.sort((a, b) => RANK[b.severity as keyof typeof RANK] - RANK[a.severity as keyof typeof RANK] || b.updatedAt.getTime() - a.updatedAt.getTime());
  const sessions = sessionsRaw.filter((s) => s.lastSeenAt >= activeSince(s.role));
  return NextResponse.json({ counts, alerts, blocked: viewer.perms.has("blocking") ? blocked : [], sessions, emailTo: recipients, securityEmail: settings.securityEmail ?? "" });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  // acknowledging needs "security", blocking needs "blocking"; ending sessions, the alert e-mail and the test are the super admin only
  const need = body.action === "ack" || body.action === "ackAll" ? "security" : body.action === "block" || body.action === "unblock" ? "blocking" : "super";
  const session = await platformAccess(request, need);
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "SEC-002" }, { status: 401 });
  const actor = { name: session.name ?? "Super admin", role: "PLATFORM" as const };

  try {
    switch (body.action) {
      case "ack": {
        await prisma.securityAlert.updateMany({ where: { id: String(body.id ?? "") }, data: { status: "ack" } });
        return NextResponse.json({ success: true });
      }
      case "ackAll": {
        const r = await prisma.securityAlert.updateMany({ where: { status: "open" }, data: { status: "ack" } });
        return NextResponse.json({ success: true, count: r.count });
      }
      case "block": {
        const ip = clean(body.ip, 64).toLowerCase();
        const valid = ip.includes("/") ? !!parseCidr(ip) : /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) ? ip.split(".").every((x) => Number(x) <= 255) : /^[0-9a-f:]{3,45}$/.test(ip) && ip.includes(":");
        if (!ip || ip === "local" || !valid) return NextResponse.json({ error: "Enter a valid IP address (41.200.1.5) or range (41.200.0.0/16).", code: "SEC-003" }, { status: 400 });
        const mine = clientIp(request.headers);
        if (ip === mine || rangeHas(ip, mine)) return NextResponse.json({ error: "That is YOUR current address: blocking it would lock you out.", code: "SEC-004" }, { status: 409 });
        const permanent = body.permanent === true;
        const hours = clampInt(String(body.hours ?? 24), 24, 1, 24 * 365);
        const until = permanent ? new Date("2099-12-31T00:00:00Z") : new Date(Date.now() + hours * 3_600_000);
        await prisma.blockedIp.upsert({ where: { ip }, create: { ip, until, reason: clean(body.reason, 200) || null }, update: { until, reason: clean(body.reason, 200) || null } });
        refreshBlocked();
        await audit(null, actor, "security.block_ip", `${ip} ${permanent ? "permanently" : `for ${hours} h`}`, ip);
        return NextResponse.json({ success: true });
      }
      case "unblock": {
        await prisma.blockedIp.deleteMany({ where: { ip: clean(body.ip, 64) } });
        refreshBlocked();
        await audit(null, actor, "security.unblock_ip", clean(body.ip, 64), clean(body.ip, 64));
        return NextResponse.json({ success: true });
      }
      case "revoke": {
        const n = await revokeSessions({ id: String(body.id ?? "") }, "platform");
        await audit(null, actor, "security.session_revoke", `1 session`, String(body.id ?? ""));
        return NextResponse.json({ success: true, count: n });
      }
      case "revokeUser": {
        const n = await revokeSessions({ userId: String(body.userId ?? "") }, "platform");
        await audit(null, actor, "security.sessions_revoke_user", `${n} session(s)`, String(body.userId ?? ""));
        return NextResponse.json({ success: true, count: n });
      }
      case "setEmail": {
        const email = clean(body.email, 190);
        if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Enter a valid e-mail address.", code: "SEC-005" }, { status: 400 });
        await prisma.platformSettings.upsert({ where: { id: "platform" }, create: { id: "platform", securityEmail: email || null }, update: { securityEmail: email || null } });
        return NextResponse.json({ success: true });
      }
      case "test": {
        const ok = await urgentEmail({ rule: "SUPER_TARGET", severity: "critical", ip: "203.0.113.7", device: "Script · Linux", email: "admin@example.com", restaurantName: null, count: 9, detail: "Example only: this is how an urgent alert looks.", createdAt: new Date() }, true);
        return NextResponse.json(ok ? { success: true } : { error: "The test e-mail could not be sent. Check the e-mail settings (Réglages) and the address.", code: "SEC-006" }, { status: ok ? 200 : 502 });
      }
      default:
        return NextResponse.json({ error: "Invalid action", code: "SEC-007" }, { status: 400 });
    }
  } catch (error) {
    console.error("[SECURITY_API]", error);
    return NextResponse.json({ error: "Server error", code: "SEC-008" }, { status: 500 });
  }
}
