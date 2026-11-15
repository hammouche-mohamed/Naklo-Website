import { prisma } from "@/lib/db";
import { clientIp } from "@/lib/rateLimit";
import { detect } from "@/lib/security";

/**
 * Who signed in (or tried to), who visited the platform pages, and how much traffic each restaurant gets.
 * Writes are buffered and saved in batches every few seconds, so a busy moment never slows a request down.
 * It never throws: a journal problem must not block a login or an order.
 */
export type AccessKind = "login" | "login_failed" | "role" | "role_failed" | "logout" | "signup" | "reset" | "locked" | "platform_access";

export interface AccessEntry {
  kind: AccessKind;
  restaurantId?: string | null;
  restaurantName?: string | null;
  email?: string | null;
  role?: string | null;
  actorName?: string | null;
  path?: string | null;
  detail?: string | null;
  /** pass the request headers: the address and the device are read from them */
  headers?: Headers | null;
}

type Row = { kind: string; restaurantId: string | null; restaurantName: string | null; email: string | null; role: string | null; actorName: string | null; path: string | null; ip: string | null; device: string | null; detail: string | null; createdAt: Date };
const g = globalThis as unknown as { __nakloLogBuf?: Row[]; __nakloLogTimer?: ReturnType<typeof setTimeout> | null; __nakloTraffic?: Map<string, { menuViews: number; orders: number; signIns: number }>; __nakloTrafficTimer?: ReturnType<typeof setTimeout> | null };
const buf = (g.__nakloLogBuf ??= []);
const traffic = (g.__nakloTraffic ??= new Map());

/** "Chrome · Windows", "Safari · iPhone"... enough to recognise a device, not a fingerprint. */
export function deviceOf(ua: string | null | undefined): string | null {
  if (!ua) return null;
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : /curl|node|python|k6|bot/i.test(ua) ? "Script" : "";
  return [br, os].filter(Boolean).join(" · ") || ua.slice(0, 40);
}

async function flush() {
  g.__nakloLogTimer = null;
  const rows = buf.splice(0, buf.length);
  if (!rows.length) return;
  try {
    const ids = [...new Set(rows.filter((r) => r.restaurantId && !r.restaurantName).map((r) => r.restaurantId as string))];
    if (ids.length) {
      const names = new Map((await prisma.restaurant.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((r) => [r.id, r.name]));
      for (const r of rows) if (r.restaurantId && !r.restaurantName) r.restaurantName = names.get(r.restaurantId) ?? null;
    }
    await prisma.accessLog.createMany({ data: rows });
  } catch (e) {
    console.error("[ACCESS_LOG]", e instanceof Error ? e.message : e);
  }
}

export function logAccess(e: AccessEntry) {
  try {
    if (["login", "login_failed", "role_failed", "locked"].includes(e.kind)) {
      detect({ kind: e.kind, email: e.email, ip: e.headers ? clientIp(e.headers) : null, device: e.headers ? deviceOf(e.headers.get("user-agent")) : null, restaurantId: e.restaurantId, restaurantName: e.restaurantName, path: e.path });
    }
    buf.push({
      kind: e.kind,
      restaurantId: e.restaurantId ?? null,
      restaurantName: e.restaurantName?.slice(0, 120) ?? null,
      email: e.email?.toLowerCase().slice(0, 190) ?? null,
      role: e.role ?? null,
      actorName: e.actorName?.slice(0, 80) ?? null,
      path: e.path?.slice(0, 190) ?? null,
      ip: e.headers ? clientIp(e.headers).slice(0, 64) : null,
      device: e.headers ? deviceOf(e.headers.get("user-agent")) : null,
      detail: e.detail?.slice(0, 1000) ?? null,
      createdAt: new Date(),
    });
    if (buf.length >= 25) void flush();
    else if (!g.__nakloLogTimer) g.__nakloLogTimer = setTimeout(flush, 3000);
  } catch {}
}

/* ── traffic counters per restaurant and day ── */
async function flushTraffic() {
  g.__nakloTrafficTimer = null;
  const batch = [...traffic.entries()];
  traffic.clear();
  for (const [key, c] of batch) {
    const [restaurantId, day] = key.split("|");
    try {
      await prisma.trafficDay.upsert({
        where: { restaurantId_day: { restaurantId, day } },
        create: { restaurantId, day, ...c },
        update: { menuViews: { increment: c.menuViews }, orders: { increment: c.orders }, signIns: { increment: c.signIns } },
      });
    } catch (e) {
      console.error("[TRAFFIC]", e instanceof Error ? e.message : e);
    }
  }
}

export function countTraffic(restaurantId: string | null | undefined, field: "menuViews" | "orders" | "signIns") {
  if (!restaurantId) return;
  const key = `${restaurantId}|${new Date().toISOString().slice(0, 10)}`;
  const c = traffic.get(key) ?? { menuViews: 0, orders: 0, signIns: 0 };
  c[field]++;
  traffic.set(key, c);
  if (!g.__nakloTrafficTimer) g.__nakloTrafficTimer = setTimeout(flushTraffic, 30_000);
}

/** Daily clean-up: access lines older than 90 days, traffic counters older than 400 days. */
export async function pruneAccessLogs() {
  await prisma.accessLog.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 90 * 86_400_000) } } });
  await prisma.trafficDay.deleteMany({ where: { day: { lt: new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10) } } });
}
