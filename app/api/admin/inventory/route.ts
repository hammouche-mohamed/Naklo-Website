import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isOwnerSession } from "@/lib/roles";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "INV-014" }, { status: 401 });

  const items = await prisma.inventoryItem.findMany({ where: { restaurantId: session.restaurantId }, orderBy: { name: "asc" } });
  return NextResponse.json({ success: true, items });
}

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session || !session.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "INV-015" }, { status: 401 });
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this.", code: "INV-016" }, { status: 403 });

  const body = await request.json();
  const { name, unit, stock, lowThreshold } = body;
  if (!name) return NextResponse.json({ error: "Name required", code: "INV-017" }, { status: 400 });

  const created = await prisma.inventoryItem.create({ data: { name, unit, stock, lowThreshold, restaurantId: session.restaurantId } });
  return NextResponse.json({ success: true, item: created });
}
