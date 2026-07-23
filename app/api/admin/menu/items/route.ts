import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, price, description, image, categoryId, available, stock, ingredients, extras, sizes, tags } = body;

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
        ingredients: Array.isArray(ingredients) ? JSON.stringify(ingredients) : (ingredients || null),
        extras: Array.isArray(extras) ? JSON.stringify(extras) : (extras || null),
        sizes: Array.isArray(sizes) ? JSON.stringify(sizes) : (sizes || null),
        tags: Array.isArray(tags) ? JSON.stringify(tags) : (tags || null),
      },
    });

    return NextResponse.json({ success: true, item });
  } catch (error: any) {
    console.error("[POST_MENU_ITEM]", error?.message ?? error);
    return NextResponse.json({ error: error?.message ?? "Server error" }, { status: 500 });
  }
}
