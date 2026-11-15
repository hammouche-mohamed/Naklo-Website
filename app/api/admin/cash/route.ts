import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getValidatedSession } from "@/lib/auth";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "CSH-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "CSH-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId, name: session.name };
}

/** What was paid since the register opened, by method (an order without a method counts as cash). */
async function takings(restaurantId: string, since: Date, until: Date = new Date()) {
  const paid = await prisma.order.findMany({ where: { restaurantId, status: { not: "cancelled" }, paidAt: { gte: since, lte: until } }, select: { total: true, paymentMethod: true } });
  const out = { cash: 0, card: 0, other: 0, orders: paid.length };
  for (const o of paid) {
    const m = o.paymentMethod === "card" ? "card" : o.paymentMethod === "other" ? "other" : "cash";
    out[m] += o.total;
  }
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
    live = { ...t, expectedCash: open.openingFloat + t.cash };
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
  await audit(g.restaurantId, { name: g.name, role: "OWNER" }, "cash.open", `opening float ${openingFloat} DZD`, s.id);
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
  await audit(g.restaurantId, { name: g.name, role: "OWNER" }, "cash.close", `counted ${counted}, expected ${expected}, difference ${counted - expected} DZD`, s.id);
  return NextResponse.json({ success: true, session: s, takings: t });
}
