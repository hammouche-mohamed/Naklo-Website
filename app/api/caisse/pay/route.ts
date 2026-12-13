import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { audit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { payBill, payerOf, discountAmount, PAY_METHODS, type PayMethod } from "@/lib/bills";

/**
 * Record a payment.
 *   { orderIds, method }                         the whole amount paid one way
 *   { orderIds, payments: [{method, amount}] }   split payment (the amounts must add up to the amount due)
 *   discount: { kind: "percent" | "amount", value, reason }   manual discount (cashier / owner only).
 *   Above the restaurant limit the owner admin password is needed: { approvalPassword }.
 */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "CSA-004" }, { status: 401 });
  const me = await payerOf(session);
  if (!me) return NextResponse.json({ error: "Forbidden", code: "CSA-005" }, { status: 403 });
  if (!me.canPay) return NextResponse.json({ error: "Payments are handled by management.", code: "ORD-014" }, { status: 403 });
  const restaurantId = session.restaurantId;

  const b = await request.json().catch(() => ({}));
  const orderIds: string[] = Array.isArray(b.orderIds) ? b.orderIds.map(String) : [];
  if (!orderIds.length) return NextResponse.json({ error: "Choose what is being paid.", code: "BIL-001" }, { status: 400 });

  const found = await prisma.order.findMany({ where: { id: { in: orderIds }, restaurantId }, select: { total: true } });
  const subtotal = found.reduce((s, o) => s + o.total, 0);

  // ── manual discount ──
  let discount: { kind: "percent" | "amount"; value: number; reason: string } | null = null;
  let approvedBy: string | null = null;
  if (b.discount && Number(b.discount.value) > 0) {
    if (!me.canDiscount) return NextResponse.json({ error: "You are not allowed to give a discount.", code: "CSA-006" }, { status: 403 });
    discount = { kind: b.discount.kind === "amount" ? "amount" : "percent", value: Math.round(Number(b.discount.value)), reason: String(b.discount.reason ?? "").trim() };
    const off = discountAmount(subtotal, discount);
    const pct = subtotal > 0 ? (off * 100) / subtotal : 0;
    const settings = await prisma.restaurantSettings.findUnique({ where: { restaurantId }, select: { discountLimitPct: true } });
    const limit = settings?.discountLimitPct ?? 10;
    if (pct > limit && !me.owner) {
      // above the limit: the owner types the admin password at the till
      if (!(await rateLimit(`discount-ok:${restaurantId}`, 6, 10 * 60_000))) return NextResponse.json({ error: "Too many tries. Wait a few minutes.", code: "CSA-007" }, { status: 429 });
      const r = await prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { adminPassword: true, users: { where: { role: "RESTAURANT_OWNER" }, select: { name: true }, take: 1 } } });
      const pw = String(b.approvalPassword ?? "");
      if (!pw) return NextResponse.json({ error: `A discount above ${limit}% needs the owner password.`, code: "CSA-008", needsApproval: true, limitPct: limit }, { status: 403 });
      const okPw = !!r && r.adminPassword.startsWith("$2") && (await bcrypt.compare(pw, r.adminPassword));
      if (!okPw) {
        await audit(restaurantId, { name: me.name, role: me.kind }, "bill.discount_refused", `wrong owner password for a ${Math.round(pct)}% discount`);
        return NextResponse.json({ error: "Wrong owner password.", code: "CSA-009", needsApproval: true, limitPct: limit }, { status: 403 });
      }
      approvedBy = r?.users[0]?.name ?? "Owner";
    }
  }

  // ── how it was paid ──
  const due = subtotal - (discount ? discountAmount(subtotal, discount) : 0);
  let payments: { method: PayMethod; amount: number }[] = [];
  if (Array.isArray(b.payments)) payments = b.payments.map((p: { method?: unknown; amount?: unknown }) => ({ method: String(p.method) as PayMethod, amount: Math.round(Number(p.amount)) }));
  else if (due > 0) payments = [{ method: PAY_METHODS.includes(b.method) ? b.method : "cash", amount: due }];

  const res = await payBill({ restaurantId, orderIds, payments, discount, approvedBy, staff: { id: me.id, name: me.name, role: me.kind } });
  if (!res.ok) return NextResponse.json({ error: res.error, code: res.code }, { status: res.status });

  // a discount given with the owner password is worth a line in the owner inbox
  if (approvedBy && res.discount > 0) {
    await createNotification({
      restaurantId,
      type: "staff_announcement",
      title: "Remise validée · Discount approved · تم قبول تخفيض",
      description: `${me.name} : -${res.discount} DA sur la facture #${res.number} (${discount!.reason}). / ${me.name}: -${res.discount} DZD on bill #${res.number} (${discount!.reason}). / ${me.name}: -${res.discount} دج على الفاتورة #${res.number}.`,
      recipientRole: "OWNER",
    }).catch(() => {});
  }
  return NextResponse.json({ success: true, billId: res.billId, number: res.number, total: res.total, discount: res.discount });
}
