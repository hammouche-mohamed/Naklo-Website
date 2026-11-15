import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest, write: boolean) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "STN-001" }, { status: 401 }) };
  if (write && !OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "STN-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/** Kitchen stations (grill, cold, bar...). Only used when the owner switches the module on. */
export async function GET(request: NextRequest) {
  const g = await guard(request, true);
  if (g.error) return g.error;
  const stations = await prisma.station.findMany({ where: { restaurantId: g.restaurantId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { items: true } } } });
  return NextResponse.json({ stations: stations.map((s) => ({ id: s.id, name: s.name, dishes: s._count.items })) });
}

export async function POST(request: NextRequest) {
  const g = await guard(request, true);
  if (g.error) return g.error;
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 40) : "";
  if (!name) return NextResponse.json({ error: "Name required", code: "STN-003" }, { status: 400 });
  if (await prisma.station.findFirst({ where: { restaurantId: g.restaurantId, name } })) return NextResponse.json({ error: "A station with this name already exists", code: "STN-004" }, { status: 400 });
  const last = await prisma.station.findFirst({ where: { restaurantId: g.restaurantId }, orderBy: { sortOrder: "desc" } });
  const s = await prisma.station.create({ data: { restaurantId: g.restaurantId, name, sortOrder: (last?.sortOrder ?? 0) + 1 } });
  return NextResponse.json({ success: true, station: { id: s.id, name: s.name } });
}

export async function PATCH(request: NextRequest) {
  const g = await guard(request, true);
  if (g.error) return g.error;
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 40) : "";
  if (!name) return NextResponse.json({ error: "Name required", code: "STN-005" }, { status: 400 });
  const r = await prisma.station.updateMany({ where: { id: String(body.id ?? ""), restaurantId: g.restaurantId }, data: { name } });
  return r.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found", code: "STN-006" }, { status: 404 });
}

export async function DELETE(request: NextRequest) {
  const g = await guard(request, true);
  if (g.error) return g.error;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const r = await prisma.station.deleteMany({ where: { id, restaurantId: g.restaurantId } }); // dishes become unassigned (SetNull)
  return r.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found", code: "STN-007" }, { status: 404 });
}
