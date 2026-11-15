import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "MNU-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "MNU-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/**
 * Put a category at a position (1 = first). The ones from that position down shift by one, and the whole list
 * is renumbered 1..n, so the order is always clean.
 */
async function placeAt(restaurantId: string, id: string, position: number | null) {
  const all = await prisma.category.findMany({ where: { restaurantId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, sortOrder: true } });
  const rest = all.filter((c) => c.id !== id);
  const at = position === null ? rest.length : Math.max(0, Math.min(rest.length, position - 1));
  const ids = [...rest.slice(0, at).map((c) => c.id), id, ...rest.slice(at).map((c) => c.id)];
  const current = new Map(all.map((c) => [c.id, c.sortOrder]));
  await prisma.$transaction(ids.map((cid, i) => ({ cid, order: i + 1 })).filter((x) => current.get(x.cid) !== x.order).map((x) => prisma.category.update({ where: { id: x.cid }, data: { sortOrder: x.order } })));
}
const pos = (v: unknown) => (v === undefined || v === null || v === "" ? null : Math.max(1, Math.round(Number(v) || 1)));

const clean = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : null);

export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  try {
    const body = await request.json();
    const name = clean(body.name);
    if (!name) return NextResponse.json({ error: "Name is required", code: "MNU-003" }, { status: 400 });
    const last = await prisma.category.findFirst({ where: { restaurantId: g.restaurantId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    const category = await prisma.category.create({
      data: { name, nameAr: clean(body.nameAr), nameEn: clean(body.nameEn), restaurantId: g.restaurantId!, sortOrder: (last?.sortOrder ?? 0) + 1 },
    });
    // by default it goes last; with a position it slides in there and pushes the rest down
    await placeAt(g.restaurantId!, category.id, pos(body.position));
    return NextResponse.json({ success: true, category });
  } catch (error) {
    console.error("[POST_CATEGORY]", error);
    return NextResponse.json({ error: "Server error", code: "MNU-004" }, { status: 500 });
  }
}

/** Rename (name/nameAr/nameEn) or reorder: { id, ... } or { order: [id, id, …] } */
export async function PATCH(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  try {
    const body = await request.json();
    if (Array.isArray(body.order)) {
      const ids: string[] = body.order.map(String);
      const owned = await prisma.category.findMany({ where: { id: { in: ids }, restaurantId: g.restaurantId }, select: { id: true } });
      const ok = new Set(owned.map((c) => c.id));
      await prisma.$transaction(ids.filter((id) => ok.has(id)).map((id, i) => prisma.category.update({ where: { id }, data: { sortOrder: i } })));
      return NextResponse.json({ success: true });
    }
    const cat = await prisma.category.findFirst({ where: { id: String(body.id ?? ""), restaurantId: g.restaurantId } });
    if (!cat) return NextResponse.json({ error: "Category not found", code: "MNU-005" }, { status: 404 });
    const data: Record<string, string | null> = {};
    if ("name" in body && clean(body.name)) data.name = clean(body.name);
    if ("nameAr" in body) data.nameAr = clean(body.nameAr);
    if ("nameEn" in body) data.nameEn = clean(body.nameEn);
    const category = await prisma.category.update({ where: { id: cat.id }, data });
    if (pos(body.position) !== null) await placeAt(g.restaurantId!, cat.id, pos(body.position));
    return NextResponse.json({ success: true, category });
  } catch (error) {
    console.error("[PATCH_CATEGORY]", error);
    return NextResponse.json({ error: "Server error", code: "MNU-006" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  try {
    const id = request.nextUrl.searchParams.get("id") ?? "";
    const cat = await prisma.category.findFirst({ where: { id, restaurantId: g.restaurantId }, include: { items: { select: { id: true } } } });
    if (!cat) return NextResponse.json({ error: "Category not found", code: "MNU-007" }, { status: 404 });
    const itemIds = cat.items.map((i) => i.id);
    // Keep order history: detach order lines before the cascade removes the dishes
    await prisma.$transaction([
      prisma.orderItem.updateMany({ where: { menuItemId: { in: itemIds } }, data: { menuItemId: null } }),
      prisma.category.delete({ where: { id: cat.id } }),
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_CATEGORY]", error);
    return NextResponse.json({ error: "Server error", code: "MNU-008" }, { status: 500 });
  }
}
