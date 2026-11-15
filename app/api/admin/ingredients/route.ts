import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { renameInDishes, syncLibrary } from "@/lib/ingredientLibrary";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "ING-001" }, { status: 401 }) };
  // the menu editor reads the list to suggest names; only the owner changes it
  return { restaurantId: session.restaurantId, owner: OWNER_ROLES.includes(session.selectedRole || session.role) };
}
const clean = (v: unknown, n = 60) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

/** The restaurant's ingredient library, with how many dishes use each. Dishes' ingredients not yet in it are added first. */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (!g.owner) return NextResponse.json({ error: "Forbidden", code: "ING-002" }, { status: 403 });
  const usage = await syncLibrary(g.restaurantId!);
  const rows = await prisma.ingredient.findMany({ where: { restaurantId: g.restaurantId }, orderBy: { name: "asc" } });
  return NextResponse.json({ ingredients: rows.map((r) => ({ id: r.id, name: r.name, nameAr: r.nameAr, nameEn: r.nameEn, usedIn: usage.get(r.id) ?? 0 })) });
}

export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (!g.owner) return NextResponse.json({ error: "Forbidden", code: "ING-003" }, { status: 403 });
  const b = await request.json().catch(() => ({}));
  const name = clean(b.name);
  if (!name) return NextResponse.json({ error: "Name is required", code: "ING-004" }, { status: 400 });
  if (await prisma.ingredient.findFirst({ where: { restaurantId: g.restaurantId, name } })) return NextResponse.json({ error: "This ingredient already exists.", code: "ING-005", exists: true }, { status: 409 });
  const row = await prisma.ingredient.create({ data: { restaurantId: g.restaurantId!, name, nameAr: clean(b.nameAr), nameEn: clean(b.nameEn) } });
  return NextResponse.json({ success: true, ingredient: row });
}

/** Rename / translate. A new base name flows into every dish that uses it. */
export async function PATCH(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (!g.owner) return NextResponse.json({ error: "Forbidden", code: "ING-006" }, { status: 403 });
  const b = await request.json().catch(() => ({}));
  const row = await prisma.ingredient.findFirst({ where: { id: String(b.id ?? ""), restaurantId: g.restaurantId } });
  if (!row) return NextResponse.json({ error: "Not found", code: "ING-007" }, { status: 404 });
  const data: Record<string, string | null> = {};
  if ("name" in b) {
    const name = clean(b.name);
    if (!name) return NextResponse.json({ error: "Name is required", code: "ING-008" }, { status: 400 });
    const clash = await prisma.ingredient.findFirst({ where: { restaurantId: g.restaurantId, name, NOT: { id: row.id } } });
    if (clash) return NextResponse.json({ error: "This ingredient already exists.", code: "ING-009", exists: true }, { status: 409 });
    data.name = name;
  }
  if ("nameAr" in b) data.nameAr = clean(b.nameAr);
  if ("nameEn" in b) data.nameEn = clean(b.nameEn);
  const updated = await prisma.ingredient.update({ where: { id: row.id }, data });
  if (data.name && data.name !== row.name) await renameInDishes(g.restaurantId!, row.id, data.name);
  return NextResponse.json({ success: true, ingredient: updated });
}

/** Only an ingredient no dish uses can be deleted. */
export async function DELETE(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (!g.owner) return NextResponse.json({ error: "Forbidden", code: "ING-010" }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id") ?? "";
  const row = await prisma.ingredient.findFirst({ where: { id, restaurantId: g.restaurantId } });
  if (!row) return NextResponse.json({ error: "Not found", code: "ING-011" }, { status: 404 });
  const usage = await syncLibrary(g.restaurantId!);
  const n = usage.get(id) ?? 0;
  if (n > 0) return NextResponse.json({ error: `Used in ${n} dish(es). Remove it from them first.`, code: "ING-012", usedIn: n }, { status: 409 });
  await prisma.ingredient.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
