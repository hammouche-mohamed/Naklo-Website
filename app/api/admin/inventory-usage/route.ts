import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const usages = await prisma.inventoryUsage.findMany({ where: { menuItem: { category: { restaurantId: session.restaurantId } } }, include: { menuItem: true, inventoryItem: true } });
  return NextResponse.json({ success: true, usages });
}

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const { menuItemId, inventoryItemId, qtyPerItem } = body;
  if (!menuItemId || !inventoryItemId) return NextResponse.json({ error: "Missing ids" }, { status: 400 });

  // Basic ownership checks
  const menuItem = await prisma.menuItem.findUnique({ where: { id: menuItemId }, include: { category: true } });
  const inv = await prisma.inventoryItem.findUnique({ where: { id: inventoryItemId } });
  if (!menuItem || !inv || menuItem.category.restaurantId !== session.restaurantId || inv.restaurantId !== session.restaurantId) {
    return NextResponse.json({ error: "Invalid mapping or not found" }, { status: 404 });
  }

  const created = await prisma.inventoryUsage.create({ data: { menuItemId, inventoryItemId, qtyPerItem: qtyPerItem ?? 1 } });
  return NextResponse.json({ success: true, usage: created });
}
