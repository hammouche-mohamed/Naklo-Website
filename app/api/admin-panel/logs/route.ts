import { NextRequest, NextResponse } from "next/server";
import { platformAccess } from "@/lib/platformAccess";
import { prisma } from "@/lib/db";
import { clampInt, clean, csvCell, dateRange} from "@/lib/logFilters";

const GROUPS: Record<string, string[]> = {
  signins: ["login", "role", "logout", "signup"],
  failed: ["login_failed", "role_failed", "locked"],
  platform: ["platform_access"],
  reset: ["reset"],
};

/**
 * The platform journal.  ?source=access (sign-ins, failed attempts, super-admin visits) | audit (what people did: payments, cancellations, settings...)
 * Filters: kind (group or exact), q (text), restaurant (id), role, ip, from, to, take, skip.  &format=csv downloads what the filter shows.
 */
export async function GET(request: NextRequest) {
  if (!(await platformAccess(request, "logs"))) return NextResponse.json({ error: "Unauthorized", code: "LOG-001" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const source = clean(sp.get("source"), 10) === "audit" ? "audit" : "access";
  const q = clean(sp.get("q"));
  const restaurant = clean(sp.get("restaurant"), 40);
  const range = dateRange(sp);
  const csv = sp.get("format") === "csv";
  const take = csv ? 5000 : clampInt(sp.get("take"), 100, 1, 300), skip = csv ? 0 : clampInt(sp.get("skip"), 0, 0, 1_000_000);

  if (source === "access") {
    const kind = clean(sp.get("kind"), 30), role = clean(sp.get("role"), 20), ip = clean(sp.get("ip"), 64);
    const where = {
      ...(kind ? { kind: GROUPS[kind] ? { in: GROUPS[kind] } : kind } : {}),
      ...(restaurant ? { restaurantId: restaurant } : {}),
      ...(role ? { role } : {}),
      ...(ip ? { ip: { contains: ip } } : {}),
      ...(range ? { createdAt: range } : {}),
      ...(q ? { OR: [{ actorName: { contains: q } }, { email: { contains: q } }, { restaurantName: { contains: q } }, { path: { contains: q } }, { device: { contains: q } }, { detail: { contains: q } }, { ip: { contains: q } }] } : {}),
    };
    const [rows, total, failed24h, lockedNow] = await Promise.all([
      prisma.accessLog.findMany({ where, orderBy: { createdAt: "desc" }, take, skip }),
      prisma.accessLog.count({ where }),
      prisma.accessLog.count({ where: { kind: { in: GROUPS.failed }, createdAt: { gte: new Date(Date.now() - 86_400_000) } } }),
      prisma.accessLog.groupBy({ by: ["ip"], where: { kind: { in: GROUPS.failed }, createdAt: { gte: new Date(Date.now() - 3_600_000) } }, _count: { _all: true }, orderBy: { _count: { ip: "desc" } }, take: 5 }),
    ]);
    if (csv) {
      const head = ["date", "kind", "restaurant", "role", "name", "email", "ip", "device", "path", "detail"];
      const body = rows.map((r) => [r.createdAt, r.kind, r.restaurantName, r.role, r.actorName, r.email, r.ip, r.device, r.path, r.detail].map(csvCell).join(","));
      return new NextResponse([head.join(","), ...body].join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="naklo-access-log.csv"' } });
    }
    // addresses with several failures in the last hour: someone guessing
    const suspicious = lockedNow.filter((g) => g.ip && g._count._all >= 5).map((g) => ({ ip: g.ip, failures: g._count._all }));
    return NextResponse.json({ source, rows, total, failed24h, suspicious });
  }

  const action = clean(sp.get("kind"), 40), role = clean(sp.get("role"), 20);
  const where = {
    ...(action ? { action: { startsWith: action } } : {}),
    ...(restaurant ? { restaurantId: restaurant } : {}),
    ...(role ? { actorRole: role } : {}),
    ...(range ? { createdAt: range } : {}),
    ...(q ? { OR: [{ actorName: { contains: q } }, { action: { contains: q } }, { detail: { contains: q } }, { target: { contains: q } }, { restaurant: { name: { contains: q } } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take, skip, include: { restaurant: { select: { name: true } } } }),
    prisma.auditLog.count({ where }),
  ]);
  if (csv) {
    const head = ["date", "restaurant", "role", "name", "action", "target", "detail"];
    const body = rows.map((r) => [r.createdAt, r.restaurant?.name, r.actorRole, r.actorName, r.action, r.target, r.detail].map(csvCell).join(","));
    return new NextResponse([head.join(","), ...body].join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="naklo-audit-log.csv"' } });
  }
  return NextResponse.json({ source, rows: rows.map((r) => ({ ...r, restaurantName: r.restaurant?.name ?? null, restaurant: undefined })), total });
}
