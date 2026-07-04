import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    // Verify item belongs to this restaurant
    const existing = await prisma.menuItem.findUnique({
      where: { id },
      include: { category: true },
    });

    if (!existing || existing.category.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const updated = await prisma.menuItem.update({
      where: { id },
      data: {
        name: body.name,
        price: body.price,
        description: body.description,
        image: body.image,
        categoryId: body.categoryId,
        available: body.available,
        stock: body.stock,
      },
    });

    return NextResponse.json({ success: true, item: updated });
  } catch (error) {
    console.error("[PATCH_MENU_ITEM]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.menuItem.findUnique({
      where: { id },
      include: { category: true },
    });

    if (!existing || existing.category.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    await prisma.menuItem.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_MENU_ITEM]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
