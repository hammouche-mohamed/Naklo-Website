import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { tableId, orderId, action } = body; // action: "reserve" | "release"

    if (!tableId || !orderId || !action) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Verify the table belongs to this restaurant
    const table = await prisma.table.findUnique({
      where: { id: tableId },
    });

    if (!table || table.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    // Verify the order belongs to this restaurant
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order || order.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (action === "reserve") {
      // Reserve table until payment is made (set to 4 hours from now as default)
      const reservedUntil = new Date(Date.now() + 4 * 60 * 60 * 1000);
      
      await prisma.table.update({
        where: { id: tableId },
        data: { reservedUntil },
      });

      return NextResponse.json({ 
        success: true, 
        message: "Table reserved for this order" 
      });
    } else if (action === "release") {
      // Release table immediately
      await prisma.table.update({
        where: { id: tableId },
        data: { reservedUntil: null },
      });

      return NextResponse.json({ 
        success: true, 
        message: "Table released" 
      });
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    console.error("[RESERVATION]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// Get available tables for ordering
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();

    const availableTables = await prisma.table.findMany({
      where: {
        restaurantId: session.restaurantId,
        OR: [
          { reservedUntil: null }, // Not reserved
          { reservedUntil: { lt: now } }, // Reservation expired
        ],
      },
      orderBy: { number: "asc" },
    });

    return NextResponse.json({ 
      success: true, 
      tables: availableTables 
    });
  } catch (error) {
    console.error("[GET_AVAILABLE_TABLES]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
