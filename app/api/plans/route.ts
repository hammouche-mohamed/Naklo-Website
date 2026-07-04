import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const plans = await prisma.platformPlan.findMany({
      orderBy: { priceDzd: "asc" },
    });
    return NextResponse.json({ plans });
  } catch (error) {
    console.error("[GET_PLANS]", error);
    return NextResponse.json({ error: "Failed to fetch plans" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await request.json();
    if (!id) {
      return NextResponse.json({ error: "Plan ID is required" }, { status: 400 });
    }

    // Do not block deletion. Deleting a plan is permitted even if restaurants are currently assigned to it,
    // in order to allow migrating them afterwards. They will still appear in filters.
    await prisma.platformPlan.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("[DELETE_PLAN]", error);
    return NextResponse.json(
      { error: error?.message ?? "Failed to delete plan" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, priceDzd, priceSemiAnnual, priceYearly, description, features, tags, popular } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Plan name is required" }, { status: 400 });
    }

    const baseId = name.trim().toUpperCase().replace(/\s+/g, "_");
    let id = baseId;
    const existing = await prisma.platformPlan.findUnique({ where: { id } });
    if (existing) {
      const count = await prisma.platformPlan.count({
        where: { id: { startsWith: baseId } },
      });
      id = `${baseId}_${count + 1}`;
    }

    const featuresJson = Array.isArray(features)
      ? JSON.stringify(features.map((f: any) =>
          typeof f === "string" ? { text: f, included: true } : f
        ))
      : typeof features === "string" && features.trim()
      ? features.trim()
      : "[]";

    const tagsJson = Array.isArray(tags)
      ? JSON.stringify(tags.map((t: any) => typeof t === "string" ? t.trim() : t).filter(Boolean))
      : typeof tags === "string" && tags.trim()
      ? JSON.stringify(tags.split(",").map((t: string) => t.trim()).filter(Boolean))
      : null;

    const monthly = Number(priceDzd) || 0;

    const created = await prisma.platformPlan.create({
      data: {
        id,
        name: name.trim(),
        priceDzd: monthly,
        priceSemiAnnual: priceSemiAnnual !== undefined ? Number(priceSemiAnnual) : Math.round(monthly * 6 * 0.9),
        priceYearly: priceYearly !== undefined ? Number(priceYearly) : Math.round(monthly * 12 * 0.8),
        description: description?.trim() || "Custom plan tier",
        // @ts-ignore - TypeScript will recognize 'tags' after Prisma migration
        tags: tagsJson,
        popular: Boolean(popular),
        features: featuresJson,
      },
    });

    return NextResponse.json({ success: true, plan: created });
  } catch (error: any) {
    console.error("[POST_PLAN]", error);
    return NextResponse.json(
      { error: error?.message ?? "Failed to create plan" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id, priceDzd, priceSemiAnnual, priceYearly, name, description, features, tags, popular } = body;

    if (!id) {
      return NextResponse.json({ error: "Plan ID is required" }, { status: 400 });
    }

    let featuresJson: string | undefined;
    if (features !== undefined) {
      if (Array.isArray(features)) {
        featuresJson = JSON.stringify(
          features.map((f: any) =>
            typeof f === "string" ? { text: f, included: true } : f
          )
        );
      } else if (typeof features === "string") {
        const lines = features.split("\n").map((s: string) => s.trim()).filter(Boolean);
        featuresJson = JSON.stringify(lines.map((t: string) => ({ text: t, included: true })));
      }
    }

    let tagsJson: string | undefined;
    if (tags !== undefined) {
      if (Array.isArray(tags)) {
        tagsJson = JSON.stringify(tags.map((t: any) => typeof t === "string" ? t.trim() : t).filter(Boolean));
      } else if (typeof tags === "string") {
        const tagList = tags.split(",").map((t: string) => t.trim()).filter(Boolean);
        tagsJson = tagList.length > 0 ? JSON.stringify(tagList) : undefined;
      }
    }

    const updated = await prisma.platformPlan.update({
      where: { id },
      data: {
        ...(priceDzd !== undefined ? { priceDzd: Number(priceDzd) } : {}),
        ...(priceSemiAnnual !== undefined ? { priceSemiAnnual: Number(priceSemiAnnual) } : {}),
        ...(priceYearly !== undefined ? { priceYearly: Number(priceYearly) } : {}),
        ...(name ? { name: name.trim() } : {}),
        ...(description !== undefined ? { description: description?.trim() || null } : {}),
        ...(tagsJson !== undefined ? { tags: tagsJson } : {}),
        ...(popular !== undefined ? { popular: Boolean(popular) } : {}),
        ...(featuresJson !== undefined ? { features: featuresJson } : {}),
      },
    });

    return NextResponse.json({ success: true, plan: updated });
  } catch (error: any) {
    console.error("[PATCH_PLAN]", error);
    return NextResponse.json(
      { error: error?.message ?? "Failed to update plan" },
      { status: 500 }
    );
  }
}
