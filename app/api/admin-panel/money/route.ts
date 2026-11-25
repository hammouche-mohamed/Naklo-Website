import { NextRequest, NextResponse } from "next/server";
import { platformAccess } from "@/lib/platformAccess";
import { prisma } from "@/lib/db";
import { clampInt, clean, csvCell, dateRange} from "@/lib/logFilters";

const STATUSES = ["pending", "paid", "failed", "canceled", "expired", "rejected"];

/**
 * Every payment, accepted or not, with who and why.  ?status ?provider (chargily|manual) ?q (restaurant, plan, Chargily id, invoice id)
 * ?from ?to ?min ?max (DZD) ?take ?skip  &format=csv.  Also the money events of the journal (activations, failures, amount mismatches, manual changes).
 */
export async function GET(request: NextRequest) {
  if (!(await platformAccess(request, "money"))) return NextResponse.json({ error: "Unauthorized", code: "MNY-001" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const status = clean(sp.get("status"), 12), provider = clean(sp.get("provider"), 10), q = clean(sp.get("q"));
  const range = dateRange(sp);
  const min = sp.get("min") ? Number(sp.get("min")) : null, max = sp.get("max") ? Number(sp.get("max")) : null;
  const csv = sp.get("format") === "csv";
  const take = csv ? 5000 : clampInt(sp.get("take"), 100, 1, 300), skip = csv ? 0 : clampInt(sp.get("skip"), 0, 0, 1_000_000);

  const base = {
    ...(["chargily", "manual"].includes(provider) ? { provider } : {}),
    ...(range ? { createdAt: range } : {}),
    ...(min != null && Number.isFinite(min) ? { amount: { gte: min, ...(max != null && Number.isFinite(max) ? { lte: max } : {}) } } : max != null && Number.isFinite(max) ? { amount: { lte: max } } : {}),
    ...(q ? { OR: [{ restaurant: { name: { contains: q } } }, { planId: { contains: q } }, { checkoutId: { contains: q } }, { id: { contains: q } }, { reference: { contains: q } }, { restaurant: { users: { some: { email: { contains: q } } } } }] } : {}),
  };
  const where = { ...base, ...(STATUSES.includes(status) ? { status } : status === "problem" ? { status: { in: ["failed", "canceled", "expired", "rejected"] } } : {}) };

  const [rows, total, byStatus, paidRows, events] = await Promise.all([
    prisma.invoice.findMany({ where, orderBy: { createdAt: "desc" }, take, skip, include: { restaurant: { select: { id: true, name: true, users: { where: { role: "RESTAURANT_OWNER" }, select: { email: true }, take: 1 } } } } }),
    prisma.invoice.count({ where }),
    prisma.invoice.groupBy({ by: ["status"], where: base, _count: { _all: true }, _sum: { amount: true } }),
    prisma.invoice.findMany({ where: { ...base, status: "paid" }, select: { paidAt: true, amount: true } }),
    prisma.auditLog.findMany({
      where: { OR: [{ action: { startsWith: "invoice." } }, { action: { startsWith: "subscription." } }, { action: { startsWith: "plan." } }, { action: { startsWith: "access.limits" } }], ...(range ? { createdAt: range } : {}) },
      orderBy: { createdAt: "desc" },
      take: csv ? 0 : 80,
      include: { restaurant: { select: { name: true } } },
    }),
  ]);

  if (csv) {
    const head = ["date", "restaurant", "owner_email", "plan", "cycle", "amount_dzd", "status", "provider", "method", "chargily_checkout", "paid_at", "reason", "invoice_id"];
    const body = rows.map((r) => [r.createdAt, r.restaurant.name, r.restaurant.users[0]?.email, r.planId, r.billingCycle, r.amount, r.status, r.provider, r.paymentMethod, r.checkoutId, r.paidAt, r.failReason, r.id].map(csvCell).join(","));
    return new NextResponse([head.join(","), ...body].join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="naklo-payments.csv"' } });
  }

  const sum = (s: string) => byStatus.find((g) => g.status === s)?._sum.amount ?? 0;
  const count = (s: string) => byStatus.find((g) => g.status === s)?._count._all ?? 0;
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const monthStart = new Date(day.getFullYear(), day.getMonth(), 1);
  return NextResponse.json({
    rows: rows.map((r) => ({ id: r.id, createdAt: r.createdAt, paidAt: r.paidAt, restaurantId: r.restaurant.id, restaurant: r.restaurant.name, ownerEmail: r.restaurant.users[0]?.email ?? null, planId: r.planId, cycle: r.billingCycle, amount: r.amount, status: r.status, provider: r.provider, method: r.paymentMethod, checkoutId: r.checkoutId, checkoutUrl: r.checkoutUrl, reason: r.failReason, reference: r.reference, isUpgrade: r.isUpgrade })),
    total,
    totals: {
      paid: { count: count("paid"), amount: sum("paid") },
      failed: { count: count("failed") + count("canceled") + count("expired"), amount: sum("failed") + sum("canceled") + sum("expired") },
      pending: { count: count("pending"), amount: sum("pending") },
      rejected: { count: count("rejected") },
      paidToday: paidRows.filter((r) => r.paidAt && r.paidAt >= day).reduce((a, r) => a + r.amount, 0),
      paidMonth: paidRows.filter((r) => r.paidAt && r.paidAt >= monthStart).reduce((a, r) => a + r.amount, 0),
    },
    events: events.map((e) => ({ id: e.id, createdAt: e.createdAt, restaurant: e.restaurant?.name ?? null, actorName: e.actorName, actorRole: e.actorRole, action: e.action, detail: e.detail })),
  });
}
