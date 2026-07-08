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

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get("id");

    if (!categoryId) {
      return NextResponse.json({ error: "Category ID is required" }, { status: 400 });
    }

    // Check if category exists and belongs to restaurant
    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        restaurantId: session.restaurantId,
      },
    });

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    // Prevent deleting "All" category
    if (category.name === "All") {
      return NextResponse.json({ error: "Cannot delete 'All' category" }, { status: 400 });
    }

    // Delete category (cascade will delete all items in this category)
    await prisma.category.delete({
      where: { id: categoryId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_CATEGORY]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
