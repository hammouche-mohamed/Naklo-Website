import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { parseOpeningHours, isOpenNow } from "@/lib/openingHours";
import { getValidatedSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status"); // e.g. completed, cancelled, new, preparing, ready
    const from = searchParams.get("from");     // ISO date string
    const to = searchParams.get("to");         // ISO date string

    const where: any = { restaurantId: session.restaurantId };

    if (status) {
      where.status = status;
    }

    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        where.createdAt.lte = toDate;
      }
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        items: true,
        table: { select: { number: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, orders });
  } catch (error) {
    console.error("[GET_ORDERS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}


export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { restaurantId, tableId, items, specialInstructions, orderType = "dine-in" } = body;

    if (!restaurantId || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Invalid order data" }, { status: 400 });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: { settings: true },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const openingHours = parseOpeningHours(restaurant.settings?.openingHours);
    if (!isOpenNow(openingHours)) {
      return NextResponse.json({ error: "The restaurant is currently closed." }, { status: 403 });
    }

    // Validate orderType
    if (orderType !== "dine-in" && orderType !== "takeaway") {
      return NextResponse.json({ error: "Invalid order type" }, { status: 400 });
    }

    // For dine-in orders, table is required
    if (orderType === "dine-in" && !tableId) {
      return NextResponse.json({ error: "Table required for dine-in orders" }, { status: 400 });
    }

    // For takeaway, table should not be provided
    if (orderType === "takeaway" && tableId) {
      return NextResponse.json({ error: "Takeaway orders cannot have a table" }, { status: 400 });
    }

    // Validate table for dine-in
    if (tableId && orderType === "dine-in") {
      const table = await prisma.table.findUnique({ where: { id: tableId } });
      if (!table || table.restaurantId !== restaurantId) {
        return NextResponse.json({ error: "Table not found" }, { status: 404 });
      }
      if (table.status === "reserved") {
        return NextResponse.json({ error: "This table is reserved" }, { status: 400 });
      }
      if (table.status === "cleaning") {
        return NextResponse.json({ error: "This table is being cleaned" }, { status: 400 });
      }
    }

    // Calculate total from items
    let total = 0;
    const orderItemsData = items.map((item: any) => {
      total += item.price * item.qty;
      return {
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        qty: item.qty,
        notes: item.notes ?? item.note ?? null,
      };
    });

    // Create the order
    const order = await prisma.order.create({
      data: {
        restaurantId,
        tableId: orderType === "dine-in" ? tableId : null,
        orderType,
        specialInstructions,
        total,
        status: "new",
        estimatedWaitMins: 20,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: true,
        table: true,
      },
    });

    // Decrement inventory based on InventoryUsage mappings
    try {
      // For each ordered item, find inventory usages and decrement accordingly
      for (const oi of order.items) {
        if (!oi.menuItemId) continue;

        const usages = await prisma.inventoryUsage.findMany({
          where: { menuItemId: oi.menuItemId },
          include: { inventoryItem: true },
        });

        for (const u of usages) {
          const totalConsumed = Math.ceil(u.qtyPerItem * oi.qty);

          // If inventory is unlimited (null), skip
          if (u.inventoryItem.stock === null) continue;

          const newStock = (u.inventoryItem.stock ?? 0) - totalConsumed;

          await prisma.inventoryItem.update({
            where: { id: u.inventoryItemId },
            data: { stock: newStock < 0 ? 0 : newStock },
          });

          // Create low stock notification if threshold reached
          const threshold = u.inventoryItem.lowThreshold ?? 3;
          if (newStock <= threshold) {
            await createNotification({
              restaurantId,
              type: "low_stock",
              title: `Low stock: ${u.inventoryItem.name}`,
              description: `${u.inventoryItem.name} — ${newStock < 0 ? 0 : newStock} left`,
            });
          }
        }
      }
    } catch (err) {
      console.error("[ORDER_INVENTORY_UPDATE]", err);
    }

    const orderRef = order.id.slice(-4).toUpperCase();
    const itemCount = order.items.reduce((sum, i) => sum + i.qty, 0);
    const tableDesc = order.table
      ? `Table ${order.table.number} — ${itemCount} item${itemCount !== 1 ? "s" : ""}`
      : `Takeaway — ${itemCount} item${itemCount !== 1 ? "s" : ""}`;

    await createNotification({
      restaurantId,
      type: "new_order",
      title: `New Order #${orderRef}`,
      description: tableDesc,
    });

    // If there's a table, update its status to reserved
    if (tableId && orderType === "dine-in") {
      const table = await prisma.table.update({
        where: { id: tableId },
        data: { status: "reserved" },
      });

      await createNotification({
        restaurantId,
        type: "table_reserved",
        title: `Table ${table.number} Reserved`,
        description: `Order #${orderRef} placed — table is now reserved`,
      });
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("[CREATE_ORDER]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
