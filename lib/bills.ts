import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { audit } from "@/lib/audit";
import { discountAmount } from "@/lib/billMath";

export { discountAmount };

/**
 * The till. Naklo never moves money: the guest pays the cashier (or the waiter), and the person records here what was paid.
 * One Bill = the orders of one table (or one takeaway) paid together, with the way it was paid (cash / card / other, split allowed)
 * and an optional manual discount with its reason. Every bill gets a receipt number (1, 2, 3 ... per restaurant).
 */
export type PayMethod = "cash" | "card" | "other";
export const PAY_METHODS: PayMethod[] = ["cash", "card", "other"];
export type PayerRole = "CASHIER" | "WAITER" | "OWNER";

export interface DiscountInput {
  kind: "percent" | "amount";
  value: number;
  reason: string;
}

export interface PayInput {
  restaurantId: string;
  orderIds: string[];
  payments: { method: PayMethod; amount: number }[];
  discount?: DiscountInput | null;
  /** name of the owner whose password approved a discount above the limit */
  approvedBy?: string | null;
  staff: { id: string | null; name: string; role: PayerRole };
}

type Fail = { ok: false; status: number; code: string; error: string };
const fail = (status: number, code: string, error: string): Fail => ({ ok: false, status, code, error });

export async function payBill(input: PayInput): Promise<{ ok: true; billId: string; number: number; total: number; discount: number } | Fail> {
  const ids = [...new Set(input.orderIds.map(String))].slice(0, 60);
  if (!ids.length) return fail(400, "BIL-001", "Choose what is being paid.");

  const orders = await prisma.order.findMany({ where: { id: { in: ids }, restaurantId: input.restaurantId }, include: { table: { select: { number: true } } }, orderBy: { createdAt: "asc" } });
  if (orders.length !== ids.length) return fail(404, "BIL-002", "An order was not found.");
  if (orders.some((o) => o.paidAt)) return fail(409, "BIL-003", "This was already paid.");
  if (orders.some((o) => !["ready", "completed"].includes(o.status))) return fail(400, "BIL-004", "An order is not ready for payment yet.");
  if (new Set(orders.map((o) => o.tableId ?? "")).size > 1) return fail(400, "BIL-005", "A bill is for one table (or one takeaway) at a time.");

  const subtotal = orders.reduce((s, o) => s + o.total, 0);
  const d = input.discount && input.discount.value > 0 ? input.discount : null;
  if (d) {
    if (!["percent", "amount"].includes(d.kind)) return fail(400, "BIL-006", "Invalid discount.");
    if (d.kind === "percent" && (d.value < 1 || d.value > 100)) return fail(400, "BIL-006", "A percentage discount is between 1 and 100.");
    if (d.kind === "amount" && d.value > subtotal) return fail(400, "BIL-006", "The discount is more than the bill.");
    if (d.reason.trim().length < 3) return fail(400, "BIL-007", "A discount needs a reason.");
  }
  const off = d ? discountAmount(subtotal, d) : 0;
  const due = subtotal - off;

  const pays = input.payments.filter((p) => p.amount > 0);
  if (pays.some((p) => !PAY_METHODS.includes(p.method) || !Number.isInteger(p.amount))) return fail(400, "BIL-008", "Invalid payment.");
  const paid = pays.reduce((s, p) => s + p.amount, 0);
  if (paid !== due) return fail(400, "BIL-009", `The payments (${paid}) must add up to the amount due (${due}).`);

  // the way it was mostly paid goes on the order too (reports read it)
  const main = pays.length ? [...pays].sort((a, b) => b.amount - a.amount)[0].method : "cash";
  const tableId = orders[0].tableId;
  const tableLabel = orders[0].table?.number ?? null;

  let created: { id: string; number: number } | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt++) {
    try {
      created = await prisma.$transaction(async (tx) => {
        const paidAt = new Date();
        // atomic: two people pressing "pay" at once record ONE payment
        const claimed = await tx.order.updateMany({ where: { id: { in: ids }, restaurantId: input.restaurantId, paidAt: null }, data: { paidAt } });
        if (claimed.count !== ids.length) throw new Error("ALREADY_PAID");
        const last = await tx.bill.findFirst({ where: { restaurantId: input.restaurantId }, orderBy: { number: "desc" }, select: { number: true } });
        const bill = await tx.bill.create({
          data: {
            restaurantId: input.restaurantId,
            number: (last?.number ?? 0) + 1,
            tableLabel,
            subtotal,
            discount: off,
            discountKind: d ? d.kind : null,
            discountValue: d ? Math.round(d.value) : null,
            discountReason: d ? d.reason.trim().slice(0, 120) : null,
            approvedBy: d && input.approvedBy ? input.approvedBy.slice(0, 80) : null,
            total: due,
            staffId: input.staff.id,
            staffName: input.staff.name.slice(0, 80),
            staffRole: input.staff.role,
            payments: { create: pays.map((p) => ({ restaurantId: input.restaurantId, method: p.method, amount: p.amount })) },
          },
          select: { id: true, number: true },
        });
        // spread the discount over the orders so every report (which reads order totals) is already net of it
        let left = off;
        for (let i = 0; i < orders.length; i++) {
          const o = orders[i];
          const share = i === orders.length - 1 ? left : Math.min(left, Math.floor((off * o.total) / (subtotal || 1)));
          left -= share;
          await tx.order.update({
            where: { id: o.id },
            data: { billId: bill.id, paidById: input.staff.id, paymentMethod: main, total: o.total - share, manualDiscount: share, status: o.status === "ready" ? "completed" : o.status },
          });
        }
        return bill;
      });
    } catch (e) {
      if (e instanceof Error && e.message === "ALREADY_PAID") return fail(409, "BIL-003", "This was already paid.");
      const code = (e as { code?: string }).code;
      if (code !== "P2002") throw e; // a receipt number taken at the same moment: try the next one
    }
  }
  if (!created) return fail(500, "BIL-010", "Could not record the payment. Try again.");

  const actor = { name: input.staff.name, role: input.staff.role };
  const where = tableLabel ? `table ${tableLabel}` : "takeaway";
  await audit(input.restaurantId, actor, "bill.pay", `#${created.number} ${where}: ${due} DZD (${pays.map((p) => `${p.method} ${p.amount}`).join(", ") || "free"}) by ${input.staff.role.toLowerCase()} ${input.staff.name}`, created.id);
  if (off > 0) await audit(input.restaurantId, actor, "bill.discount", `#${created.number} ${where}: -${off} DZD of ${subtotal} (${d!.kind === "percent" ? `${d!.value}%` : `${d!.value} DZD`})  -  ${d!.reason}${input.approvedBy ? `  -  approved by ${input.approvedBy}` : ""}`, created.id);

  if (tableId) {
    const remaining = await prisma.order.count({ where: { tableId, OR: [{ status: { in: ["new", "preparing", "ready"] } }, { status: "completed", paidAt: null }] } });
    if (remaining === 0) {
      const table = await prisma.table.update({ where: { id: tableId }, data: { status: "available", reservedUntil: null, waiterId: null } }).catch(() => null);
      if (table) await createNotification({ restaurantId: input.restaurantId, type: "table_freed", title: `Table ${table.number} Available`, description: `Payment received  -  ${due} DZD` }).catch(() => {});
    }
  }
  await createNotification({ restaurantId: input.restaurantId, type: "order_paid", title: `Payment Received #${created.number}`, description: `${tableLabel ? `Table ${tableLabel}` : "Takeaway"}  -  ${due} DZD paid` }).catch(() => {});

  return { ok: true, billId: created.id, number: created.number, total: due, discount: off };
}

