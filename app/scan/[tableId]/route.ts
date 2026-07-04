import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tableId: string }> }
) {
  const tableId = (await params).tableId;

  const url = request.nextUrl.clone();
  url.pathname = "/menu";

  const response = NextResponse.redirect(url);

  if (tableId === "takeaway") {
    response.cookies.set({
      name: "naklo_order_type",
      value: "takeaway",
      path: "/",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 4,
    });
    // Remove table cookie
    response.cookies.delete("naklo_table_id");
  } else {
    response.cookies.set({
      name: "naklo_table_id",
      value: tableId,
      path: "/",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 4,
    });
    response.cookies.set({
      name: "naklo_order_type",
      value: "dine-in",
      path: "/",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 4,
    });

    // Update table status to occupied on scan
    try {
      await prisma.table.update({
        where: { id: tableId },
        data: { status: "occupied" },
      });
    } catch (err) {
      console.error("[SCAN_TABLE_ERROR]", err);
    }
  }

  return response;
}
