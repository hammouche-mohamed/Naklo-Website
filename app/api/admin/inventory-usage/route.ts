import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isOwnerSession } from "@/lib/roles";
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
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this." }, { status: 403 });
  const body = await request.json();
  const { menuItemId, inventoryItemId, qtyPerItem } = body;
  if (!menuItemId || !inventoryItemId) return NextResponse.json({ error: "Missing ids" }, { status: 400 });

  // Basic ownership checks
  const menuItem = await prisma.menuItem.findUnique({ where: { id: menuItemId }, include: { category: true } });
  const inv = await prisma.inventoryItem.findUnique({ where: { id: inventoryItemId } });
  if (!menuItem || !inv || menuItem.category.restaurantId !== session.restaurantId || inv.restaurantId !== session.restaurantId) {
    return NextResponse.json({ error: "Invalid mapping or not found" }, { status: 404 });
  }

  const qty = Math.max(0.01, Math.min(1000, Number(qtyPerItem) || 1));
  // One link per (dish, stock item): update the quantity if it already exists
  const existing = await prisma.inventoryUsage.findFirst({ where: { menuItemId, inventoryItemId } });
  const usage = existing
    ? await prisma.inventoryUsage.update({ where: { id: existing.id }, data: { qtyPerItem: qty } })
    : await prisma.inventoryUsage.create({ data: { menuItemId, inventoryItemId, qtyPerItem: qty } });
  return NextResponse.json({ success: true, usage });
}

export async function DELETE(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this." }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const usage = await prisma.inventoryUsage.findUnique({ where: { id }, include: { inventoryItem: true } });
  if (!usage || usage.inventoryItem.restaurantId !== session.restaurantId) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.inventoryUsage.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
