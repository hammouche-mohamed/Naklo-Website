import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { audit, actorOf } from "@/lib/audit";
import { planTableLimit, onTableCount } from "@/lib/tableActive";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/** The owner switches a table that came back in grey (after an upgrade) ON again, as long as the plan has room. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "TBL-028" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Only management can do this.", code: "TBL-029" }, { status: 403 });
  const { id } = await params;
  const table = await prisma.table.findUnique({ where: { id } });
  if (!table || table.restaurantId !== session.restaurantId) return NextResponse.json({ error: "Table not found", code: "TBL-030" }, { status: 404 });
  if (table.activation !== "off") return NextResponse.json({ error: "This table is not waiting to be switched on.", code: "TBL-031" }, { status: 409 });
  const limit = await planTableLimit(session.restaurantId);
  if (limit > 0 && (await onTableCount(session.restaurantId)) >= limit) {
    return NextResponse.json({ error: `Your plan allows ${limit} active tables and you already use them. Upgrade your plan to switch this one on.`, code: "TBL-032" }, { status: 403 });
  }
  const done = await prisma.table.updateMany({ where: { id, activation: "off" }, data: { activation: "on" } });
  if (!done.count) return NextResponse.json({ error: "This table is not waiting to be switched on.", code: "TBL-031" }, { status: 409 });
  await audit(session.restaurantId, actorOf(session), "table.activate", `table ${table.number} switched on`, id);
  return NextResponse.json({ success: true });
}
