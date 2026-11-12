/** Automatic offer attached to a dish by the menu API (the server decides the real price when ordering). */
export interface DishPromo {
  name: string;
  kind: "percent" | "fixed" | string;
  value: number;
  amount: number;
}

/** Price after an automatic offer. */
export function discounted(price: number, promo?: DishPromo | null): number {
  if (!promo) return price;
  const off = promo.kind === "fixed" ? promo.value : Math.round((price * Math.min(100, promo.value)) / 100);
  return Math.max(0, price - Math.min(price, off));
}
