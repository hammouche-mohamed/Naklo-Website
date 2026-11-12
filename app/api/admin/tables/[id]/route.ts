import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit, actorOf } from "@/lib/audit";
import { isOwnerSession } from "@/lib/roles";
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
    // staff run the floor (status); the layout (number, seats) is management's. Values are checked, not trusted.
    if (status !== undefined && !["available", "occupied", "reserved", "cleaning"].includes(status)) return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    if ((capacity !== undefined || number !== undefined) && !isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this." }, { status: 403 });
    if (capacity !== undefined && !(Number.isInteger(capacity) && capacity >= 1 && capacity <= 60)) return NextResponse.json({ error: "Invalid seats" }, { status: 400 });
    if (number !== undefined && !(typeof number === "string" && number.trim() && number.trim().length <= 12)) return NextResponse.json({ error: "Invalid table number" }, { status: 400 });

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
        ...(status === "available" ? { waiterId: null, reservedUntil: null } : {}),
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
    if (!isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this." }, { status: 403 });

    const { id } = await params;

    const table = await prisma.table.findUnique({
      where: { id },
    });

    if (!table || table.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const open = await prisma.order.count({ where: { tableId: id, status: { in: ["new", "preparing", "ready"] } } });
    if (open > 0) {
      return NextResponse.json({ error: "This table still has open orders." }, { status: 409 });
    }

    // Keep order history: detach past orders, then delete the table
    await prisma.$transaction([
      prisma.order.updateMany({ where: { tableId: id }, data: { tableId: null } }),
      prisma.table.delete({ where: { id } }),
    ]);

    await audit(session.restaurantId, actorOf(session), "table.delete", `table ${table?.number ?? id} deleted`, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_TABLE]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
