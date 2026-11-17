/** Pure till maths, safe to import from the browser (no database). */
export type DiscountKind = "percent" | "amount";

/** How much a discount takes off a subtotal (never more than the subtotal). */
export function discountAmount(subtotal: number, d: { kind: DiscountKind; value: number }): number {
  const v = Math.max(0, Math.round(d.value));
  const raw = d.kind === "percent" ? Math.round((subtotal * Math.min(100, v)) / 100) : v;
  return Math.min(subtotal, raw);
}
