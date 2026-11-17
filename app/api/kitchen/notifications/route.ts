import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { rateLimit, clientIp } from "@/lib/rateLimit";

/**
 * "Call a waiter" — used by diners (no session, from the QR menu) and by the
 * kitchen ("call the floor"). The table must belong to the restaurant.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { tableNumber, type, restaurantId: bodyRestaurantId } = body;
    const reason = ["bill", "water", "help"].includes(body.reason) ? (body.reason as string) : "help";
    if (!tableNumber || type !== "waiter") return NextResponse.json({ error: "Invalid request", code: "KIT-001" }, { status: 400 });

    const session = await getSessionFromRequest(request);
    const restaurantId = session?.restaurantId ?? (typeof bodyRestaurantId === "string" ? bodyRestaurantId : null);
    if (!restaurantId) return NextResponse.json({ error: "Restaurant ID required", code: "KIT-002" }, { status: 400 });

    // Diners: at most one call per table every 45 s, and a cap per device
    if (!session) {
      const ip = clientIp(request.headers);
      if (!rateLimit(`waiter:${restaurantId}:${tableNumber}`, 1, 45_000) || !rateLimit(`waiter-ip:${ip}`, 10, 10 * 60_000)) {
        return NextResponse.json({ success: true, throttled: true });
      }
    }

    const table = await prisma.table.findFirst({
      // staff may name a table by its number; a guest (no session) must send the table's id, which only someone who scanned its QR has
      where: { restaurantId, ...(session ? { OR: [{ id: String(tableNumber) }, { number: String(tableNumber) }] } : { id: String(tableNumber) }) },
    });
    if (!table) return NextResponse.json({ error: "Table not found", code: "KIT-003" }, { status: 404 });

    await createNotification({
      restaurantId,
      type: "waiter_call",
      title: "Waiter Requested",
      description: reason === "bill" ? `Table ${table.number} is asking for the bill` : reason === "water" ? `Table ${table.number} is asking for water` : `Table ${table.number} is calling for assistance`,
      recipientRole: "WAITER",
      tableId: table.id,
      targetStaffId: table.waiterId ?? null,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[POST_KITCHEN_NOTIFICATION]", error);
    return NextResponse.json({ error: "Server error", code: "KIT-004" }, { status: 500 });
  }
}
