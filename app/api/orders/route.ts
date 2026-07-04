import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { restaurantId, tableId, items, specialInstructions, orderType = "dine-in" } = body;

    if (!restaurantId || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Invalid order data" }, { status: 400 });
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

    // Calculate total from items
    let total = 0;
    const orderItemsData = items.map((item: any) => {
      total += item.price * item.qty;
      return {
        menuItemId: item.id,
        name: item.name,
        price: item.price,
        qty: item.qty,
        notes: item.note,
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
      },
    });

    // If there's a table, update its status to occupied
    if (tableId && orderType === "dine-in") {
      await prisma.table.update({
        where: { id: tableId },
        data: { status: "occupied" },
      });
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("[CREATE_ORDER]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
