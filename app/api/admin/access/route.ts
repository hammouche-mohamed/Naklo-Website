import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { isOwnerSession } from "@/lib/roles";
import { clampInt, clean, dateRange } from "@/lib/logFilters";

const KINDS = ["login", "login_failed", "role", "role_failed", "logout", "locked"];
const OK = ["login", "role", "logout"];
const BAD = ["login_failed", "role_failed", "locked"];

/**
 * Who signs in to MY restaurant: owner, kitchen, each waiter; failed attempts too. Read-only.
 * ?result=ok|failed  ?role=OWNER|WAITER|KITCHEN  ?q=name/e-mail/address/device  ?from=&to=  ?take=&skip=
 */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "ACC-001" }, { status: 401 });
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Forbidden", code: "ACC-002" }, { status: 403 });

  const sp = request.nextUrl.searchParams;
  const result = clean(sp.get("result"), 10);
  const role = clean(sp.get("role"), 20).toUpperCase();
  const q = clean(sp.get("q"));
  const range = dateRange(sp);
  const where = {
    restaurantId: session.restaurantId,
    kind: { in: result === "ok" ? OK : result === "failed" ? BAD : KINDS },
    ...(["OWNER", "WAITER", "CASHIER", "KITCHEN"].includes(role) ? { role } : {}),
    ...(range ? { createdAt: range } : {}),
    ...(q ? { OR: [{ actorName: { contains: q } }, { email: { contains: q } }, { ip: { contains: q } }, { device: { contains: q } }, { detail: { contains: q } }] } : {}),
  };
  const take = clampInt(sp.get("take"), 100, 1, 300), skip = clampInt(sp.get("skip"), 0, 0, 100000);
  const [rows, total, failed24h, lastRoles] = await Promise.all([
    prisma.accessLog.findMany({ where, orderBy: { createdAt: "desc" }, take, skip, select: { id: true, kind: true, role: true, actorName: true, email: true, ip: true, device: true, detail: true, createdAt: true } }),
    prisma.accessLog.count({ where }),
    prisma.accessLog.count({ where: { restaurantId: session.restaurantId, kind: { in: BAD }, createdAt: { gte: new Date(Date.now() - 86_400_000) } } }),
    // the latest successful entry of each person/device: "who signed in lately"
    prisma.accessLog.findMany({ where: { restaurantId: session.restaurantId, kind: "role", createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } }, orderBy: { createdAt: "desc" }, take: 300, select: { role: true, actorName: true, ip: true, device: true, createdAt: true } }),
  ]);
  const seen = new Set<string>();
  const people = lastRoles.filter((r) => {
    const k = `${r.role}|${r.actorName}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 12);
  return NextResponse.json({ rows, total, failed24h, people });
}
