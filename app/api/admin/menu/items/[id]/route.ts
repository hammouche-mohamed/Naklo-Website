import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { menuItemData } from "@/lib/menuItem";
import { attachLibrary } from "@/lib/ingredientLibrary";

export const runtime = "nodejs";
const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function own(id: string, restaurantId: string) {
  const item = await prisma.menuItem.findUnique({ where: { id }, include: { category: true } });
  return item && item.category.restaurantId === restaurantId ? item : null;
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    const existing = await own(id, session.restaurantId);
    if (!existing) return NextResponse.json({ error: "Item not found" }, { status: 404 });

    const body = await request.json();
    const isOwner = OWNER_ROLES.includes(session.selectedRole || session.role);
    // Kitchen / floor stations may only toggle availability or portion stock
    const data = isOwner
      ? menuItemData(body, true)
      : menuItemData(Object.fromEntries(Object.entries(body).filter(([k]) => k === "available" || k === "stock")), true);

    if (isOwner && typeof data.ingredients === "string") data.ingredients = await attachLibrary(session.restaurantId, data.ingredients);

    if (data.categoryId) {
      const cat = await prisma.category.findFirst({ where: { id: data.categoryId as string, restaurantId: session.restaurantId } });
      if (!cat) return NextResponse.json({ error: "Invalid category" }, { status: 403 });
    }

    if (data.stationId && !(await prisma.station.findFirst({ where: { id: data.stationId as string, restaurantId: session.restaurantId } }))) return NextResponse.json({ error: "Invalid station" }, { status: 403 });

    const updated = await prisma.menuItem.update({ where: { id }, data: data as never });

    const s = data.stock as number | null | undefined;
    if (typeof s === "number" && s <= 3 && (existing.stock === null || existing.stock > 3)) {
      await createNotification({
        restaurantId: session.restaurantId,
        type: "low_stock",
        title: "Low Stock Alert",
        description: `${existing.name} — ${s} left`,
      });
    }
    return NextResponse.json({ success: true, item: updated });
  } catch (error) {
    console.error("[PATCH_MENU_ITEM]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const { id } = await params;
    if (!(await own(id, session.restaurantId))) return NextResponse.json({ error: "Item not found" }, { status: 404 });

    // Order lines keep their name/price snapshot; detach them so history survives
    await prisma.$transaction([
      prisma.orderItem.updateMany({ where: { menuItemId: id }, data: { menuItemId: null } }),
      prisma.menuItem.delete({ where: { id } }),
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_MENU_ITEM]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
