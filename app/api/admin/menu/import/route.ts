import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/**
 * Bulk import: { rows: [{ category, name, price, description? }] } (max 300).
 * Missing categories are created at the end; a dish that already exists in its category is skipped. Nothing is deleted or replaced.
 */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "MNU-009" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "MNU-010" }, { status: 403 });
  const rid = session.restaurantId;
  const b = await request.json().catch(() => ({}));
  const rows = (Array.isArray(b.rows) ? b.rows : []).slice(0, 300) as Record<string, unknown>[];
  if (!rows.length) return NextResponse.json({ error: "Nothing to import.", code: "MNU-011" }, { status: 400 });

  const cats = new Map((await prisma.category.findMany({ where: { restaurantId: rid } })).map((c) => [c.name.toLowerCase(), c]));
  let created = 0, skipped = 0, newCats = 0;
  let nextCatOrder = (await prisma.category.aggregate({ where: { restaurantId: rid }, _max: { sortOrder: true } }))._max.sortOrder ?? 0;

  for (const r of rows) {
    const catName = clip(r.category, 80), name = clip(r.name, 120);
    const price = Math.round(Number(r.price));
    if (!catName || !name || !Number.isFinite(price) || price < 0 || price > 10_000_000) {
      skipped++;
      continue;
    }
    let cat = cats.get(catName.toLowerCase());
    if (!cat) {
      cat = await prisma.category.create({ data: { restaurantId: rid, name: catName, sortOrder: ++nextCatOrder } });
      cats.set(catName.toLowerCase(), cat);
      newCats++;
    }
    if (await prisma.menuItem.findFirst({ where: { categoryId: cat.id, name }, select: { id: true } })) {
      skipped++;
      continue;
    }
    const last = await prisma.menuItem.aggregate({ where: { categoryId: cat.id }, _max: { sortOrder: true } });
    await prisma.menuItem.create({ data: { categoryId: cat.id, name, price, description: clip(r.description, 600) || null, available: true, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
    created++;
  }
  return NextResponse.json({ success: true, created, skipped, categoriesCreated: newCats });
}
