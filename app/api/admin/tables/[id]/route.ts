import { parkKey } from "@/lib/qrPool";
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
      return NextResponse.json({ error: "Unauthorized", code: "TBL-001" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, capacity, number } = body;
    // staff run the floor (status); the layout (number, seats) is management's. Values are checked, not trusted.
    if (status !== undefined && !["available", "occupied", "reserved", "cleaning"].includes(status)) return NextResponse.json({ error: "Invalid status", code: "TBL-002" }, { status: 400 });
    if ((capacity !== undefined || number !== undefined) && !isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this.", code: "TBL-003" }, { status: 403 });
    if (capacity !== undefined && !(Number.isInteger(capacity) && capacity >= 1 && capacity <= 60)) return NextResponse.json({ error: "Invalid seats", code: "TBL-004" }, { status: 400 });
    if (number !== undefined && !(typeof number === "string" && number.trim() && number.trim().length <= 12)) return NextResponse.json({ error: "Invalid table number", code: "TBL-005" }, { status: 400 });

    const table = await prisma.table.findUnique({
      where: { id },
    });

    if (!table || table.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Table not found", code: "TBL-006" }, { status: 404 });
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
    return NextResponse.json({ error: "Server error", code: "TBL-007" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized", code: "TBL-008" }, { status: 401 });
    }
    if (!isOwnerSession(session)) return NextResponse.json({ error: "Only management can do this.", code: "TBL-009" }, { status: 403 });

    const { id } = await params;

    const table = await prisma.table.findUnique({
      where: { id },
    });

    if (!table || table.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Table not found", code: "TBL-010" }, { status: 404 });
    }

    const open = await prisma.order.count({ where: { tableId: id, status: { in: ["new", "preparing", "ready"] } } });
    if (open > 0) {
      return NextResponse.json({ error: "This table still has open orders.", code: "TBL-011" }, { status: 409 });
    }

    // Keep order history: detach past orders, then delete the table
    await prisma.$transaction([
      prisma.order.updateMany({ where: { tableId: id }, data: { tableId: null } }),
      prisma.table.delete({ where: { id } }),
    ]);
    // its QR / NFC code is not lost: it waits for the restaurant's next new table, so the stand or card we issued stays valid
    await parkKey(table).catch(() => {});

    await audit(session.restaurantId, actorOf(session), "table.delete", `table ${table?.number ?? id} deleted`, id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_TABLE]", error);
    return NextResponse.json({ error: "Server error", code: "TBL-012" }, { status: 500 });
  }
}
