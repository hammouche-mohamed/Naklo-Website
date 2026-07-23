import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const tableId = request.nextUrl.searchParams.get("tableId");

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      include: {
        categories: {
          orderBy: { sortOrder: "asc" },
          include: {
            items: {
              where: { available: true },
              orderBy: { sortOrder: "asc" },
            },
          },
        },
        settings: true,
      },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    let table = null;
    if (tableId) {
      table = await prisma.table.findUnique({
        where: { id: tableId },
        select: { id: true, number: true, status: true },
      });
    }

    return NextResponse.json({
      success: true,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        logo: restaurant.logo,
        coverPhoto: restaurant.coverPhoto,
        cuisine: restaurant.cuisine,
        address: restaurant.address,
        phone: restaurant.phone,
      },
      categories: restaurant.categories,
      settings: restaurant.settings,
      table,
    });
  } catch (error) {
    console.error("[GET_MENU]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
