import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { publicPlan } from "@/lib/plans";

/** Public price list (landing page, subscription page). */
export async function GET() {
  try {
    const plans = await prisma.platformPlan.findMany({ orderBy: { priceDzd: "asc" } });
    return NextResponse.json({ plans: plans.map(publicPlan) });
  } catch (error) {
    console.error("[GET_PLANS]", error);
    return NextResponse.json({ error: "Failed to fetch plans", code: "PLN-001" }, { status: 500 });
  }
}

async function superAdmin() {
  const session = await getSession();
  return session?.role === "SUPER_ADMIN";
}

function planData(body: Record<string, unknown>) {
  const d: Record<string, unknown> = {};
  const int = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
  if (typeof body.name === "string" && body.name.trim()) d.name = body.name.trim().slice(0, 60);
  if ("description" in body) d.description = typeof body.description === "string" && body.description.trim() ? body.description.trim().slice(0, 300) : null;
  // two prices per month: the normal one, and an optional promo one. The promo is what restaurants pay; the normal one is shown crossed out.
  if ("normalPrice" in body) {
    const normal = int(body.normalPrice);
    const promo = body.promoPrice === null || body.promoPrice === "" || body.promoPrice === undefined ? 0 : int(body.promoPrice);
    if (promo > 0 && promo < normal) {
      d.priceDzd = promo;
      d.listPriceDzd = normal;
    } else {
      d.priceDzd = normal;
      d.listPriceDzd = null;
    }
  }
  if ("maxTables" in body) d.maxTables = int(body.maxTables); // 0 = unlimited
  if ("maxWaiters" in body) d.maxWaiters = int(body.maxWaiters); // 0 = unlimited
  if ("popular" in body) d.popular = !!body.popular;
  if ("customDomain" in body) d.customDomain = !!body.customDomain;
  const list = (v: unknown) =>
    JSON.stringify(
      (Array.isArray(v) ? v : typeof v === "string" ? v.split(/\n|,/) : [])
        .map((x) => String(typeof x === "object" && x ? (x as { text?: string }).text ?? "" : x).trim())
        .filter(Boolean)
        .slice(0, 20)
    );
  if ("features" in body) d.features = list(body.features);
  if ("tags" in body) d.tags = list(body.tags);
  return d;
}

export async function POST(request: NextRequest) {
  if (!(await superAdmin())) return NextResponse.json({ error: "Unauthorized", code: "PLN-002" }, { status: 401 });
  try {
    const body = await request.json();
    const data = planData(body);
    if (!data.name) return NextResponse.json({ error: "Plan name is required", code: "PLN-003" }, { status: 400 });
    let id = String(data.name).toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "PLAN";
    if (await prisma.platformPlan.findUnique({ where: { id } })) id = `${id}_${Date.now().toString(36).toUpperCase()}`;
    const plan = await prisma.platformPlan.create({ data: { id, features: "[]", ...data } as never });
    return NextResponse.json({ success: true, plan: publicPlan(plan) });
  } catch (error) {
    console.error("[POST_PLAN]", error);
    return NextResponse.json({ error: "Failed to create plan", code: "PLN-004" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await superAdmin())) return NextResponse.json({ error: "Unauthorized", code: "PLN-005" }, { status: 401 });
  try {
    const body = await request.json();
    if (!body.id) return NextResponse.json({ error: "Plan ID is required", code: "PLN-006" }, { status: 400 });
    const plan = await prisma.platformPlan.update({ where: { id: String(body.id) }, data: planData(body) as never });
    return NextResponse.json({ success: true, plan: publicPlan(plan) });
  } catch (error) {
    console.error("[PATCH_PLAN]", error);
    return NextResponse.json({ error: "Failed to update plan", code: "PLN-007" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await superAdmin())) return NextResponse.json({ error: "Unauthorized", code: "PLN-008" }, { status: 401 });
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: "Plan ID is required", code: "PLN-009" }, { status: 400 });
    const inUse = await prisma.restaurant.count({ where: { plan: String(id) } });
    if (inUse > 0) return NextResponse.json({ error: `${inUse} restaurant(s) are on this plan — move them first.`, code: "PLN-010" }, { status: 409 });
    await prisma.platformPlan.delete({ where: { id: String(id) } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_PLAN]", error);
    return NextResponse.json({ error: "Failed to delete plan", code: "PLN-011" }, { status: 500 });
  }
}
