/**
 * Packs: a fixed-price bundle of dishes (kids menu, collab, duo...). A pack is stored as a normal menu item
 * (own name, photo, category, price) whose `packItems` lists the dishes it contains.
 */
export interface PackLine {
  id: string;
  qty: number;
}

export function parsePack(raw: string | null | undefined): PackLine[] {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .map((x) => ({ id: String(x?.id ?? ""), qty: Math.max(1, Math.min(20, Math.round(Number(x?.qty) || 1))) }))
      .filter((x) => x.id);
  } catch {
    return [];
  }
}
