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
    const { name, price, description, image, categoryId, available, stock } = body;

    if (!name || price == null || !categoryId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Verify category belongs to this restaurant
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category || category.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Invalid category" }, { status: 403 });
    }

    const item = await prisma.menuItem.create({
      data: {
        name,
        price,
        description,
        image,
        categoryId,
        available: available ?? true,
        stock: stock ?? null,
      },
    });

    return NextResponse.json({ success: true, item });
  } catch (error) {
    console.error("[POST_MENU_ITEM]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
