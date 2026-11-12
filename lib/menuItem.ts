/** Shared validation for menu item create/update payloads. */
type Json = Record<string, unknown>;

const str = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const arr = <T>(v: unknown, map: (x: unknown) => T | null, max = 30): string | null => {
  const list = Array.isArray(v) ? v : typeof v === "string" ? safeParse(v) : null;
  if (!Array.isArray(list)) return null;
  const out = list.map(map).filter((x): x is T => x !== null).slice(0, max);
  return out.length ? JSON.stringify(out) : null;
};
function safeParse(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
const money = (v: unknown) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 10_000_000) : 0;
};

export function menuItemData(body: Json, partial: boolean) {
  const d: Json = {};
  const has = (k: string) => k in body;
  if (!partial || has("name")) d.name = str(body.name, 120) ?? "";
  if (has("nameAr")) d.nameAr = str(body.nameAr, 120);
  if (has("nameEn")) d.nameEn = str(body.nameEn, 120);
  if (has("description")) d.description = str(body.description, 600);
  if (!partial || has("price")) d.price = money(body.price);
  if (has("image")) d.image = str(body.image, 2_000_000);
  if (has("categoryId")) d.categoryId = str(body.categoryId, 40);
  if (has("stationId")) d.stationId = str(body.stationId, 40);
  if (has("available")) d.available = !!body.available;
  if (has("stock")) d.stock = body.stock === null || body.stock === "" ? null : Math.max(0, Math.round(Number(body.stock) || 0));
  if (has("sizes")) d.sizes = arr(body.sizes, (x) => {
    const o = x as Json;
    const name = str(o?.name, 60);
    return name ? { name, extraPrice: money(o.extraPrice) } : null;
  });
  if (has("ingredients")) d.ingredients = arr(body.ingredients, (x) => {
    const o = (typeof x === "string" ? { name: x } : x) as Json;
    const name = str(o?.name, 60);
    if (!name) return null;
    const kind = o?.kind === "required" || o?.kind === "extra" ? o.kind : "default";
    return { name, kind, price: kind === "extra" ? money(o?.price) : 0 };
  }, 60);
  if (has("tags")) d.tags = arr(body.tags, (x) => str(x, 40));
  if (has("badges")) d.badges = arr(body.badges, (x) => str(x, 40), 3);
  return d;
}
