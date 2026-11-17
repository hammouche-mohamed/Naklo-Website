import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getValidatedSession } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const TILL_ROLES = [...OWNER_ROLES, "CASHIER"]; // the cashier opens and closes the drawer too

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "CSH-001" }, { status: 401 }) };
  const role = session.selectedRole || session.role;
  if (!TILL_ROLES.includes(role)) return { error: NextResponse.json({ error: "Forbidden", code: "CSH-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId, name: (role === "CASHIER" ? session.staffName : null) || session.name, role: role === "CASHIER" ? ("CASHIER" as const) : ("OWNER" as const) };
}

/**
 * What was paid since the register opened, by method, and by person. Reads the bills (cash / card / other, split payments counted by part);
 * an order paid before bills existed counts as before (its own method, cash if none).
 */
async function takings(restaurantId: string, since: Date, until: Date = new Date()) {
  const out = { cash: 0, card: 0, other: 0, orders: 0, bills: 0, discounts: 0, byStaff: [] as { name: string; role: string; bills: number; total: number; cash: number; card: number; other: number; discounts: number }[] };
  const bills = await prisma.bill.findMany({ where: { restaurantId, createdAt: { gte: since, lte: until } }, select: { staffName: true, staffRole: true, discount: true, total: true, payments: { select: { method: true, amount: true } } } });
  const per = new Map<string, (typeof out.byStaff)[number]>();
  for (const b of bills) {
    out.bills++;
    out.discounts += b.discount;
    const row = per.get(b.staffName) ?? { name: b.staffName, role: b.staffRole, bills: 0, total: 0, cash: 0, card: 0, other: 0, discounts: 0 };
    row.bills++;
    row.total += b.total;
    row.discounts += b.discount;
    for (const p of b.payments) {
      const m = p.method === "card" ? "card" : p.method === "other" ? "other" : "cash";
      out[m] += p.amount;
      row[m] += p.amount;
    }
    per.set(b.staffName, row);
  }
  out.byStaff = [...per.values()].sort((a, b) => b.total - a.total);
  const legacy = await prisma.order.findMany({ where: { restaurantId, billId: null, status: { not: "cancelled" }, paidAt: { gte: since, lte: until } }, select: { total: true, paymentMethod: true } });
  for (const o of legacy) {
    const m = o.paymentMethod === "card" ? "card" : o.paymentMethod === "other" ? "other" : "cash";
    out[m] += o.total;
  }
  out.orders = legacy.length;
  return out;
}

/** Cash register: the open session with live figures, and the history of closed ones. */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const open = await prisma.cashSession.findFirst({ where: { restaurantId: g.restaurantId, closedAt: null }, orderBy: { openedAt: "desc" } });
  const history = await prisma.cashSession.findMany({ where: { restaurantId: g.restaurantId, closedAt: { not: null } }, orderBy: { closedAt: "desc" }, take: 30 });
  let live = null;
  if (open) {
    const t = await takings(g.restaurantId, open.openedAt);
    live = { ...t, byStaff: g.role === "OWNER" ? t.byStaff : [], expectedCash: open.openingFloat + t.cash }; // a cashier does not see what the others took
  }
  return NextResponse.json({ open, live, history });
}

/** Open the register with the starting cash. */
export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (await prisma.cashSession.findFirst({ where: { restaurantId: g.restaurantId, closedAt: null } })) return NextResponse.json({ error: "The register is already open.", code: "CSH-003" }, { status: 409 });
  const body = await request.json().catch(() => ({}));
  const openingFloat = Math.max(0, Math.round(Number(body.openingFloat) || 0));
  const s = await prisma.cashSession.create({ data: { restaurantId: g.restaurantId, openedBy: g.name, openingFloat } });
  await audit(g.restaurantId, { name: g.name, role: g.role }, "cash.open", `opening float ${openingFloat} DZD`, s.id);
  return NextResponse.json({ success: true, session: s });
}

/** Close the register: compare the cash counted with the cash expected. */
export async function PATCH(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const open = await prisma.cashSession.findFirst({ where: { restaurantId: g.restaurantId, closedAt: null }, orderBy: { openedAt: "desc" } });
  if (!open) return NextResponse.json({ error: "No open register.", code: "CSH-004" }, { status: 409 });
  const body = await request.json().catch(() => ({}));
  const counted = Math.round(Number(body.countedCash));
  if (!Number.isFinite(counted) || counted < 0) return NextResponse.json({ error: "Enter the cash you counted.", code: "CSH-005" }, { status: 400 });
  const closedAt = new Date();
  const t = await takings(g.restaurantId, open.openedAt, closedAt);
  const expected = open.openingFloat + t.cash;
  const s = await prisma.cashSession.update({
    where: { id: open.id },
    data: { closedAt, closedBy: g.name, countedCash: counted, expectedCash: expected, difference: counted - expected, note: typeof body.note === "string" ? body.note.trim().slice(0, 300) || null : null },
  });
  await audit(g.restaurantId, { name: g.name, role: g.role }, "cash.close", `counted ${counted}, expected ${expected}, difference ${counted - expected} DZD`, s.id);
  // a drawer that does not match is told to the owner at once
  if (counted !== expected && g.role === "CASHIER") {
    const d = counted - expected;
    await createNotification({
      restaurantId: g.restaurantId,
      type: "staff_announcement",
      title: "Écart de caisse · Till difference · فرق في الصندوق",
      description: `${g.name} a fermé la caisse : ${d > 0 ? "+" : ""}${d} DA (attendu ${expected}, compté ${counted}). / ${g.name} closed the till: ${d > 0 ? "+" : ""}${d} DZD (expected ${expected}, counted ${counted}). / ${g.name} أغلق الصندوق: ${d > 0 ? "+" : ""}${d} دج.`,
      recipientRole: "OWNER",
    }).catch(() => {});
  }
  return NextResponse.json({ success: true, session: s, takings: t });
}