/** What the person at the till is allowed to do, from the session. */
export async function payerOf(session: { restaurantId?: string | null; selectedRole?: string; role: string; staffId?: string; staffName?: string; name?: string }) {
  const role = session.selectedRole || session.role;
  if (!session.restaurantId) return null;
  if (role === "RESTAURANT_OWNER" || role === "ADMIN") return { kind: "OWNER" as const, id: null, name: session.name ?? "Owner", canPay: true, canDiscount: true, owner: true };
  if (role !== "WAITER" && role !== "CASHIER") return null;
  const [staff, settings] = await Promise.all([
    session.staffId ? prisma.staffMember.findFirst({ where: { id: session.staffId, restaurantId: session.restaurantId, active: true } }) : null,
    prisma.restaurantSettings.findUnique({ where: { restaurantId: session.restaurantId }, select: { waiterCanPay: true, discountLimitPct: true } }),
  ]);
  if (role === "CASHIER") {
    // personal account: the owner's switches apply; shared till code (no personal accounts): "Caisse", discounts allowed up to the limit
    if (staff && staff.role === "CASHIER") return { kind: "CASHIER" as const, id: staff.id, name: staff.name, canPay: true, canDiscount: staff.canDiscount, owner: false };
    if (session.staffId) return null; // an account that is gone or switched off
    return { kind: "CASHIER" as const, id: null, name: "Caisse", canPay: true, canDiscount: true, owner: false };
  }
  const canPay = staff ? (staff.canPay ?? settings?.waiterCanPay ?? true) : (settings?.waiterCanPay ?? true);
  return { kind: "WAITER" as const, id: staff?.id ?? null, name: staff?.name ?? session.staffName ?? "Waiter", canPay, canDiscount: false, owner: false };
}
