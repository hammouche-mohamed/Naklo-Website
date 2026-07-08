import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing || existing.restaurantId !== session.restaurantId) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.inventoryItem.update({ where: { id }, data: { stock: body.stock ?? existing.stock } });
  return NextResponse.json({ success: true, item: updated });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing || existing.restaurantId !== session.restaurantId) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.inventoryItem.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
