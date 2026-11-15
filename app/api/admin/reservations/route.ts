import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

const STATUSES = ["booked", "arrived", "cancelled", "noshow"];
const clean = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) || null : null);
const phone = (v: unknown) => (typeof v === "string" ? v.replace(/[^\d+]/g, "").slice(0, 20) || null : null);

/** Reservation list for the waiters and the owner. ?from=YYYY-MM-DD&to=YYYY-MM-DD (default: today). */
export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "RSV-001" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const day = (v: string | null, fallback: Date) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : fallback);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const from = day(sp.get("from"), today);
  const to = new Date(day(sp.get("to"), from).getTime() + 86_400_000);
  const reservations = await prisma.reservation.findMany({
    where: { restaurantId: session.restaurantId, at: { gte: from, lt: to } },
    orderBy: { at: "asc" },
    include: { table: { select: { id: true, number: true } } },
  });
  return NextResponse.json({ reservations });
}

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "RSV-002" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const name = clean(b.name, 80);
  const at = new Date(b.at);
  if (!name || Number.isNaN(at.getTime())) return NextResponse.json({ error: "Name and date/time are required", code: "RSV-003" }, { status: 400 });
  let tableId: string | null = null;
  if (b.tableId) {
    const t = await prisma.table.findFirst({ where: { id: String(b.tableId), restaurantId: session.restaurantId } });
    if (!t) return NextResponse.json({ error: "Table not found", code: "RSV-004" }, { status: 404 });
    tableId = t.id;
  }
  const r = await prisma.reservation.create({
    data: {
      restaurantId: session.restaurantId,
      name,
      phone: phone(b.phone),
      partySize: Math.max(1, Math.min(50, Math.round(Number(b.partySize) || 2))),
      at,
      tableId,
      notes: clean(b.notes, 300),
    },
  });
  return NextResponse.json({ success: true, reservation: r });
}

export async function PATCH(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "RSV-005" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const cur = await prisma.reservation.findFirst({ where: { id: String(b.id ?? ""), restaurantId: session.restaurantId } });
  if (!cur) return NextResponse.json({ error: "Not found", code: "RSV-006" }, { status: 404 });
  const data: Record<string, unknown> = {};
  if (typeof b.name === "string" && b.name.trim()) data.name = b.name.trim().slice(0, 80);
  if (b.phone !== undefined) data.phone = phone(b.phone);
  if (b.partySize !== undefined) data.partySize = Math.max(1, Math.min(50, Math.round(Number(b.partySize) || 2)));
  if (b.at) {
    const at = new Date(b.at);
    if (!Number.isNaN(at.getTime())) data.at = at;
  }
  if (b.notes !== undefined) data.notes = clean(b.notes, 300);
  if (b.tableId !== undefined) {
    if (!b.tableId) data.tableId = null;
    else {
      const t = await prisma.table.findFirst({ where: { id: String(b.tableId), restaurantId: session.restaurantId } });
      if (!t) return NextResponse.json({ error: "Table not found", code: "RSV-007" }, { status: 404 });
      data.tableId = t.id;
    }
  }
  if (typeof b.status === "string" && STATUSES.includes(b.status)) {
    data.status = b.status;
    // the guests arrived and a table is set: seat them
    if (b.status === "arrived" && cur.tableId) {
      await prisma.table.update({ where: { id: cur.tableId }, data: { status: "occupied", waiterId: session.staffId ?? undefined } });
    }
  }
  const r = await prisma.reservation.update({ where: { id: cur.id }, data });
  return NextResponse.json({ success: true, reservation: r });
}

export async function DELETE(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "RSV-008" }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const cur = await prisma.reservation.findFirst({ where: { id, restaurantId: session.restaurantId } });
  if (!cur) return NextResponse.json({ error: "Not found", code: "RSV-009" }, { status: 404 });
  await prisma.reservation.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
