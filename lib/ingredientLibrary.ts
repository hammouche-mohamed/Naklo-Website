import { prisma } from "@/lib/db";

/**
 * The ingredient library: each ingredient is typed and translated ONCE per restaurant, then picked on any dish.
 * Dishes still store the ingredient by name (orders match on it), plus an `ingredientId` link to the library.
 */
type Entry = { name: string; kind?: string; price?: number; ingredientId?: string; [k: string]: unknown };

function parse(raw: string | null | undefined): Entry[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is Entry => !!x && typeof x === "object" && typeof (x as Entry).name === "string") : [];
  } catch {
    return [];
  }
}

/** Find (case-insensitive) or create the library row for a name. */
async function ensure(restaurantId: string, name: string, cache: Map<string, string>) {
  const key = name.trim().toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;
  const found = await prisma.ingredient.findFirst({ where: { restaurantId, name: name.trim() } });
  const row = found ?? (await prisma.ingredient.create({ data: { restaurantId, name: name.trim().slice(0, 60) } }));
  cache.set(key, row.id);
  return row.id;
}

/** Called when a dish is saved: every ingredient name gets (or reuses) its library row, and the dish links to it. */
export async function attachLibrary(restaurantId: string, ingredientsJson: string | null | undefined): Promise<string | null> {
  if (!ingredientsJson) return null;
  const list = parse(ingredientsJson);
  if (!list.length) return null;
  const cache = new Map<string, string>();
  for (const e of list) e.ingredientId = await ensure(restaurantId, e.name, cache);
  return JSON.stringify(list);
}

/**
 * Make sure every ingredient already used by the restaurant's dishes is in the library (older dishes, first visit).
 * Returns how many dishes use each library ingredient.
 */
export async function syncLibrary(restaurantId: string): Promise<Map<string, number>> {
  const dishes = await prisma.menuItem.findMany({ where: { category: { restaurantId } }, select: { id: true, ingredients: true } });
  const cache = new Map<string, string>();
  const known = await prisma.ingredient.findMany({ where: { restaurantId }, select: { id: true, name: true } });
  known.forEach((k) => cache.set(k.name.toLowerCase(), k.id));
  const knownIds = new Set(known.map((k) => k.id));
  const usage = new Map<string, number>();

  for (const d of dishes) {
    const list = parse(d.ingredients);
    if (!list.length) continue;
    let changed = false;
    for (const e of list) {
      if (!e.ingredientId || !knownIds.has(e.ingredientId)) {
        e.ingredientId = await ensure(restaurantId, e.name, cache);
        knownIds.add(e.ingredientId);
        changed = true;
      }
    }
    if (changed) await prisma.menuItem.update({ where: { id: d.id }, data: { ingredients: JSON.stringify(list) } });
    for (const id of new Set(list.map((e) => e.ingredientId!))) usage.set(id, (usage.get(id) ?? 0) + 1);
  }
  return usage;
}

/** The library renamed an ingredient: every dish that uses it follows (orders match on the dish's own name). */
export async function renameInDishes(restaurantId: string, ingredientId: string, newName: string) {
  const dishes = await prisma.menuItem.findMany({ where: { category: { restaurantId }, ingredients: { contains: ingredientId } }, select: { id: true, ingredients: true } });
  for (const d of dishes) {
    const list = parse(d.ingredients);
    let changed = false;
    for (const e of list) {
      if (e.ingredientId === ingredientId && e.name !== newName) {
        e.name = newName;
        changed = true;
      }
    }
    if (changed) await prisma.menuItem.update({ where: { id: d.id }, data: { ingredients: JSON.stringify(list) } });
  }
}

/** For guests: add the Arabic / English names and availability from the library to each ingredient of a dish. */
export function withTranslations(ingredientsJson: string | null | undefined, lib: Map<string, { nameAr: string | null; nameEn: string | null; available?: boolean }>): string | null {
  if (!ingredientsJson) return ingredientsJson ?? null;
  const list = parse(ingredientsJson);
  if (!list.length) return ingredientsJson;
  for (const e of list) {
    const t = e.ingredientId ? lib.get(e.ingredientId) : undefined;
    if (t?.nameAr) e.nameAr = t.nameAr;
    if (t?.nameEn) e.nameEn = t.nameEn;
    if (typeof t?.available === "boolean") e.available = t.available;
  }
  return JSON.stringify(list);
}
