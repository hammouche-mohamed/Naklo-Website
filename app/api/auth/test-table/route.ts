import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    let table = await prisma.table.findFirst({
      where: { restaurant: { slug: "dar-zitoun" } }
    });
    if (!table) {
      table = await prisma.table.findFirst();
    }
    return NextResponse.json({ tableId: table?.id || "fallback-table-id" });
  } catch (error) {
    return NextResponse.json({ error: "Failed to get test table" }, { status: 500 });
  }
}
