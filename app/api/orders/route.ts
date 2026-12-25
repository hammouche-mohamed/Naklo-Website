import { NextRequest, NextResponse } from "next/server";
import { countTraffic } from "@/lib/accessLog";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { parseOpeningHours, isOpenNow } from "@/lib/openingHours";
import { getValidatedSession, getSessionFromRequest } from "@/lib/auth";
import { subscriptionState } from "@/lib/subscription";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { parseIngredients } from "@/lib/ingredients";
import { bestPromo, codeExists } from "@/lib/promotions";
import { parsePack } from "@/lib/packs";

const STAFF_ROLES = ["RESTAURANT_OWNER", "ADMIN", "WAITER", "KITCHEN"];

/** Order history for staff (date range + optional status). */
export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "ORD-020" }, { status: 401 });
    if (!STAFF_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "ORD-021" }, { status: 403 });

    const sp = request.nextUrl.searchParams;
    const status = sp.get("status");
    const from = sp.get("from");
    const to = sp.get("to");

    // a wrong filter is the caller's mistake (400), never a server error
    const DAY = /^\d{4}-\d{2}-\d{2}$/;
    if (status && !["new", "preparing", "ready", "completed", "cancelled"].includes(status)) return NextResponse.json({ error: "Unknown status.", code: "ORD-041" }, { status: 400 });
    if ((from && !DAY.test(from)) || (to && !DAY.test(to))) return NextResponse.json({ error: "Dates must look like 2026-11-23.", code: "ORD-042" }, { status: 400 });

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
    return NextResponse.json({ error: "Server error", code: "ORD-022" }, { status: 500 });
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

class InsufficientStockError extends Error {
  constructor(public readonly itemName: string) {
    super(itemName);
  }
}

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
 * here from the menu  -  the client only sends dish ids, quantities and options.
 */
