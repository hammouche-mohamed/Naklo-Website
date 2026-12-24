import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { effectiveLimits, withinLimit } from "@/lib/subscription";
import { revokeSessions } from "@/lib/sessions";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/** Waiter accounts are limited by the plan (Simple 2, Plus 3, Pro unlimited). Cashiers do not count against the waiter limit. */
async function waiterLimitError(restaurantId: string, excludeId?: string) {
  const r = await prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { plan: true, extraTables: true, extraWaiters: true, extrasPlan: true } });
  const plan = r ? await prisma.platformPlan.findUnique({ where: { id: r.plan } }) : null;
  const max = r ? effectiveLimits(r, plan).waiters : 0;
  const used = await prisma.staffMember.count({ where: { restaurantId, role: "WAITER", active: true, ...(excludeId ? { id: { not: excludeId } } : {}) } });
  if (withinLimit(used, max)) return null;
  return NextResponse.json({ error: `Your plan allows ${max} waiter account(s). Upgrade your plan to add more.`, code: "STF-001", upgrade: true, limit: max }, { status: 403 });
}

const newCode = async (restaurantId: string) => {
  for (let i = 0; i < 30; i++) {
    const c = String(Math.floor(1000 + Math.random() * 9000));
    if (!(await prisma.staffMember.findFirst({ where: { restaurantId, code: c } }))) return c;
  }
  return String(Date.now()).slice(-6);
};

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "STF-002" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "STF-003" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/** Waiter accounts with their codes and 30-day performance (owner only). */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const since = new Date(Date.now() - 30 * 86_400_000);
  const staff = await prisma.staffMember.findMany({ where: { restaurantId: g.restaurantId, role: { in: ["WAITER", "CASHIER"] } }, orderBy: [{ role: "desc" }, { createdAt: "asc" }] });
  const settings = await prisma.restaurantSettings.findUnique({ where: { restaurantId: g.restaurantId }, select: { waiterCanPay: true } });
  const bills = await prisma.bill.groupBy({ by: ["staffId"], where: { restaurantId: g.restaurantId, createdAt: { gte: since } }, _count: { _all: true }, _sum: { total: true, discount: true } });
  const orders = await prisma.order.findMany({
    where: { restaurantId: g.restaurantId, createdAt: { gte: since }, status: { not: "cancelled" } },
    select: { total: true, waiterId: true, servedById: true, paidById: true, readyAt: true, servedAt: true },
  });
  const rows = staff.map((s) => {
    const taken = orders.filter((o) => o.waiterId === s.id);
    const served = orders.filter((o) => o.servedById === s.id);
    const waits = served.filter((o) => o.readyAt && o.servedAt).map((o) => (o.servedAt!.getTime() - o.readyAt!.getTime()) / 60000);
    return {
      id: s.id,
      name: s.name,
      code: s.code,
      active: s.active,
      role: s.role,
      canPay: s.role === "CASHIER" ? true : s.canPay ?? settings?.waiterCanPay ?? false,
      canPayOwn: s.canPay, // null = follows the restaurant default
      canDiscount: s.canDiscount,
      till: s.role === "CASHIER" ? (() => { const b = bills.find((x) => x.staffId === s.id); return { bills: b?._count._all ?? 0, total: b?._sum.total ?? 0, discounts: b?._sum.discount ?? 0 }; })() : undefined,
      stats: {
        taken: taken.length,
        revenue: taken.reduce((n, o) => n + o.total, 0),
        served: served.length,
        paid: orders.filter((o) => o.paidById === s.id).length,
        avgServeMins: waits.length ? Math.round((waits.reduce((a, b) => a + b, 0) / waits.length) * 10) / 10 : null,
      },
    };
  });
  const r = await prisma.restaurant.findUnique({ where: { id: g.restaurantId }, select: { plan: true, extraTables: true, extraWaiters: true, extrasPlan: true } });
  const plan = r ? await prisma.platformPlan.findUnique({ where: { id: r.plan } }) : null;
  return NextResponse.json({ staff: rows, limit: r ? effectiveLimits(r, plan).waiters : 0 });
}

