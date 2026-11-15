import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { actorOf, audit } from "@/lib/audit";
import { getValidatedSession } from "@/lib/auth";
import { parsePack, type PackLine } from "@/lib/packs";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "PCK-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "PCK-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId, session };
}

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Validate a pack payload; returns Prisma-ready data or an error message. */
async function clean(body: Record<string, unknown>, restaurantId: string, partial: boolean) {
  const d: Record<string, unknown> = {};
  const has = (k: string) => k in body;
  if (!partial || has("name")) {
    const name = text(body.name, 120);
    if (!name) return { error: "Name required" };
    d.name = name;
  }
  if (has("nameAr")) d.nameAr = text(body.nameAr, 120);
  if (has("nameEn")) d.nameEn = text(body.nameEn, 120);
  if (has("description")) d.description = text(body.description, 600);
  if (has("image")) d.image = text(body.image, 2_000_000);
  if (has("available")) d.available = !!body.available;
  if (has("stationId")) {
    const sid = text(body.stationId, 40);
    if (sid && !(await prisma.station.findFirst({ where: { id: sid, restaurantId } }))) return { error: "Invalid station" };
    d.stationId = sid;
  }
  if (!partial || has("price")) {
    const price = Math.round(Number(body.price));
    if (!(price >= 0) || price > 10_000_000) return { error: "Enter the pack price in DA" };
    d.price = price;
  }
  if (!partial || has("items")) {
    const wanted = Array.isArray(body.items) ? (body.items as PackLine[]) : [];
    const merged = new Map<string, number>();
    for (const l of wanted) {
      const id = String(l?.id ?? "");
      if (!id) continue;
      merged.set(id, Math.min(20, (merged.get(id) ?? 0) + Math.max(1, Math.round(Number(l.qty) || 1))));
    }
    if (merged.size === 0) return { error: "Add at least one dish to the pack" };
    if (merged.size > 30) return { error: "A pack can hold up to 30 different dishes" };
    // only real, ordinary dishes of this restaurant (a pack cannot contain a pack)
    const dishes = await prisma.menuItem.findMany({ where: { id: { in: [...merged.keys()] }, category: { restaurantId } }, select: { id: true, packItems: true } });
    if (dishes.length !== merged.size || dishes.some((x) => x.packItems)) return { error: "A dish in this pack is not valid" };
    d.packItems = JSON.stringify([...merged].map(([id, qty]) => ({ id, qty })));
  }
  if (has("categoryId") || !partial) {
    const cid = text(body.categoryId, 40);
    if (cid) {
      if (!(await prisma.category.findFirst({ where: { id: cid, restaurantId } }))) return { error: "Invalid category" };
      d.categoryId = cid;
    } else if (!partial) {
      // no category chosen: keep packs together in a "Packs" section, created on first use
      let cat = await prisma.category.findFirst({ where: { restaurantId, name: "Packs" } });
      if (!cat) {
        const last = await prisma.category.findFirst({ where: { restaurantId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
        cat = await prisma.category.create({ data: { restaurantId, name: "Packs", nameAr: "باقات", nameEn: "Packs", sortOrder: (last?.sortOrder ?? 0) + 1 } });
      }
      d.categoryId = cat.id;
    }
  }
  return { data: d };
}

export async function GET(request: NextRequest) {
  const g = await guard(request);
  if ("error" in g) return g.error;
  const [items, categories, stations] = await Promise.all([
    prisma.menuItem.findMany({ where: { category: { restaurantId: g.restaurantId } }, orderBy: [{ categoryId: "asc" }, { sortOrder: "asc" }] }),
    prisma.category.findMany({ where: { restaurantId: g.restaurantId }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.station.findMany({ where: { restaurantId: g.restaurantId }, select: { id: true, name: true } }).catch(() => []),
  ]);
  const price = new Map(items.map((i) => [i.id, i]));
  const packs = items
    .filter((i) => i.packItems)
    .map((i) => {
      const lines = parsePack(i.packItems).map((l) => ({ ...l, name: price.get(l.id)?.name ?? "", price: price.get(l.id)?.price ?? 0 }));
      return { id: i.id, name: i.name, nameAr: i.nameAr, nameEn: i.nameEn, description: i.description, price: i.price, image: i.image, available: i.available, categoryId: i.categoryId, stationId: i.stationId, items: lines };
    });
  const dishes = items.filter((i) => !i.packItems).map((i) => ({ id: i.id, name: i.name, price: i.price, categoryId: i.categoryId, available: i.available }));
  return NextResponse.json({ packs, dishes, categories, stations });
}

export async function POST(request: NextRequest) {
  const g = await guard(request);
  if ("error" in g) return g.error;
  const body = await request.json().catch(() => ({}));
  const c = await clean(body, g.restaurantId, false);
  if ("error" in c) return NextResponse.json({ error: c.error, code: "PCK-005" }, { status: 400 });
  const last = await prisma.menuItem.findFirst({ where: { categoryId: c.data.categoryId as string }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const pack = await prisma.menuItem.create({ data: { available: true, ...c.data, sortOrder: (last?.sortOrder ?? 0) + 1 } as never });
  await audit(g.restaurantId, actorOf(g.session), "pack.create", String(c.data.name));
  return NextResponse.json({ success: true, id: pack.id });
}

export async function PATCH(request: NextRequest) {
  const g = await guard(request);
  if ("error" in g) return g.error;
  const body = await request.json().catch(() => ({}));
  const id = String(body.id ?? "");
  const existing = await prisma.menuItem.findFirst({ where: { id, category: { restaurantId: g.restaurantId }, packItems: { not: null } } });
  if (!existing) return NextResponse.json({ error: "Pack not found", code: "PCK-003" }, { status: 404 });
  const c = await clean(body, g.restaurantId, true);
  if ("error" in c) return NextResponse.json({ error: c.error, code: "PCK-006" }, { status: 400 });
  await prisma.menuItem.update({ where: { id }, data: c.data as never });
  await audit(g.restaurantId, actorOf(g.session), "pack.update", existing.name);
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest) {
  const g = await guard(request);
  if ("error" in g) return g.error;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const existing = await prisma.menuItem.findFirst({ where: { id, category: { restaurantId: g.restaurantId }, packItems: { not: null } } });
  if (!existing) return NextResponse.json({ error: "Pack not found", code: "PCK-004" }, { status: 404 });
  // order lines keep their name / price snapshot; detach them so history survives
  await prisma.$transaction([prisma.orderItem.updateMany({ where: { menuItemId: id }, data: { menuItemId: null } }), prisma.menuItem.delete({ where: { id } })]);
  await audit(g.restaurantId, actorOf(g.session), "pack.delete", existing.name);
  return NextResponse.json({ success: true });
}