export async function POST(request: NextRequest) {
  let restaurantId = "";
  let clientRef: string | null = null;
  try {
    if (!(await rateLimit(`order:${clientIp(request.headers)}`, 12, 10 * 60_000))) {
      return NextResponse.json({ error: "Too many orders  -  please wait a moment.", code: "ORD-023" }, { status: 429 });
    }

    const body = await request.json();
    restaurantId = String(body.restaurantId ?? "");
    const orderType = body.orderType === "takeaway" ? "takeaway" : "dine-in";
    const tableId = orderType === "dine-in" && body.tableId ? String(body.tableId) : null;
    const specialInstructions = typeof body.specialInstructions === "string" ? body.specialInstructions.trim().slice(0, 500) || null : null;
    const lines: LineIn[] = Array.isArray(body.items) ? body.items.slice(0, 60) : [];
    const promoCode = typeof body.promoCode === "string" ? body.promoCode.trim().slice(0, 30) || null : null;
    const staffSession = await getSessionFromRequest(request);
    const customerName = typeof body.customerName === "string" ? body.customerName.trim().slice(0, 80) || null : null;
    const customerPhone = typeof body.customerPhone === "string" ? body.customerPhone.replace(/[^\d+]/g, "").slice(0, 20) || null : null;
    clientRef = typeof body.clientRef === "string" && /^[\w-]{8,64}$/.test(body.clientRef) ? body.clientRef : null;

    if (!restaurantId || lines.length === 0) return NextResponse.json({ error: "Invalid order data", code: "ORD-024" }, { status: 400 });

    // Anyone who can read a table QR can order: besides the per-address limit, cap what anonymous guests can send to ONE restaurant or ONE table
    // (rotating addresses would otherwise let a prankster flood a kitchen). Signed-in staff are not limited this way.
    const isStaffOfThis = staffSession?.restaurantId === restaurantId;
    if (!isStaffOfThis && (!(await rateLimit(`order-rest:${restaurantId}`, 90, 10 * 60_000)) || (tableId && !(await rateLimit(`order-table:${tableId}`, 10, 10 * 60_000))))) {
      return NextResponse.json({ error: "Too many orders right now  -  please ask the staff.", code: "ORD-025" }, { status: 429 });
    }
    if (orderType === "dine-in" && !tableId) return NextResponse.json({ error: "Table required for dine-in orders", code: "ORD-026" }, { status: 400 });

    // A retried offline order: hand back the one already created instead of making a duplicate
    if (clientRef) {
      const dup = await prisma.order.findFirst({ where: { restaurantId, clientRef }, include: { items: true, table: { select: { id: true, number: true } } } });
      if (dup) return NextResponse.json({ success: true, order: dup, duplicate: true });
    }

    const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId }, include: { settings: true } });
    if (!restaurant) return NextResponse.json({ error: "Restaurant not found", code: "ORD-027" }, { status: 404 });
    if (!subscriptionState(restaurant).canOperate) {
      return NextResponse.json({ error: "Online ordering is unavailable for this restaurant right now.", code: "ORD-028" }, { status: 403 });
    }
    if (!isOpenNow(parseOpeningHours(restaurant.settings?.openingHours))) {
      return NextResponse.json({ error: "The restaurant is currently closed.", code: "ORD-029" }, { status: 403 });
    }

    // A signed-in waiter account takes the order (and the table, if nobody looks after it yet)
    const waiterId = staffSession?.restaurantId === restaurantId && staffSession.selectedRole === "WAITER" ? staffSession.staffId ?? null : null;
    let tableOwner: string | null = null;
    let table: { id: string; number: string } | null = null;
    if (tableId) {
      const found = await prisma.table.findFirst({ where: { id: tableId, restaurantId }, select: { id: true, number: true, waiterId: true, activation: true } });
      table = found ? { id: found.id, number: found.number } : null;
      tableOwner = found?.waiterId ?? null;
      if (!table) return NextResponse.json({ error: "Table not found", code: "ORD-030" }, { status: 404 });
      if (found && found.activation !== "on") return NextResponse.json({ error: "This table is switched off for now. Please ask the staff.", code: "ORD-040" }, { status: 409 });
    }

    // Price every line from the database
    const ids = [...new Set(lines.map((l) => String(l.id ?? "")))];
    const dishes = await prisma.menuItem.findMany({ where: { id: { in: ids }, category: { restaurantId } } });
    const byId = new Map(dishes.map((d) => [d.id, d]));
    // the dishes inside any pack being ordered (only this restaurant's own)
    const packIds = [...new Set(dishes.flatMap((d) => parsePack(d.packItems).map((p) => p.id)))];
    const inPack = new Map((packIds.length ? await prisma.menuItem.findMany({ where: { id: { in: packIds }, category: { restaurantId } } }) : []).map((d) => [d.id, d]));

    // Live promotions (automatic ones, plus the one the guest typed a code for)
    const promos = await prisma.promotion.findMany({ where: { restaurantId, active: true } });
    if (promoCode && !codeExists(promos, promoCode)) {
      // guessing codes: count wrong ones per restaurant too, so rotating addresses does not help
      if (!(await rateLimit(`promo-fail:${restaurantId}`, 40, 10 * 60_000))) return NextResponse.json({ error: "Too many attempts", code: "ORD-031" }, { status: 429 });
      return NextResponse.json({ error: "This promo code is not valid.", code: "ORD-032" }, { status: 400 });
    }
    let discountTotal = 0;
    const promoNames = new Set<string>();

    const orderItems: { menuItemId: string; name: string; price: number; qty: number; notes: string | null; stationId: string | null }[] = [];
    for (const l of lines) {
      const dish = byId.get(String(l.id ?? ""));
      if (!dish) return NextResponse.json({ error: "A dish in your order no longer exists  -  please refresh the menu.", code: "ORD-033" }, { status: 409 });
      if (!dish.available) return NextResponse.json({ error: `${dish.name} is sold out.`, code: "ORD-034" }, { status: 409 });
      const qty = Math.max(1, Math.min(99, Math.round(Number(l.qty) || 1)));

      // a pack is sold at its own price; it can only be ordered while every dish inside is available
      const packParts: string[] = [];
      for (const pl of parsePack(dish.packItems)) {
        const c = inPack.get(pl.id);
        if (!c) return NextResponse.json({ error: `${dish.name} is no longer available  -  please refresh the menu.`, code: "ORD-035" }, { status: 409 });
        if (!c.available) return NextResponse.json({ error: `${dish.name} is unavailable: ${c.name} is sold out.`, code: "ORD-036" }, { status: 409 });
        packParts.push(`${pl.qty}× ${c.name}`);
      }

      const sizes = parse<{ name: string; extraPrice?: number }>(dish.sizes);
      const size = l.size ? sizes.find((s) => s.name === l.size) : null;
      if (l.size && !size) return NextResponse.json({ error: `Unknown size for ${dish.name}.`, code: "ORD-037" }, { status: 400 });

      // Ingredient choices are checked against the dish: required ones can't be removed,
      // unavailable required ingredients block the dish, and unavailable extras can't be added.
      const ingredients = parseIngredients(dish.ingredients);
      const ingIds = [...new Set(ingredients.map((i) => i.ingredientId).filter((x): x is string => !!x))];
      const unavailIngs = ingIds.length
        ? new Set((await prisma.ingredient.findMany({ where: { id: { in: ingIds }, restaurantId, available: false }, select: { id: true } })).map((r) => r.id))
        : new Set<string>();
      const blockedReq = ingredients.find((i) => i.kind === "required" && i.ingredientId && unavailIngs.has(i.ingredientId));
      if (blockedReq) {
        return NextResponse.json({ error: `${dish.name} is unavailable: ${blockedReq.name} is out of stock.`, code: "ORD-045" }, { status: 409 });
      }
      const wanted = (v: unknown) => (Array.isArray(v) ? v.filter((n): n is string => typeof n === "string").slice(0, 40) : []);
      const removed: string[] = [];
      for (const n of wanted(l.removed)) {
        const ing = ingredients.find((i) => i.name === n && i.kind !== "extra");
        if (!ing) continue;
        if (ing.kind === "required") return NextResponse.json({ error: `${ing.name} can't be removed from ${dish.name}.`, code: "ORD-038" }, { status: 400 });
        if (!removed.includes(ing.name)) removed.push(ing.name);
      }
      const extras = [...new Set(wanted(l.extras))]
        .map((n) => ingredients.find((i) => i.name === n && i.kind === "extra"))
        .filter((i): i is NonNullable<typeof i> => !!i && !(i.ingredientId && unavailIngs.has(i.ingredientId)));

      const fullUnit = dish.price + (size?.extraPrice ?? 0) + extras.reduce((s, e) => s + e.price, 0);
      const { promo, amount } = bestPromo(promos, dish, fullUnit, promoCode);
      const unit = fullUnit - amount;
      if (promo) {
        discountTotal += amount * qty;
        promoNames.add(promo.name);
      }
      const free = typeof l.notes === "string" ? l.notes.trim().slice(0, 200) : "";
      const notes =
        [packParts.length ? `Contient: ${packParts.join(", ")}` : "", extras.length ? `+ ${extras.map((e) => e.name).join(", ")}` : "", removed.length ? `Sans: ${removed.join(", ")}` : "", free].filter(Boolean).join(" • ") || null;
      orderItems.push({ menuItemId: dish.id, name: size ? `${dish.name} (${size.name})` : dish.name, price: unit, qty, notes, stationId: restaurant.settings?.stationsEnabled ? dish.stationId : null });
    }
    const total = orderItems.reduce((s, i) => s + i.price * i.qty, 0);

    const lowStockNotifications: { name: string; left: number }[] = [];
    let order;
    try {
      order = await prisma.$transaction(async (tx) => {
        if (restaurant.settings?.stockEnabled) {
          const take = new Map<string, number>();
          for (const i of orderItems) {
            const inside = parsePack(byId.get(i.menuItemId)?.packItems);
            if (inside.length) {
              for (const c of inside) take.set(c.id, (take.get(c.id) ?? 0) + c.qty * i.qty);
            } else {
              take.set(i.menuItemId, (take.get(i.menuItemId) ?? 0) + i.qty);
            }
          }

          const usages = await tx.inventoryUsage.findMany({
            where: { menuItemId: { in: [...take.keys()] }, inventoryItem: { restaurantId } },
            include: { inventoryItem: true },
          });
          const need = new Map<string, { name: string; qty: number; stock: number | null; threshold: number }>();
          for (const u of usages) {
            if (u.inventoryItem.stock === null) continue;
            const ordered = take.get(u.menuItemId) ?? 0;
            const qty = u.qtyPerItem * ordered;
            const cur = need.get(u.inventoryItemId) ?? {
              name: u.inventoryItem.name,
              qty: 0,
              stock: u.inventoryItem.stock,
              threshold: u.inventoryItem.lowThreshold ?? 3,
            };
            cur.qty += qty;
            need.set(u.inventoryItemId, cur);
          }
          for (const [id, needItem] of need) {
            const qty = Math.ceil(needItem.qty);
            if (needItem.stock !== null && needItem.stock < qty) {
              throw new InsufficientStockError(needItem.name);
            }
            const claimed = await tx.inventoryItem.updateMany({
              where: { id, restaurantId, stock: { gte: qty } },
              data: { stock: { decrement: qty } },
            });
            if (claimed.count !== 1) throw new InsufficientStockError(needItem.name);
            const remaining = await tx.inventoryItem.findUnique({
              where: { id },
              select: { stock: true, name: true, lowThreshold: true },
            });
            const left = remaining?.stock ?? 0;
            if (left <= (remaining?.lowThreshold ?? needItem.threshold) && needItem.stock !== null && needItem.stock > (remaining?.lowThreshold ?? needItem.threshold)) {
              lowStockNotifications.push({ name: remaining?.name ?? needItem.name, left });
            }
          }
        }

        // If the table still has an unstarted order ("new"), merge new items into it so the kitchen sees one card.
        // Once cooking starts ("preparing"), a new card is created instead.
        let created;
        const pendingOrder =
          orderType === "dine-in" && table
            ? await tx.order.findFirst({
                where: { restaurantId, tableId: table.id, status: "new", billId: null },
                include: { items: true },
                orderBy: { createdAt: "desc" },
              })
            : null;

        if (pendingOrder) {
          for (const item of orderItems) {
            const match = pendingOrder.items.find(
              (ex) =>
                ex.menuItemId === item.menuItemId &&
                ex.name === item.name &&
                ex.price === item.price &&
                (ex.notes ?? null) === (item.notes ?? null)
            );
            if (match) {
              await tx.orderItem.update({
                where: { id: match.id },
                data: { qty: { increment: item.qty } },
              });
            } else {
              await tx.orderItem.create({
                data: { orderId: pendingOrder.id, ...item },
              });
            }
          }
          const combinedInstructions = [pendingOrder.specialInstructions, specialInstructions]
            .filter(Boolean)
            .join(" | ")
            .slice(0, 500) || null;
          const combinedPromo = [pendingOrder.promoLabel, promoNames.size ? [...promoNames].join(", ") : null]
            .filter(Boolean)
            .join(", ")
            .slice(0, 190) || null;
          created = await tx.order.update({
            where: { id: pendingOrder.id },
            data: {
              total: { increment: total },
              discount: { increment: discountTotal },
              promoLabel: combinedPromo,
              specialInstructions: combinedInstructions,
              ...(waiterId && !pendingOrder.waiterId ? { waiterId } : {}),
            },
            include: { items: true, table: true },
          });
        } else {
          created = await tx.order.create({
            data: { restaurantId, clientRef, customerName, customerPhone, discount: discountTotal, promoLabel: promoNames.size ? [...promoNames].join(", ").slice(0, 190) : null, waiterId: waiterId ?? null, tableId: table?.id ?? null, orderType, specialInstructions, total, status: "new", estimatedWaitMins: 20, items: { create: orderItems } },
            include: { items: true, table: true },
          });
        }
        if (table) await tx.table.update({ where: { id: table.id }, data: { status: "occupied", ...(waiterId && !tableOwner ? { waiterId } : {}) } });
        return created;
      });
    } catch (error) {
      if (error instanceof InsufficientStockError) throw error;
      const prismaError = error as { code?: string };
      if (prismaError.code === "P2002" && clientRef) {
        const duplicate = await prisma.order.findFirst({
          where: { restaurantId, clientRef },
          include: { items: true, table: { select: { id: true, number: true } } },
        });
        if (duplicate) return NextResponse.json({ success: true, order: duplicate, duplicate: true });
      }
      throw error;
    }

    for (const low of lowStockNotifications) {
      await createNotification({
        restaurantId,
        type: "low_stock",
        title: `Low stock: ${low.name}`,
        description: `${low.name}  -  ${low.left} left`,
      });
    }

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

    const ref = order.id.slice(-4).toUpperCase();
    const count = orderItems.reduce((s, i) => s + i.qty, 0);
    await createNotification({
      restaurantId,
      type: "new_order",
      title: `New Order #${ref}`,
      description: `${table ? `Table ${table.number}` : "Takeaway"}  -  ${count} item${count !== 1 ? "s" : ""}`,
    });

    countTraffic(restaurantId, "orders");
    return NextResponse.json({ success: true, order });
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      if (clientRef) {
        const duplicate = await prisma.order.findFirst({
          where: { restaurantId, clientRef },
          include: { items: true, table: { select: { id: true, number: true } } },
        });
        if (duplicate) return NextResponse.json({ success: true, order: duplicate, duplicate: true });
      }
      return NextResponse.json({ error: `Insufficient stock: ${error.itemName}.`, code: "ORD-044" }, { status: 409 });
    }
    console.error("[CREATE_ORDER]", error);
    return NextResponse.json({ error: "Server error", code: "ORD-039" }, { status: 500 });
  }
}
