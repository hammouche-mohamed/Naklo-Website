import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { addDays, dayKey } from "@/lib/reportRange";
import { parseIngredients } from "@/lib/ingredients";

/**
 * Today's prep list, forecast from past sales:
 *  - same weekday: the average of the last 4 same weekdays the restaurant was open;
 *  - otherwise (new restaurant): the average of its last 14 open days.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "KIT-014" }, { status: 401 });
    const restaurantId = session.restaurantId;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const since = addDays(today, -28);

    const orders = await prisma.order.findMany({
      where: { restaurantId, createdAt: { gte: since }, status: { not: "cancelled" } },
      select: { createdAt: true, items: { select: { menuItemId: true, name: true, qty: true } } },
    });
    const dishes = await prisma.menuItem.findMany({ where: { category: { restaurantId }, available: true }, select: { id: true, name: true, ingredients: true } });

    // per open day: quantity sold of each dish
    const perDay = new Map<string, Map<string, number>>();
    for (const o of orders) {
      const k = dayKey(o.createdAt);
      const m = perDay.get(k) ?? new Map<string, number>();
      for (const it of o.items) {
        const id = it.menuItemId ?? `name:${it.name.replace(/\s*\(.*\)\s*$/, "")}`;
        m.set(id, (m.get(id) ?? 0) + it.qty);
      }
      perDay.set(k, m);
    }
    const todayKey = dayKey(today);
    const pastDays = [...perDay.keys()].filter((k) => k !== todayKey);
    const wd = today.getDay();
    const sameDays = pastDays.filter((k) => new Date(`${k}T12:00:00`).getDay() === wd).sort().slice(-4);
    let basis: { kind: "weekday" | "recent" | "none"; days: number } = { kind: "none", days: 0 };
    let used: string[] = [];
    if (sameDays.length >= 1) {
      basis = { kind: "weekday", days: sameDays.length };
      used = sameDays;
    } else if (pastDays.length >= 1) {
      used = pastDays.sort().slice(-14);
      basis = { kind: "recent", days: used.length };
    }

    const soldToday = perDay.get(todayKey) ?? new Map<string, number>();
    const rows = dishes
      .map((d) => {
        const qs = used.map((k) => perDay.get(k)?.get(d.id) ?? 0);
        const avg = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : 0;
        return { id: d.id, name: d.name, expected: Math.round(avg), max: qs.length ? Math.max(...qs) : 0, soldToday: soldToday.get(d.id) ?? 0, ingredients: d.ingredients };
      })
      .filter((r) => r.expected > 0 || r.soldToday > 0)
      .sort((a, b) => b.expected - a.expected || a.name.localeCompare(b.name));

    // how many portions each (required or default) ingredient will be needed for
    const ing = new Map<string, number>();
    for (const r of rows) {
      for (const i of parseIngredients(r.ingredients)) {
        if (i.kind === "extra") continue;
        ing.set(i.name, (ing.get(i.name) ?? 0) + r.expected);
      }
    }

    return NextResponse.json({
      basis: { ...basis, weekday: wd },
      dishes: rows.map(({ ingredients: _i, ...r }) => r),
      ingredients: [...ing.entries()].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([name, portions]) => ({ name, portions })),
    });
  } catch (error) {
    console.error("[PREP_LIST]", error);
    return NextResponse.json({ error: "Server error", code: "KIT-015" }, { status: 500 });
  }
}
