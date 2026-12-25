import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { isOwnerSession } from "@/lib/roles";

/** The journal of money and access events for this restaurant, newest first. Read-only: nobody can edit or delete entries. */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "AUD-001" }, { status: 401 });
  if (!isOwnerSession(session)) return NextResponse.json({ error: "Forbidden", code: "AUD-002" }, { status: 403 });
  const sp = request.nextUrl.searchParams;
  const prefix = (sp.get("kind") ?? "").replace(/[^a-z.]/g, "").slice(0, 20);
  const take = Math.max(1, Math.min(100, Number(sp.get("take")) || 15));
  const skip = Math.max(0, Number(sp.get("skip")) || 0);
  const where = { restaurantId: session.restaurantId, ...(prefix ? { action: { startsWith: prefix } } : {}) };
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take, skip }),
    prisma.auditLog.count({ where }),
  ]);
  return NextResponse.json({ entries: rows, total });
}
