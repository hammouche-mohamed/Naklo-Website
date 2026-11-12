import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { parseOpeningHours, isOpenNow } from "@/lib/openingHours";
import { getValidatedSession, getSessionFromRequest } from "@/lib/auth";
import { subscriptionState } from "@/lib/subscription";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { parseIngredients } from "@/lib/ingredients";
import { bestPromo, codeExists } from "@/lib/promotions";

const STAFF_ROLES = ["RESTAURANT_OWNER", "ADMIN", "WAITER", "KITCHEN"];

/** Order history for staff (date range + optional status). */
export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!STAFF_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const sp = request.nextUrl.searchParams;
    const status = sp.get("status");
    const from = sp.get("from");
    const to = sp.get("to");

    const where: Record<string, unknown> = { restaurantId: session.restaurantId };
    if (status) where.status = status;
    if (from || to) {
      const range: Record<string, Date> = {};
      // "YYYY-MM-DD" → local day boundaries
      if (from) range.gte = new Date(`${from}T00:00:00`);
      if (to) range.lte = new Date(`${to}T23:59:59.999`);
      where.createdAt = range;
    }

    const orders = await prisma.order.findMany({
      where,
      include: { items: true, table: { select: { number: true } } },
      orderBy: { createdAt: "desc" },
      take: 2000,
    });
    return NextResponse.json({ success: true, orders });
  } catch (error) {
    console.error("[GET_ORDERS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

interface LineIn {
  id?: string;
  qty?: number;
  size?: string | null;
  /** names of "extra" ingredients the guest added */
  extras?: string[];
  /** names of "default" ingredients the guest unticked */
  removed?: string[];
  notes?: string | null;
}

class SkipStock extends Error {}

const parse = <T,>(raw: string | null): T[] => {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

/**
 * Place an order (diner QR flow and waiter POS). Prices are always computed
 * here from the menu — the client only sends dish ids, quantities and options.
 */
export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(`order:${clientIp(request.headers)}`, 12, 10 * 60_000)) {
      return NextResponse.json({ error: "Too many orders — please wait a moment." }, { status: 429 });
    }

    const body = await request.json();
    const restaurantId = String(body.restaurantId ?? "");
    const orderType = body.orderType === "takeaway" ? "takeaway" : "dine-in";
    const tableId = orderType === "dine-in" && body.tableId ? String(body.tableId) : null;
    const specialInstructions = typeof body.specialInstructions === "string" ? body.specialInstructions.trim().slice(0, 500) || null : null;
    const lines: LineIn[] = Array.isArray(body.items) ? body.items.slice(0, 60) : [];
    const promoCode = typeof body.promoCode === "string" ? body.promoCode.trim().slice(0, 30) || null : null;
    const staffSession = await getSessionFromRequest(request);
    const customerName = typeof body.customerName === "string" ? body.customerName.trim().slice(0, 80) || null : null;
    const customerPhone = typeof body.customerPhone === "string" ? body.customerPhone.replace(/[^\d+]/g, "").slice(0, 20) || null : null;
    const clientRef = typeof body.clientRef === "string" && /^[\w-]{8,64}$/.test(body.clientRef) ? body.clientRef : null;

    if (!restaurantId || lines.length === 0) return NextResponse.json({ error: "Invalid order data" }, { status: 400 });

    // Anyone who can read a table QR can order: besides the per-address limit, cap what anonymous guests can send to ONE restaurant or ONE table
    // (rotating addresses would otherwise let a prankster flood a kitchen). Signed-in staff are not limited this way.
    const isStaffOfThis = staffSession?.restaurantId === restaurantId;
    if (!isStaffOfThis && (!rateLimit(`order-rest:${restaurantId}`, 90, 10 * 60_000) || (tableId && !rateLimit(`order-table:${tableId}`, 10, 10 * 60_000)))) {
      return NextResponse.json({ error: "Too many orders right now — please ask the staff." }, { status: 429 });
    }
    if (orderType === "dine-in" && !tableId) return NextResponse.json({ error: "Table required for dine-in orders" }, { status: 400 });

    // A retried offline order: hand back the one already created instead of making a duplicate
    if (clientRef) {
      const dup = await prisma.order.findUnique({ where: { clientRef }, include: { items: true, table: true } });
      if (dup && dup.restaurantId === restaurantId) return NextResponse.json({ success: true, order: dup, duplicate: true });
    }

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId }, include: { settings: true } });
    if (!restaurant) return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    if (!subscriptionState(restaurant).canOperate) {
      return NextResponse.json({ error: "Online ordering is unavailable for this restaurant right now." }, { status: 403 });
    }
    if (!isOpenNow(parseOpeningHours(restaurant.settings?.openingHours))) {
      return NextResponse.json({ error: "The restaurant is currently closed." }, { status: 403 });
    }

    // A signed-in waiter account takes the order (and the table, if nobody looks after it yet)
    const waiterId = staffSession?.restaurantId === restaurantId && staffSession.selectedRole === "WAITER" ? staffSession.staffId ?? null : null;
    let tableOwner: string | null = null;
    let table: { id: string; number: string } | null = null;
    if (tableId) {
      const found = await prisma.table.findFirst({ where: { id: tableId, restaurantId }, select: { id: true, number: true, waiterId: true } });
      table = found ? { id: found.id, number: found.number } : null;
      tableOwner = found?.waiterId ?? null;
      if (!table) return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    // Price every line from the database
    const ids = [...new Set(lines.map((l) => String(l.id ?? "")))];
    const dishes = await prisma.menuItem.findMany({ where: { id: { in: ids }, category: { restaurantId } } });
    const byId = new Map(dishes.map((d) => [d.id, d]));

    // Live promotions (automatic ones, plus the one the guest typed a code for)
    const promos = await prisma.promotion.findMany({ where: { restaurantId, active: true } });
    if (promoCode && !codeExists(promos, promoCode)) {
      // guessing codes: count wrong ones per restaurant too, so rotating addresses does not help
      if (!rateLimit(`promo-fail:${restaurantId}`, 40, 10 * 60_000)) return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
      return NextResponse.json({ error: "This promo code is not valid." }, { status: 400 });
    }
    let discountTotal = 0;
    const promoNames = new Set<string>();

    const orderItems: { menuItemId: string; name: string; price: number; qty: number; notes: string | null; stationId: string | null }[] = [];
    for (const l of lines) {
      const dish = byId.get(String(l.id ?? ""));
      if (!dish) return NextResponse.json({ error: "A dish in your order no longer exists — please refresh the menu." }, { status: 409 });
      if (!dish.available) return NextResponse.json({ error: `${dish.name} is sold out.` }, { status: 409 });
      const qty = Math.max(1, Math.min(99, Math.round(Number(l.qty) || 1)));

      const sizes = parse<{ name: string; extraPrice?: number }>(dish.sizes);
      const size = l.size ? sizes.find((s) => s.name === l.size) : null;
      if (l.size && !size) return NextResponse.json({ error: `Unknown size for ${dish.name}.` }, { status: 400 });

      // Ingredient choices are checked against the dish: required ones can't be removed,
      // only real "extra" ingredients can be added (and priced from the menu, never from the client).
      const ingredients = parseIngredients(dish.ingredients);
      const wanted = (v: unknown) => (Array.isArray(v) ? v.filter((n): n is string => typeof n === "string").slice(0, 40) : []);
      const removed: string[] = [];
      for (const n of wanted(l.removed)) {
        const ing = ingredients.find((i) => i.name === n && i.kind !== "extra");
        if (!ing) continue;
        if (ing.kind === "required") return NextResponse.json({ error: `${ing.name} can't be removed from ${dish.name}.` }, { status: 400 });
        if (!removed.includes(ing.name)) removed.push(ing.name);
      }
      const extras = [...new Set(wanted(l.extras))].map((n) => ingredients.find((i) => i.name === n && i.kind === "extra")).filter((i): i is NonNullable<typeof i> => !!i);

      const fullUnit = dish.price + (size?.extraPrice ?? 0) + extras.reduce((s, e) => s + e.price, 0);
      const { promo, amount } = bestPromo(promos, dish, fullUnit, promoCode);
      const unit = fullUnit - amount;
      if (promo) {
        discountTotal += amount * qty;
        promoNames.add(promo.name);
      }
      const free = typeof l.notes === "string" ? l.notes.trim().slice(0, 200) : "";
      const notes =
        [extras.length ? `+ ${extras.map((e) => e.name).join(", ")}` : "", removed.length ? `Sans: ${removed.join(", ")}` : "", free].filter(Boolean).join(" • ") || null;
      orderItems.push({ menuItemId: dish.id, name: size ? `${dish.name} (${size.name})` : dish.name, price: unit, qty, notes, stationId: restaurant.settings?.stationsEnabled ? dish.stationId : null });
    }
    const total = orderItems.reduce((s, i) => s + i.price * i.qty, 0);

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: { restaurantId, clientRef, customerName, customerPhone, discount: discountTotal, promoLabel: promoNames.size ? [...promoNames].join(", ").slice(0, 190) : null, waiterId: waiterId ?? null, tableId: table?.id ?? null, orderType, specialInstructions, total, status: "new", estimatedWaitMins: 20, items: { create: orderItems } },
        include: { items: true, table: true },
      });
      if (table) await tx.table.update({ where: { id: table.id }, data: { status: "occupied", ...(waiterId && !tableOwner ? { waiterId } : {}) } });
      return created;
    });

    // Customer list: guests who leave a phone number (takeaway) are remembered with their spending
    if (customerPhone && customerPhone.replace(/\D/g, "").length >= 6) {
      try {
        const now = new Date();
        await prisma.customer.upsert({
          where: { restaurantId_phone: { restaurantId, phone: customerPhone } },
          update: { ordersCount: { increment: 1 }, totalSpent: { increment: total }, lastOrderAt: now, ...(customerName ? { name: customerName } : {}) },
          create: { restaurantId, phone: customerPhone, name: customerName, ordersCount: 1, totalSpent: total, lastOrderAt: now },
        });
      } catch (err) {
        console.error("[ORDER_CUSTOMER]", err);
      }
    }

    // Stock (optional module): decrement mapped inventory, alert when low (best effort, outside the order transaction)
    try {
      if (!restaurant.settings?.stockEnabled) throw new SkipStock();
      const usages = await prisma.inventoryUsage.findMany({ where: { menuItemId: { in: orderItems.map((i) => i.menuItemId) } }, include: { inventoryItem: true } });
      const need = new Map<string, { item: (typeof usages)[number]["inventoryItem"]; qty: number }>();
      for (const u of usages) {
        if (u.inventoryItem.stock === null) continue;
        const ordered = orderItems.filter((i) => i.menuItemId === u.menuItemId).reduce((s, i) => s + i.qty, 0);
        const cur = need.get(u.inventoryItemId) ?? { item: u.inventoryItem, qty: 0 };
        cur.qty += u.qtyPerItem * ordered;
        need.set(u.inventoryItemId, cur);
      }
      for (const [id, { item, qty }] of need) {
        const left = Math.max(0, (item.stock ?? 0) - Math.ceil(qty));
        await prisma.inventoryItem.update({ where: { id }, data: { stock: left } });
        if (left <= (item.lowThreshold ?? 3) && (item.stock ?? 0) > (item.lowThreshold ?? 3)) {
          await createNotification({ restaurantId, type: "low_stock", title: `Low stock: ${item.name}`, description: `${item.name} — ${left} left` });
        }
      }
    } catch (err) {
      if (!(err instanceof SkipStock)) console.error("[ORDER_INVENTORY_UPDATE]", err);
    }

    const ref = order.id.slice(-4).toUpperCase();
    const count = orderItems.reduce((s, i) => s + i.qty, 0);
    await createNotification({
      restaurantId,
      type: "new_order",
      title: `New Order #${ref}`,
      description: `${table ? `Table ${table.number}` : "Takeaway"} — ${count} item${count !== 1 ? "s" : ""}`,
    });

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("[CREATE_ORDER]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
