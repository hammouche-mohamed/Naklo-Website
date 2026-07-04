import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name } = await request.json();
    if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });

    const category = await prisma.category.create({
      data: {
        name,
        restaurantId: session.restaurantId,
      },
    });

    return NextResponse.json({ success: true, category });
  } catch (error) {
    console.error("[POST_CATEGORY]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
