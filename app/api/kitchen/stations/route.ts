import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

/** Station list for the kitchen screen (read only). */
export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "KIT-016" }, { status: 401 });
  const stations = await prisma.station.findMany({ where: { restaurantId: session.restaurantId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } });
  return NextResponse.json({ stations });
}
