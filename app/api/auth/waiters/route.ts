import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

/** Waiter (or, with ?role=CASHIER, cashier) accounts of the signed-in restaurant (names only, never codes): shown on the "who are you?" screen. */
export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "AUT-022" }, { status: 401 });
  const accounts = await prisma.staffMember.findMany({
    where: { restaurantId: session.restaurantId, active: true, role: request.nextUrl.searchParams.get("role") === "CASHIER" ? "CASHIER" : "WAITER" },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  // a cashier role without personal accounts signs in with the shared till code (if the owner set one)
  const cashierRole = request.nextUrl.searchParams.get("role") === "CASHIER";
  const shared = cashierRole && accounts.length === 0 ? !!(await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { cashierCode: true } }))?.cashierCode?.trim() : false;
  return NextResponse.json({ accounts, shared });
}