export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
  if (!name) return NextResponse.json({ error: "Name required", code: "STF-004" }, { status: 400 });
  const role = body.role === "CASHIER" ? "CASHIER" : "WAITER";
  if (role === "WAITER") {
    const limited = await waiterLimitError(g.restaurantId);
    if (limited) return limited;
  }
  let code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  if (code && (code.length < 4 || code.length > 12)) return NextResponse.json({ error: "Code must be 4 to 12 characters", code: "STF-005" }, { status: 400 });
  if (code && (await prisma.staffMember.findFirst({ where: { restaurantId: g.restaurantId, code } }))) return NextResponse.json({ error: "This code is already used by another waiter", code: "STF-006" }, { status: 400 });
  if (!code) code = await newCode(g.restaurantId);
  const s = await prisma.staffMember.create({ data: { restaurantId: g.restaurantId, name, code, role, canPay: role === "WAITER" && typeof body.canPay === "boolean" ? body.canPay : null, canDiscount: role === "CASHIER" ? body.canDiscount !== false : false } });
  return NextResponse.json({ success: true, staff: { id: s.id, name: s.name, code: s.code, active: s.active, role: s.role } });
}

export async function PATCH(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const body = await request.json().catch(() => ({}));
  const id = String(body.id ?? "");
  const cur = await prisma.staffMember.findFirst({ where: { id, restaurantId: g.restaurantId } });
  if (!cur) return NextResponse.json({ error: "Not found", code: "STF-007" }, { status: 404 });
  if (body.active === true && !cur.active && cur.role === "WAITER") {
    const limited = await waiterLimitError(g.restaurantId, cur.id);
    if (limited) return limited;
  }
  const data: { name?: string; code?: string; active?: boolean; canPay?: boolean | null; canDiscount?: boolean; activeSessionId?: null } = {};
  if (cur.role === "WAITER" && (typeof body.canPay === "boolean" || body.canPay === null)) data.canPay = body.canPay;
  if (cur.role === "CASHIER" && typeof body.canDiscount === "boolean") data.canDiscount = body.canDiscount;
  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim().slice(0, 60);
  if (typeof body.active === "boolean") data.active = body.active;
  if (typeof body.code === "string") {
    const code = body.code.trim().toUpperCase();
    if (code.length < 4 || code.length > 12) return NextResponse.json({ error: "Code must be 4 to 12 characters", code: "STF-008" }, { status: 400 });
    if (code !== cur.code && (await prisma.staffMember.findFirst({ where: { restaurantId: g.restaurantId, code } }))) return NextResponse.json({ error: "This code is already used by another waiter", code: "STF-009" }, { status: 400 });
    data.code = code;
  }
  if (body.active === false || (typeof body.code === "string" && data.code !== cur.code)) data.activeSessionId = null;
  const s = await prisma.staffMember.update({ where: { id }, data });
  if ((body.active === false || (typeof body.code === "string" && data.code !== cur.code)) && cur.activeSessionId) {
    await revokeSessions({ id: cur.activeSessionId }, "owner").catch(() => {});
  }
  return NextResponse.json({ success: true, staff: { id: s.id, name: s.name, code: s.code, active: s.active } });
}

export async function DELETE(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const cur = await prisma.staffMember.findFirst({ where: { id, restaurantId: g.restaurantId } });
  if (!cur) return NextResponse.json({ error: "Not found", code: "STF-010" }, { status: 404 });
  if (cur.activeSessionId) await revokeSessions({ id: cur.activeSessionId }, "owner").catch(() => {});
  await prisma.staffMember.delete({ where: { id } }); // their past orders stay, just without a name
  return NextResponse.json({ success: true });
}
