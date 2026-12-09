import type { PlatformPlan } from "@prisma/client";
import { planPrice } from "@/lib/subscription";

/** Features were stored as strings or {text, included}; normalise to included strings. */
export function planFeatures(raw: string | null | undefined): string[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    if (!Array.isArray(v)) return [];
    return v
      .map((f) => (typeof f === "string" ? f : f && f.included !== false ? String(f.text ?? "") : ""))
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function planTags(raw: string | null | undefined): string[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function publicPlan(p: PlatformPlan) {
  const promo = p.listPriceDzd != null && p.listPriceDzd > p.priceDzd;
  const total = (months: number) => ({ price: p.priceDzd * months, list: promo ? (p.listPriceDzd as number) * months : null });
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    popular: p.popular,
    maxTables: p.maxTables,
    maxWaiters: p.maxWaiters,
    priceDzd: p.priceDzd,
    listPriceDzd: promo ? p.listPriceDzd : null,
    features: planFeatures(p.features),
    tags: planTags(p.tags),
    prices: { quarter: planPrice(p, "quarter"), semi: planPrice(p, "semi"), yearly: planPrice(p, "yearly") },
    listPrices: { quarter: total(3).list, semi: total(6).list, yearly: total(12).list },
  };
}

/** The plan a free trial opens: the basic one (the cheapest paid plan). A bigger plan is bought from the Subscription page. */
export async function trialPlan() {
  const { prisma } = await import("@/lib/db");
  return (await prisma.platformPlan.findFirst({ where: { priceDzd: { gt: 0 } }, orderBy: { priceDzd: "asc" } })) ?? (await prisma.platformPlan.findFirst({ orderBy: { priceDzd: "asc" } }));
}

/** The three standard plans, created only when the platform has none (a fresh install). Prices are placeholders: set yours in the platform panel. */
export async function ensureDefaultPlans() {
  const { prisma } = await import("@/lib/db");
  if ((await prisma.platformPlan.count()) > 0) return;
  const f = (items: string[]) => JSON.stringify(items);
  await prisma.platformPlan.createMany({
    data: [
      { id: "SIMPLE", name: "Simple", description: "Pour un petit café ou un snack.", priceDzd: 1500, listPriceDzd: 3000, maxTables: 10, maxWaiters: 2, popular: false, tags: f([]), features: f(["Menu QR et commandes à table", "Écran cuisine", "Statistiques de base"]) },
      { id: "PLUS", name: "Plus", description: "Pour un restaurant qui grandit.", priceDzd: 2500, listPriceDzd: 4500, maxTables: 20, maxWaiters: 3, popular: false, tags: f([]), features: f(["Tout Simple", "Stock et ingrédients", "Promotions et réservations"]) },
      { id: "PRO", name: "Pro", description: "Tables et serveurs illimités, sans limite de croissance.", priceDzd: 3500, listPriceDzd: 7000, maxTables: 0, maxWaiters: 0, popular: true, tags: f(["Recommandé"]), features: f(["Tout Plus", "Tables et serveurs illimités", "Support prioritaire"]) },
    ],
  });
}
