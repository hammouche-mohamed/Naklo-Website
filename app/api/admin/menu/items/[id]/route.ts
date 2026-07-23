import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

// Increase body size limit for base64 image payloads (up to 10 MB)
export const maxDuration = 30;
export const runtime = "nodejs";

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

    const updateData: any = {
      name: body.name,
      price: body.price,
      description: body.description,
      image: body.image,
      categoryId: body.categoryId,
      available: body.available,
      stock: body.stock,
      ingredients: body.ingredients !== undefined
        ? (Array.isArray(body.ingredients) ? JSON.stringify(body.ingredients) : body.ingredients)
        : undefined,
      extras: body.extras !== undefined
        ? (Array.isArray(body.extras) ? JSON.stringify(body.extras) : body.extras)
        : undefined,
      sizes: body.sizes !== undefined
        ? (Array.isArray(body.sizes) ? JSON.stringify(body.sizes) : body.sizes)
        : undefined,
      tags: body.tags !== undefined
        ? (Array.isArray(body.tags) ? JSON.stringify(body.tags) : body.tags)
        : undefined,
    };

    const updated = await prisma.menuItem.update({
      where: { id },
      data: updateData,
    });

    if (
      body.stock !== undefined &&
      body.stock !== null &&
      body.stock <= 3 &&
      (existing.stock === null || existing.stock === undefined || existing.stock > 3)
    ) {
      await createNotification({
        restaurantId: session.restaurantId,
        type: "low_stock",
        title: "Low Stock Alert",
        description: `${existing.name} — ${body.stock} portion${body.stock !== 1 ? "s" : ""} left`,
      });
    }

    return NextResponse.json({ success: true, item: updated });
  } catch (error: any) {
    console.error("[PATCH_MENU_ITEM]", error?.message ?? error);
    return NextResponse.json({ error: error?.message ?? "Server error" }, { status: 500 });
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
