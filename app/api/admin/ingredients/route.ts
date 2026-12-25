import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { renameInDishes, syncLibrary } from "@/lib/ingredientLibrary";
import { createNotification } from "@/lib/notifications";
import { audit, actorOf } from "@/lib/audit";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const STAFF_TOGGLE_ROLES = ["RESTAURANT_OWNER", "ADMIN", "KITCHEN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "ING-001" }, { status: 401 }) };
  const role = session.selectedRole || session.role;
  return { session, restaurantId: session.restaurantId, owner: OWNER_ROLES.includes(role), canToggle: STAFF_TOGGLE_ROLES.includes(role) };
}
const clean = (v: unknown, n = 60) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

/** The restaurant's ingredient library, with how many dishes use each and its availability. */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (!g.canToggle) return NextResponse.json({ error: "Forbidden", code: "ING-002" }, { status: 403 });
  const usage = await syncLibrary(g.restaurantId!);
  const rows = await prisma.ingredient.findMany({ where: { restaurantId: g.restaurantId }, orderBy: { name: "asc" } });
  return NextResponse.json({ ingredients: rows.map((r) => ({ id: r.id, name: r.name, nameAr: r.nameAr, nameEn: r.nameEn, available: r.available, usedIn: usage.get(r.id) ?? 0 })) });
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

/** Rename / translate (owner only), or toggle availability (owner & kitchen). */
export async function PATCH(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (!g.canToggle) return NextResponse.json({ error: "Forbidden", code: "ING-006" }, { status: 403 });
  const b = await request.json().catch(() => ({}));
  const row = await prisma.ingredient.findFirst({ where: { id: String(b.id ?? ""), restaurantId: g.restaurantId } });
  if (!row) return NextResponse.json({ error: "Not found", code: "ING-007" }, { status: 404 });
  const data: { name?: string; nameAr?: string | null; nameEn?: string | null; available?: boolean } = {};
  if (typeof b.available === "boolean") data.available = b.available;
  if (g.owner) {
    if ("name" in b) {
      const name = clean(b.name);
      if (!name) return NextResponse.json({ error: "Name is required", code: "ING-008" }, { status: 400 });
      const clash = await prisma.ingredient.findFirst({ where: { restaurantId: g.restaurantId, name, NOT: { id: row.id } } });
      if (clash) return NextResponse.json({ error: "This ingredient already exists.", code: "ING-009", exists: true }, { status: 409 });
      data.name = name;
    }
    if ("nameAr" in b) data.nameAr = clean(b.nameAr);
    if ("nameEn" in b) data.nameEn = clean(b.nameEn);
  }
  const updated = await prisma.ingredient.update({ where: { id: row.id }, data });
  if (data.name && data.name !== row.name) await renameInDishes(g.restaurantId!, row.id, data.name);
  if (typeof data.available === "boolean" && data.available !== row.available) {
    const actor = actorOf(g.session!);
    await createNotification({
      restaurantId: g.restaurantId!,
      type: "low_stock",
      recipientRole: "OWNER",
      title: data.available ? `Ingredient available: ${updated.name}` : `Ingredient unavailable: ${updated.name}`,
      description: `${actor.name} (${actor.role}) marked "${updated.name}" as ${data.available ? "available" : "unavailable"}.`,
    });
    await audit(g.restaurantId!, actor, "ingredient.availability", `${updated.name}: ${row.available ? "available" : "unavailable"} -> ${data.available ? "available" : "unavailable"}`, updated.id);
  }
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
