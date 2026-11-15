import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { effectiveLimits, withinLimit } from "@/lib/subscription";
import { isOwnerSession } from "@/lib/roles";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized", code: "TBL-013" }, { status: 401 });
    }

    // Get restaurant plan info
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: session.restaurantId },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found", code: "TBL-014" }, { status: 404 });
    }

    // Get plan details
    const plan = await prisma.platformPlan.findUnique({
      where: { id: restaurant.plan },
    });

    const tables = await prisma.table.findMany({
      where: { restaurantId: session.restaurantId },
      orderBy: { number: "asc" },
      include: {
        // live orders plus orders already served but not paid yet (they are still on the bill)
        orders: {
          where: { OR: [{ status: { in: ["new", "preparing", "ready"] } }, { status: "completed", paidAt: null }] },
          include: { items: true },
          orderBy: { createdAt: "asc" },
        },
        waiter: { select: { id: true, name: true } },
        reservations: {
          where: { status: "booked", at: { gte: new Date(Date.now() - 30 * 60_000), lte: new Date(Date.now() + 3 * 3_600_000) } },
          orderBy: { at: "asc" },
          take: 1,
          select: { id: true, name: true, at: true, partySize: true },
        },
      },
    });

    return NextResponse.json({ 
      success: true, 
      tables,
      maxTables: effectiveLimits(restaurant, plan).tables, // 0 = unlimited
      qrBaseUrl: restaurant?.qrBaseUrl ?? null,
      restaurantSlug: restaurant?.slug ?? null,
    });
  } catch (error) {
    console.error("[GET_TABLES]", error);
    return NextResponse.json({ error: "Server error", code: "TBL-015" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized", code: "TBL-016" }, { status: 401 });
    }
    if (!isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this.", code: "TBL-017" }, { status: 403 });

    const body = await request.json();
    const { number, capacity, nfcId, posX, posY, posW, posH } = body;

    if (!number) return NextResponse.json({ error: "Table number required", code: "TBL-018" }, { status: 400 });

    // Get restaurant plan info
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: session.restaurantId },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found", code: "TBL-019" }, { status: 404 });
    }

    // Get plan details
    const plan = await prisma.platformPlan.findUnique({
      where: { id: restaurant.plan },
    });

    const maxTables = effectiveLimits(restaurant, plan).tables; // 0 = unlimited

    // Count existing tables
    const existingCount = await prisma.table.count({
      where: { restaurantId: session.restaurantId },
    });

    if (!withinLimit(existingCount, maxTables)) {
      return NextResponse.json({ error: `You have reached your plan limit of ${maxTables} tables. Upgrade your plan to add more.`, code: "TBL-020" }, { status: 403 });
    }

    const table = await prisma.table.create({
      data: {
        restaurantId: session.restaurantId,
        number,
        capacity: capacity ?? 4,
        nfcId: nfcId ?? null,
        posX: posX ?? 1,
        posY: posY ?? 1,
        posW: posW ?? 2,
        posH: posH ?? 2,
      },
    });

    return NextResponse.json({ success: true, table });
  } catch (error) {
    console.error("[POST_TABLE]", error);
    return NextResponse.json({ error: "Server error", code: "TBL-021" }, { status: 500 });
  }
}
