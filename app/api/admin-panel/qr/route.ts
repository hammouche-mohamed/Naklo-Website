import { NextRequest, NextResponse } from "next/server";
import { platformAccess } from "@/lib/platformAccess";
import { prisma } from "@/lib/db";
import { clean } from "@/lib/logFilters";
import { audit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { qrCodeProblem, qrKey } from "@/lib/tableQr";

/**
 * Table QR codes / NFC links, issued by the platform only (owners can print them, never change them).
 *   GET ?restaurantId=…   the restaurant's tables with their current link key.
 *   POST { tableId, code } give a table a new typed code: the link becomes /scan/<code> and the old link stops working.
 */
export async function GET(request: NextRequest) {
  if (!(await platformAccess(request, "qr"))) return NextResponse.json({ error: "Unauthorized", code: "QRI-001" }, { status: 401 });
  const restaurantId = clean(request.nextUrl.searchParams.get("restaurantId"), 40);
  if (!restaurantId) return NextResponse.json({ error: "Choose a restaurant.", code: "QRI-002" }, { status: 400 });
  const restaurant = await prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { id: true, name: true, slug: true } });
  if (!restaurant) return NextResponse.json({ error: "Restaurant not found.", code: "QRI-003" }, { status: 404 });
  const tables = await prisma.table.findMany({ where: { restaurantId }, select: { id: true, number: true, qrCode: true, activation: true }, orderBy: { number: "asc" } });
  tables.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  const spare = await prisma.spareQr.findMany({ where: { restaurantId }, orderBy: [{ issued: "desc" }, { priorityAt: "asc" }], select: { key: true, issued: true } });
  return NextResponse.json({ restaurant, spare, tables: tables.map((t) => ({ id: t.id, number: t.number, qrCode: t.qrCode, activation: t.activation, key: qrKey(t) })) });
}

export async function POST(request: NextRequest) {
  const session = await platformAccess(request, "qr");
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "QRI-004" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const code = clean(b.code, 80).toLowerCase();
  const table = await prisma.table.findUnique({ where: { id: String(b.tableId ?? "") }, select: { id: true, number: true, qrCode: true, restaurantId: true } });
  if (!table) return NextResponse.json({ error: "Table not found.", code: "QRI-005" }, { status: 404 });

  const bad = qrCodeProblem(code);
  if (bad === "format") return NextResponse.json({ error: "6 to 60 characters: lowercase letters, digits and hyphens (not at the start or end, no double hyphen).", code: "QRI-006" }, { status: 400 });
  if (bad === "reserved") return NextResponse.json({ error: "This code is reserved.", code: "QRI-007" }, { status: 400 });
  if (bad === "weak") return NextResponse.json({ error: "Too simple (someone could order for this table from home). Use at least 10 characters with 2 digits, 3 letters and 6 different characters; no character 4 times in a row and no run like 12345 or abcde.", code: "QRI-012" }, { status: 400 });
  if (code === qrKey(table)) return NextResponse.json({ error: "This table already uses this code.", code: "QRI-008" }, { status: 400 });
  // a code must not collide with another table's code, nor with any table id (ids are links too)
  const [byCode, byId, retired, waiting] = await Promise.all([prisma.table.findUnique({ where: { qrCode: code }, select: { id: true } }), prisma.table.findUnique({ where: { id: code }, select: { id: true } }), prisma.retiredQr.findUnique({ where: { key: code } }), prisma.spareQr.findUnique({ where: { key: code } })]);
  if (waiting) return NextResponse.json({ error: "This code belongs to a deleted table and is waiting for the restaurant's next new table. Choose another code.", code: "QRI-011" }, { status: 409 });
  if (retired) return NextResponse.json({ error: "This code was used before (a deleted or replaced table). A stand or card may still carry it, so it can never be reused. Choose another code.", code: "QRI-010" }, { status: 409 });
  if (byCode || byId) return NextResponse.json({ error: "This code is already used by another table.", code: "QRI-009" }, { status: 409 });

  const old = qrKey(table);
  try {
    await prisma.$transaction([
      prisma.retiredQr.upsert({ where: { key: old }, create: { key: old, restaurantId: table.restaurantId, reason: "replaced" }, update: {} }), // the replaced code is retired for good
      prisma.table.update({ where: { id: table.id }, data: { qrCode: code } }),
    ]);
  } catch {
    return NextResponse.json({ error: "This code is already used by another table.", code: "QRI-009" }, { status: 409 });
  }
  await audit(table.restaurantId, { name: session.name ?? "Naklo", role: "PLATFORM" }, "qr.reissue", `Table ${table.number}: ${old} -> ${code}`, table.id);
  await createNotification({
    restaurantId: table.restaurantId,
    type: "staff_announcement",
    title: "QR code remplacé · QR code replaced · تم استبدال رمز QR",
    description: `Le QR code de la table ${table.number} a été remplacé. L'ancien ne fonctionne plus : utilisez le nouveau support. / The QR code of table ${table.number} was replaced. The old one no longer works: use the new stand. / تم استبدال رمز QR للطاولة ${table.number}. القديم لم يعد يعمل: استعمل الحامل الجديد.`,
    recipientRole: "OWNER",
  }).catch(() => {});
  return NextResponse.json({ success: true, key: code });
}
