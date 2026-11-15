import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { menuItemData } from "@/lib/menuItem";
import { attachLibrary } from "@/lib/ingredientLibrary";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

export async function POST(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "MNU-021" }, { status: 401 });
    if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "MNU-022" }, { status: 403 });

    const body = await request.json();
    const data = menuItemData(body, false);
    if (!data.name || !data.categoryId) return NextResponse.json({ error: "Name and category are required", code: "MNU-023" }, { status: 400 });

    // every ingredient name joins the restaurant's library (typed once), and the dish links to it
    if (typeof data.ingredients === "string") data.ingredients = await attachLibrary(session.restaurantId, data.ingredients);

    const category = await prisma.category.findFirst({ where: { id: data.categoryId as string, restaurantId: session.restaurantId } });
    if (!category) return NextResponse.json({ error: "Invalid category", code: "MNU-024" }, { status: 403 });

    if (data.stationId && !(await prisma.station.findFirst({ where: { id: data.stationId as string, restaurantId: session.restaurantId } }))) return NextResponse.json({ error: "Invalid station", code: "MNU-025" }, { status: 403 });

    const last = await prisma.menuItem.findFirst({ where: { categoryId: category.id }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    const item = await prisma.menuItem.create({
      data: { ...data, available: data.available ?? true, sortOrder: (last?.sortOrder ?? 0) + 1 } as never,
    });
    return NextResponse.json({ success: true, item });
  } catch (error) {
    console.error("[POST_MENU_ITEM]", error);
    return NextResponse.json({ error: "Server error", code: "MNU-026" }, { status: 500 });
  }
}
