/**
 * Dish ingredients, stored as JSON on MenuItem.ingredients.
 *  - required: always in the dish, the guest cannot remove it
 *  - default : in the dish, ticked by default, the guest may untick it
 *  - extra   : not in the dish, the guest adds it (optionally for a price)
 */
export type IngredientKind = "required" | "default" | "extra";
export interface Ingredient {
  name: string;
  kind: IngredientKind;
  price: number;
  /** library link, and the translations/availability the guest menu adds from it */
  ingredientId?: string;
  nameAr?: string;
  nameEn?: string;
  available?: boolean;
}

/** The name to show a guest in their language (falls back to the base name). */
export function ingredientLabel(i: { name: string; nameAr?: string | null; nameEn?: string | null }, lang: "fr" | "en" | "ar"): string {
  if (lang === "ar") return i.nameAr || i.name;
  if (lang === "en") return i.nameEn || i.name;
  return i.name;
}

export const INGREDIENT_KINDS: IngredientKind[] = ["required", "default", "extra"];

/** Tolerant reader: also accepts the old shapes (plain strings, or {name} without a kind). */
export function parseIngredients(raw: string | null | undefined): Ingredient[] {
  let list: unknown;
  try {
    list = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const out: Ingredient[] = [];
  for (const x of list) {
    const o = (typeof x === "string" ? { name: x } : x) as { name?: unknown; kind?: unknown; price?: unknown; ingredientId?: unknown; nameAr?: unknown; nameEn?: unknown; available?: unknown } | null;
    const name = typeof o?.name === "string" ? o.name.trim() : "";
    if (!name) continue;
    const kind = INGREDIENT_KINDS.includes(o?.kind as IngredientKind) ? (o?.kind as IngredientKind) : "default";
    const price = kind === "extra" ? Math.max(0, Math.round(Number(o?.price) || 0)) : 0;
    const extra: Partial<Ingredient> = {};
    if (typeof o?.ingredientId === "string") extra.ingredientId = o.ingredientId;
    if (typeof o?.nameAr === "string" && o.nameAr) extra.nameAr = o.nameAr;
    if (typeof o?.nameEn === "string" && o.nameEn) extra.nameEn = o.nameEn;
    if (typeof o?.available === "boolean") extra.available = o.available;
    out.push({ name, kind, price, ...extra });
  }
  return out;
}
