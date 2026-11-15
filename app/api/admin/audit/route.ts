import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { isOwnerSession } from "@/lib/roles";

/** The journal of money and access events for this restaurant, newest first. Read-only: nobody can edit or delete entries. */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "AUD-001" }, { status: 401 });
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Forbidden", code: "AUD-002" }, { status: 403 });
  const prefix = (request.nextUrl.searchParams.get("kind") ?? "").replace(/[^a-z.]/g, "").slice(0, 20);
  const rows = await prisma.auditLog.findMany({ where: { restaurantId: session.restaurantId, ...(prefix ? { action: { startsWith: prefix } } : {}) }, orderBy: { createdAt: "desc" }, take: 300 });
  return NextResponse.json({ entries: rows });
}
