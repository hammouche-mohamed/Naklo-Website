import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, capacity, number } = body;

    const table = await prisma.table.findUnique({
      where: { id },
    });

    if (!table || table.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const updated = await prisma.table.update({
      where: { id },
      data: {
        ...(status ? { status } : {}),
        ...(capacity !== undefined ? { capacity } : {}),
        ...(number !== undefined ? { number } : {}),
      },
    });

    if (status && status !== table.status) {
      if (status === "reserved") {
        await createNotification({
          restaurantId: session.restaurantId,
          type: "table_reserved",
          title: `Table ${updated.number} Reserved`,
          description: `Table has been marked as reserved`,
        });
      } else if (status === "available") {
        await createNotification({
          restaurantId: session.restaurantId,
          type: "table_freed",
          title: `Table ${updated.number} Available`,
          description: `Table is now available`,
        });
      } else if (status === "occupied") {
        await createNotification({
          restaurantId: session.restaurantId,
          type: "table_occupied",
          title: `Table ${updated.number} Occupied`,
          description: `Table is now occupied`,
        });
      }
    }

    return NextResponse.json({ success: true, table: updated });
  } catch (error) {
    console.error("[PATCH_TABLE]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const table = await prisma.table.findUnique({
      where: { id },
    });

    if (!table || table.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    await prisma.table.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_TABLE]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
