import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

/** Waiter accounts of the signed-in restaurant (names only, never codes): shown on the "who are you?" screen. */
export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "AUT-022" }, { status: 401 });
  const accounts = await prisma.staffMember.findMany({
    where: { restaurantId: session.restaurantId, active: true, role: "WAITER" },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ accounts });
}
