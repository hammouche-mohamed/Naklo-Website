import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getValidatedSession } from "@/lib/auth";
import { isLive } from "@/lib/promotions";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "PRM-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "PRM-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/** Validate and normalise a promotion payload. Returns a Prisma-ready object or an error message. */
async function clean(body: Record<string, unknown>, restaurantId: string, partial: boolean) {
  const d: Record<string, unknown> = {};
  const has = (k: string) => k in body;
  if (!partial || has("name")) {
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
    if (!name) return { error: "Name required" };
    d.name = name;
  }
  if (!partial || has("kind")) d.kind = body.kind === "fixed" ? "fixed" : "percent";
  if (!partial || has("value")) {
    const v = Math.round(Number(body.value));
    const kind = (d.kind as string) ?? (body.kind === "fixed" ? "fixed" : "percent");
    if (!(v >= 1) || (kind === "percent" && v > 100)) return { error: kind === "percent" ? "A percentage must be between 1 and 100" : "Enter an amount in DA" };
    d.value = v;
  }
  if (!partial || has("scope")) {
    const scope = ["all", "category", "dish"].includes(String(body.scope)) ? String(body.scope) : "all";
    d.scope = scope;
    d.categoryId = null;
    d.menuItemId = null;
    if (scope === "category") {
      const c = await prisma.category.findFirst({ where: { id: String(body.categoryId ?? ""), restaurantId } });
      if (!c) return { error: "Choose a category" };
      d.categoryId = c.id;
    }
    if (scope === "dish") {
      const m = await prisma.menuItem.findFirst({ where: { id: String(body.menuItemId ?? ""), category: { restaurantId } } });
      if (!m) return { error: "Choose a dish" };
      d.menuItemId = m.id;
    }
  }
  if (has("code")) {
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase().replace(/\s+/g, "").slice(0, 30) : "";
    d.code = code || null;
  }
  for (const k of ["startsAt", "endsAt"] as const) {
    if (has(k)) {
      const raw = body[k];
      if (!raw) d[k] = null;
      else {
        const dt = new Date(String(raw));
        if (Number.isNaN(dt.getTime())) return { error: "Invalid date" };
        d[k] = dt;
      }
    }
  }
  if (has("days")) {
    const days = Array.isArray(body.days) ? [...new Set(body.days.map(Number).filter((n) => n >= 0 && n <= 6))] : [];
    d.days = days.length && days.length < 7 ? JSON.stringify(days) : null;
  }
  if (has("fromTime") || has("toTime")) {
    const f = typeof body.fromTime === "string" && HHMM.test(body.fromTime) ? body.fromTime : null;
    const t = typeof body.toTime === "string" && HHMM.test(body.toTime) ? body.toTime : null;
    if ((f && !t) || (!f && t)) return { error: "Give both the start and end time of the happy hour" };
    d.fromTime = f;
    d.toTime = t;
  }
  if (has("active")) d.active = !!body.active;
  return { data: d };
}

export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const [promos, cats, dishes] = await Promise.all([
    prisma.promotion.findMany({ where: { restaurantId: g.restaurantId }, orderBy: { createdAt: "desc" } }),
    prisma.category.findMany({ where: { restaurantId: g.restaurantId }, select: { id: true, name: true }, orderBy: { sortOrder: "asc" } }),
    prisma.menuItem.findMany({ where: { category: { restaurantId: g.restaurantId } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const now = new Date();
  return NextResponse.json({
    promotions: promos.map((p) => ({
      ...p,
      status: !p.active ? "off" : p.endsAt && now > p.endsAt ? "expired" : p.startsAt && now < p.startsAt ? "scheduled" : isLive(p, now) ? "live" : "waiting", // waiting = valid period, outside its days/hours
    })),
    categories: cats,
    dishes,
  });
}

export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const c = await clean(await request.json().catch(() => ({})), g.restaurantId, false);
  if (c.error) return NextResponse.json({ error: c.error, code: "PRM-005" }, { status: 400 });
  const promo = await prisma.promotion.create({ data: { restaurantId: g.restaurantId, ...(c.data as object) } as never });
  await audit(g.restaurantId, { name: "Owner", role: "OWNER" as const }, "promo.create", `${promo.name} (${promo.kind} ${promo.value}${promo.code ? ", code" : ""})`, promo.id);
  return NextResponse.json({ success: true, promotion: promo });
}

export async function PATCH(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const body = await request.json().catch(() => ({}));
  const id = String(body.id ?? "");
  if (!(await prisma.promotion.findFirst({ where: { id, restaurantId: g.restaurantId } }))) return NextResponse.json({ error: "Not found", code: "PRM-003" }, { status: 404 });
  const c = await clean(body, g.restaurantId, true);
  if (c.error) return NextResponse.json({ error: c.error, code: "PRM-006" }, { status: 400 });
  const promo = await prisma.promotion.update({ where: { id }, data: c.data as never });
  await audit(g.restaurantId, { name: "Owner", role: "OWNER" as const }, "promo.update", `${promo.name} (${promo.kind} ${promo.value}, ${promo.active ? "on" : "off"})`, promo.id);
  return NextResponse.json({ success: true, promotion: promo });
}

export async function DELETE(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const r = await prisma.promotion.deleteMany({ where: { id: request.nextUrl.searchParams.get("id") ?? "", restaurantId: g.restaurantId } });
  if (r.count) await audit(g.restaurantId, { name: "Owner", role: "OWNER" as const }, "promo.delete", "promotion deleted", request.nextUrl.searchParams.get("id"));
  return r.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found", code: "PRM-004" }, { status: 404 });
}
