import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get restaurant plan info
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: session.restaurantId },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    // Get plan details
    const plan = await prisma.platformPlan.findUnique({
      where: { id: restaurant.plan },
    });

    const tables = await prisma.table.findMany({
      where: { restaurantId: session.restaurantId },
      orderBy: { number: "asc" },
      include: {
        orders: {
          where: { status: { in: ["new", "preparing", "ready"] } },
        },
      },
    });

    return NextResponse.json({ 
      success: true, 
      tables,
      maxTables: plan?.maxTables ?? 10,
      qrBaseUrl: restaurant?.qrBaseUrl ?? null,
      restaurantSlug: restaurant?.slug ?? null,
    });
  } catch (error) {
    console.error("[GET_TABLES]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { number, capacity, nfcId, posX, posY, posW, posH } = body;

    if (!number) return NextResponse.json({ error: "Table number required" }, { status: 400 });

    // Get restaurant plan info
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: session.restaurantId },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    // Get plan details
    const plan = await prisma.platformPlan.findUnique({
      where: { id: restaurant.plan },
    });

    const maxTables = plan?.maxTables ?? 10;

    // Count existing tables
    const existingCount = await prisma.table.count({
      where: { restaurantId: session.restaurantId },
    });

    if (existingCount >= maxTables) {
      return NextResponse.json({ 
        error: `You have reached your plan limit of ${maxTables} tables. Upgrade your plan to add more.` 
      }, { status: 403 });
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
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
