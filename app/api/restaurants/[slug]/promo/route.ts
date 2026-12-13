import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { bestPromo, codeExists } from "@/lib/promotions";
import { rateLimit, clientIp } from "@/lib/rateLimit";

/**
 * Preview of a promo code for the guest's cart. Purely informative: the real discount is
 * recomputed from the menu when the order is placed.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await rateLimit(`promo:${clientIp(request.headers)}`, 30, 10 * 60_000))) return NextResponse.json({ error: "Too many attempts", code: "RST-005" }, { status: 429 });
  const body = await request.json().catch(() => ({}));
  const code = typeof body.code === "string" ? body.code.trim().slice(0, 30) : "";
  const lines: { id?: string; qty?: number; unitPrice?: number }[] = Array.isArray(body.lines) ? body.lines.slice(0, 60) : [];
  const restaurant = await prisma.restaurant.findUnique({ where: { slug }, select: { id: true } });
  if (!restaurant || !code) return NextResponse.json({ valid: false });

  const promos = await prisma.promotion.findMany({ where: { restaurantId: restaurant.id, active: true } });
  if (!codeExists(promos, code)) {
    if (!(await rateLimit(`promo-fail:${restaurant.id}`, 40, 10 * 60_000))) return NextResponse.json({ error: "Too many attempts", code: "RST-006" }, { status: 429 });
    return NextResponse.json({ valid: false });
  }

  const dishes = await prisma.menuItem.findMany({ where: { id: { in: lines.map((l) => String(l.id ?? "")) }, category: { restaurantId: restaurant.id } }, select: { id: true, categoryId: true, price: true } });
  const byId = new Map(dishes.map((d) => [d.id, d]));
  let discount = 0;
  const names = new Set<string>();
  for (const l of lines) {
    const d = byId.get(String(l.id ?? ""));
    if (!d) continue;
    const unit = Math.max(d.price, Math.min(Number(l.unitPrice) || d.price, d.price * 5));
    const { promo, amount } = bestPromo(promos, d, unit, code);
    if (promo && amount > 0) {
      discount += amount * Math.max(1, Math.min(99, Math.round(Number(l.qty) || 1)));
      names.add(promo.name);
    }
  }
  return NextResponse.json({ valid: true, applies: discount > 0, discount, label: [...names].join(", ") });
}
