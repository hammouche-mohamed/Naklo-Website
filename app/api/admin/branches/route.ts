import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { copyMedia } from "@/lib/media";
import { getValidatedSession } from "@/lib/auth";
import { subscriptionState } from "@/lib/subscription";
import { randomCode } from "@/lib/credentials";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "BRN-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "BRN-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "branch";

/** The branches of the signed-in business (a business with one address simply has one). */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const current = await prisma.restaurant.findUnique({ where: { id: g.restaurantId }, include: { organization: true } });
  if (!current) return NextResponse.json({ error: "Not found", code: "BRN-003" }, { status: 404 });
  const list = current.organizationId
    ? await prisma.restaurant.findMany({ where: { organizationId: current.organizationId }, orderBy: { createdAt: "asc" } })
    : [current];
  return NextResponse.json({
    organization: current.organization?.name ?? null,
    branches: list.map((r) => {
      const st = subscriptionState(r);
      return { id: r.id, name: r.name, slug: r.slug, plan: r.plan, state: st.state, daysLeft: st.daysLeft, canOperate: st.canOperate, isCurrent: r.id === current.id };
    }),
  });
}

/** Add a branch. It never gets a new free trial: it needs its own subscription to open. */
export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (!name) return NextResponse.json({ error: "Name required", code: "BRN-004" }, { status: 400 });

  const cur = await prisma.restaurant.findUnique({ where: { id: g.restaurantId }, include: { settings: true } });
  if (!cur) return NextResponse.json({ error: "Not found", code: "BRN-005" }, { status: 404 });

  // the first branch turns a single restaurant into a business; the trial counts as used
  let orgId = cur.organizationId;
  if (!orgId) {
    const org = await prisma.organization.create({ data: { name: cur.name, trialUsed: true } });
    orgId = org.id;
    await prisma.restaurant.update({ where: { id: cur.id }, data: { organizationId: org.id } });
  }

  let slug = slugify(name);
  for (let i = 2; await prisma.restaurant.findUnique({ where: { slug } }); i++) slug = `${slugify(name)}-${i}`;
  const uniqueCode = async (field: "kitchenCode" | "waiterCode") => {
    for (let i = 0; i < 20; i++) {
      const c = randomCode();
      if (!(await prisma.restaurant.findFirst({ where: { [field]: c } }))) return c;
    }
    return randomCode(8);
  };

  const branch = await prisma.restaurant.create({
    data: {
      name,
      slug,
      organizationId: orgId,
      plan: cur.plan,
      cuisine: cur.cuisine,
      adminPassword: cur.adminPassword, // same management password (hash), changeable per branch
      kitchenCode: await uniqueCode("kitchenCode"),
      waiterCode: await uniqueCode("waiterCode"),
      // no trial for a new branch: it starts expired until it is paid
      subscriptionStatus: "EXPIRED",
      subscriptionEndDate: new Date(Date.now() - 10 * 86_400_000), // past the grace period: not operating until paid
      isTrial: false,
      settings: { create: { vatRate: cur.settings?.vatRate ?? 19, serviceCharge: cur.settings?.serviceCharge ?? 0, openingHours: cur.settings?.openingHours ?? "{}", brandColor: cur.settings?.brandColor ?? null, customFilters: cur.settings?.customFilters ?? null } },
    },
  });

  if (body.copyMenu) {
    const cats = await prisma.category.findMany({ where: { restaurantId: cur.id }, orderBy: { sortOrder: "asc" }, include: { items: true } });
    for (const c of cats) {
      const nc = await prisma.category.create({ data: { restaurantId: branch.id, name: c.name, nameAr: c.nameAr, nameEn: c.nameEn, sortOrder: c.sortOrder } });
      for (const it of c.items) {
        await prisma.menuItem.create({
          data: { categoryId: nc.id, name: it.name, nameAr: it.nameAr, nameEn: it.nameEn, description: it.description, price: it.price, image: await copyMedia(it.image, branch.id), available: it.available, badges: it.badges, tags: it.tags, ingredients: it.ingredients, sizes: it.sizes, sortOrder: it.sortOrder },
        });
      }
    }
  }
  return NextResponse.json({ success: true, branch: { id: branch.id, name: branch.name, slug: branch.slug } });
}
