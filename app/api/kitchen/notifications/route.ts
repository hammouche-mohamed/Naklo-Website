import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { tableNumber, type, restaurantId: bodyRestaurantId } = body;

    if (!tableNumber || type !== "waiter") {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // Try to get restaurantId from session first (staff login), then from body (customer scan)
    const session = await getSessionFromRequest(request);
    const restaurantId = session?.restaurantId ?? bodyRestaurantId;

    if (!restaurantId) {
      return NextResponse.json({ error: "Restaurant ID required" }, { status: 400 });
    }

    const table = await prisma.table.findFirst({
      where: {
        restaurantId,
        OR: [{ id: tableNumber }, { number: String(tableNumber) }],
      },
    });

    const tableLabel = table?.number ?? String(tableNumber);

    await createNotification({
      restaurantId,
      type: "waiter_call",
      title: "Waiter Requested",
      description: `Table ${tableLabel} is calling for assistance`,
      recipientRole: "WAITER",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[POST_KITCHEN_NOTIFICATION]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
