import { NextRequest, NextResponse } from "next/server";
import { countTraffic } from "@/lib/accessLog";
import { prisma } from "@/lib/db";
import { withTranslations } from "@/lib/ingredientLibrary";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { subscriptionState } from "@/lib/subscription";
import { isLive, matchesDish, amountOff } from "@/lib/promotions";
import { parsePack } from "@/lib/packs";

/** Public guest menu for a restaurant (QR scan or share link). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    // generous (a whole dining room shares one Wi-Fi address), but a flood is still stopped
    if (!(await rateLimit(`menu:${clientIp(request.headers)}`, 400, 60_000))) return NextResponse.json({ error: "Too many requests", code: "RST-001" }, { status: 429 });
    const { slug } = await params;
    const tableId = request.nextUrl.searchParams.get("tableId");

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      include: {
        categories: {
          orderBy: { sortOrder: "asc" },
          include: {
            // Unavailable items are returned too so diners see them as "sold out"
            items: {
              orderBy: [{ available: "desc" }, { sortOrder: "asc" }],
              select: {
                id: true,
                name: true,
                nameAr: true,
                nameEn: true,
                description: true,
                price: true,
                image: true,
                available: true,
                badges: true,
                tags: true,
                ingredients: true,
                sizes: true,
                packItems: true,
              },
            },
          },
        },
        settings: { select: { openingHours: true, customFilters: true, brandColor: true, vatRate: true } },
      },
    });

    if (!restaurant) return NextResponse.json({ error: "Restaurant not found", code: "RST-002" }, { status: 404 });

    // Unpaid / suspended restaurants stop serving their public menu
    if (!subscriptionState(restaurant).canOperate) {
      return NextResponse.json({ error: "unavailable", code: "RST-003", restaurant: { name: restaurant.name } }, { status: 403 });
    }

    // Automatic offers running right now, shown on the dishes they apply to (code offers stay hidden until typed)
    countTraffic(restaurant.id, "menuViews");
    const promos = await prisma.promotion.findMany({ where: { restaurantId: restaurant.id, active: true } });
    const live = promos.filter((p) => isLive(p));
    const auto = live.filter((p) => !p.code);
    // ingredient names in Arabic / English and availability come from the restaurant's library
    const libRows = await prisma.ingredient.findMany({ where: { restaurantId: restaurant.id }, select: { id: true, nameAr: true, nameEn: true, available: true } });
    const lib = new Map(libRows.map((r) => [r.id, r]));
    const unavailableIds = new Set(libRows.filter((r) => !r.available).map((r) => r.id));
    const hasUnavailableRequired = (raw: string | null) => {
      try {
        const list = JSON.parse(raw ?? "[]");
        return Array.isArray(list) && list.some((e) => e && e.kind === "required" && e.ingredientId && unavailableIds.has(e.ingredientId));
      } catch {
        return false;
      }
    };
    // what is inside each pack, with names for the three languages
    const inside = new Map(restaurant.categories.flatMap((c) => c.items).map((i) => [i.id, i]));
    const packOf = (raw: string | null) =>
      parsePack(raw).flatMap((l) => {
        const d = inside.get(l.id);
        return d ? [{ qty: l.qty, name: d.name, nameAr: d.nameAr, nameEn: d.nameEn }] : [];
      });
    const categories = restaurant.categories.map((c) => ({
      ...c,
      items: c.items.map((it) => {
        let best: { name: string; kind: string; value: number; amount: number } | null = null;
        for (const p of auto) {
          if (!matchesDish(p, { id: it.id, categoryId: c.id })) continue;
          const a = amountOff(p, it.price);
          if (a > 0 && (!best || a > best.amount)) best = { name: p.name, kind: p.kind, value: p.value, amount: a };
        }
        const { packItems, ...rest } = it;
        const available = it.available && !hasUnavailableRequired(it.ingredients);
        return { ...rest, available, ingredients: withTranslations(it.ingredients, lib), promo: best, pack: packItems ? packOf(packItems) : null };
      }),
    }));

    const table = tableId
      ? await prisma.table.findFirst({ where: { id: tableId, restaurantId: restaurant.id }, select: { id: true, number: true, status: true } })
      : null;

    return NextResponse.json(
      {
        success: true,
        restaurant: {
          id: restaurant.id,
          name: restaurant.name,
          logo: restaurant.logo,
          coverPhoto: restaurant.coverPhoto,
          cuisine: restaurant.cuisine,
          address: restaurant.address,
          phone: restaurant.phone,
        },
        categories,
        hasCodePromos: live.some((p) => !!p.code),
        settings: restaurant.settings,
        table,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[GET_MENU]", error);
    return NextResponse.json({ error: "Server error", code: "RST-004" }, { status: 500 });
  }
}
