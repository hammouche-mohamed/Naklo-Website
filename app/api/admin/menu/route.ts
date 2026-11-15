import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized", code: "MNU-027" }, { status: 401 });
    }

    const categories = await prisma.category.findMany({
      where: { restaurantId: session.restaurantId },
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    return NextResponse.json({ success: true, categories });
  } catch (error) {
    console.error("[GET_ADMIN_MENU]", error);
    return NextResponse.json({ error: "Server error", code: "MNU-028" }, { status: 500 });
  }
}
