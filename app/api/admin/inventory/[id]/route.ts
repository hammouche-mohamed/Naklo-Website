import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isOwnerSession } from "@/lib/roles";
import { getSessionFromRequest } from "@/lib/auth";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "INV-009" }, { status: 401 });

  const { id } = await params;
  const body = await request.json();

  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing || existing.restaurantId !== session.restaurantId) return NextResponse.json({ error: "Not found", code: "INV-010" }, { status: 404 });

  const data: { stock?: number | null; name?: string; unit?: string | null; lowThreshold?: number | null } = {};
  // `stock: null` means unlimited, so test for presence rather than truthiness
  if ("stock" in body) data.stock = body.stock === null ? null : Math.max(0, Math.round(Number(body.stock) || 0));
  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
  if ("unit" in body) data.unit = body.unit ? String(body.unit).trim() : null;
  if ("lowThreshold" in body) data.lowThreshold = body.lowThreshold === null ? null : Math.max(0, Math.round(Number(body.lowThreshold) || 0));

  const updated = await prisma.inventoryItem.update({ where: { id }, data });
  return NextResponse.json({ success: true, item: updated });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "INV-011" }, { status: 401 });
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this.", code: "INV-012" }, { status: 403 });
  const { id } = await params;
  const existing = await prisma.inventoryItem.findUnique({ where: { id } });
  if (!existing || existing.restaurantId !== session.restaurantId) return NextResponse.json({ error: "Not found", code: "INV-013" }, { status: 404 });
  await prisma.inventoryItem.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
