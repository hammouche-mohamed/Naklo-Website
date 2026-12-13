import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { platformAccess } from "@/lib/platformAccess";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { randomCode, tempPassword } from "@/lib/credentials";

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "restaurant"
  );
}

export async function GET(request: NextRequest) {
  const session = await platformAccess(request, "restaurants");
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "RMG-026" }, { status: 401 });
  const restaurants = await prisma.restaurant.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, slug: true, plan: true, active: true, subscriptionEndDate: true, createdAt: true },
  });
  return NextResponse.json({ success: true, restaurants });
}

/** Create a restaurant + owner account, optionally with a trial. Returns one-time credentials. */
export async function POST(request: NextRequest) {
  const session = await platformAccess(request, "restaurants_create");
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "RMG-027" }, { status: 401 });

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim().slice(0, 80);
    const ownerName = String(body.ownerName ?? "").trim().slice(0, 80);
    const ownerEmail = String(body.ownerEmail ?? "").trim().toLowerCase();
    const planId = String(body.planId ?? "");
    const trialDays = Math.max(0, Math.min(90, Math.round(Number(body.trialDays) || 0)));

    if (!name || !ownerName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
      return NextResponse.json({ error: "Name, owner name and a valid email are required.", code: "RMG-028" }, { status: 400 });
    }
    if (await prisma.user.findUnique({ where: { email: ownerEmail } })) {
      return NextResponse.json({ error: "This email already has an account.", code: "RMG-029" }, { status: 400 });
    }
    const plan = planId ? await prisma.platformPlan.findUnique({ where: { id: planId } }) : await prisma.platformPlan.findFirst({ orderBy: { priceDzd: "asc" } });
    if (!plan) return NextResponse.json({ error: "Create a plan first.", code: "RMG-030" }, { status: 400 });

    let slug = slugify(body.slug || name);
    if (await prisma.restaurant.findUnique({ where: { slug } })) slug = `${slug}-${randomBytes(2).toString("hex")}`;

    const password = tempPassword();
    const adminPassword = tempPassword();
    const now = new Date();
    const end = new Date(now.getTime() + trialDays * 86_400_000);

    const restaurant = await prisma.restaurant.create({
      data: {
        name,
        slug,
        plan: plan.id,
        subscriptionStatus: trialDays > 0 ? "ACTIVE" : "EXPIRED",
        subscriptionStartDate: now,
        subscriptionEndDate: end,
        isAccessDisabled: trialDays === 0,
        adminPassword: await bcrypt.hash(adminPassword, 10),
        accessTemp: true, // made by the team: the owner is asked to change the management password and the codes
        kitchenCode: randomCode(),
        waiterCode: randomCode(),
        users: { create: { email: ownerEmail, name: ownerName, passwordHash: await bcrypt.hash(password, 12), passwordTemp: true, role: "RESTAURANT_OWNER" } },
        settings: { create: { vatRate: 19, serviceCharge: 0, openingHours: "{}" } },
        subscriptionHistory: trialDays
          ? { create: { action: "TRIAL_STARTED", toTier: plan.id, startDate: now, endDate: end, notes: `${trialDays}-day trial` } }
          : undefined,
      },
    });

    return NextResponse.json({
      success: true,
      restaurant: { id: restaurant.id, slug: restaurant.slug, name: restaurant.name },
      credentials: { email: ownerEmail, password, adminPassword, kitchenCode: restaurant.kitchenCode, waiterCode: restaurant.waiterCode },
    });
  } catch (error) {
    console.error("[POST_RESTAURANT]", error);
    return NextResponse.json({ error: "Server error", code: "RMG-031" }, { status: 500 });
  }
}
