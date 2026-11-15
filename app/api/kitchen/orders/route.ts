import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized", code: "KIT-012" }, { status: 401 });
    }

    const { searchParams } = request.nextUrl;
    const status = searchParams.get("status");

    // Default view: everything still open + anything from the last 24 h.
    // Older orders live in /api/orders (history, with date filters).
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const orders = await prisma.order.findMany({
      where: {
        restaurantId: session.restaurantId,
        ...(status === "active"
          ? { status: { in: ["new", "preparing", "ready"] } }
          : status
            ? { status, createdAt: { gte: since } }
            : { OR: [{ status: { in: ["new", "preparing", "ready"] } }, { createdAt: { gte: since } }] }),
      },
      include: {
        items: true,
        table: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, orders });
  } catch (error) {
    console.error("[GET_KITCHEN_ORDERS]", error);
    return NextResponse.json({ error: "Server error", code: "KIT-013" }, { status: 500 });
  }
}
