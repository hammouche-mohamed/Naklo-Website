import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { actorOf, audit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { effectiveLimits } from "@/lib/subscription";

/**
 * Extra tables / waiter accounts for ONE restaurant, added by hand by the platform admin (never by the owner).
 * The extras live on top of the restaurant's plan and stay while it renews that plan on time; a plan change or a lapsed
 * subscription clears them (see the invoice approval), and "back to default" clears them at once.
 */
async function load(id: string) {
  const r = await prisma.restaurant.findUnique({ where: { id }, include: { _count: { select: { tables: true } } } });
  if (!r) return null;
  const [plan, waiters] = await Promise.all([
    prisma.platformPlan.findUnique({ where: { id: r.plan } }),
    prisma.staffMember.count({ where: { restaurantId: id, role: { in: ["WAITER", "CASHIER"] }, active: true } }),
  ]);
  const eff = effectiveLimits(r, plan);
  return {
    r,
    body: {
      plan: plan ? { id: plan.id, name: plan.name, maxTables: plan.maxTables, maxWaiters: plan.maxWaiters } : null,
      extraTables: eff.extraTables,
      extraWaiters: eff.extraWaiters,
      effective: { tables: eff.tables, waiters: eff.waiters },
      usage: { tables: r._count.tables, waiters },
    },
  };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "RMG-011" }, { status: 401 });
  const out = await load((await params).id);
  return out ? NextResponse.json(out.body) : NextResponse.json({ error: "Not found", code: "RMG-012" }, { status: 404 });
}

/** { extraTables, extraWaiters } sets the extras (0 to 500 each); { reset: true } goes back to the plan's own limits. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "RMG-013" }, { status: 401 });
  const { id } = await params;
  const cur = await load(id);
  if (!cur) return NextResponse.json({ error: "Restaurant not found", code: "RMG-014" }, { status: 404 });
  const b = await request.json().catch(() => ({}));
  const plan = cur.body.plan;
  const tell = (description: string) =>
    createNotification({ restaurantId: id, type: "staff_announcement", title: "Limites de votre offre modifiées par l'équipe Naklo", description, recipientRole: "OWNER" }).catch(() => {});

  if (b.reset === true) {
    await prisma.restaurant.update({ where: { id }, data: { extraTables: 0, extraWaiters: 0, extrasPlan: null } });
    await audit(id, actorOf(session), "limits.reset", `extras removed (were +${cur.body.extraTables} tables, +${cur.body.extraWaiters} waiters)`);
    await tell("Les limites de votre offre sont revenues à leurs valeurs par défaut.");
    return NextResponse.json({ success: true, ...(await load(id))!.body });
  }

  if (!plan) return NextResponse.json({ error: "This restaurant has no plan.", code: "RMG-015" }, { status: 400 });
  if (plan.maxTables === 0 && plan.maxWaiters === 0) return NextResponse.json({ error: "This plan is already unlimited.", code: "RMG-016" }, { status: 400 });
  const num = (v: unknown) => Math.min(500, Math.max(0, Math.round(Number(v) || 0)));
  const extraTables = plan.maxTables > 0 ? num(b.extraTables) : 0;
  const extraWaiters = plan.maxWaiters > 0 ? num(b.extraWaiters) : 0;
  await prisma.restaurant.update({
    where: { id },
    data: extraTables || extraWaiters ? { extraTables, extraWaiters, extrasPlan: plan.id } : { extraTables: 0, extraWaiters: 0, extrasPlan: null },
  });
  await audit(id, actorOf(session), "limits.extra", `+${extraTables} tables, +${extraWaiters} waiters on ${plan.id}`);
  await tell(`Votre offre ${plan.name} a été étendue pour votre restaurant : +${extraTables} table(s), +${extraWaiters} compte(s) serveur. Cela reste tant que vous renouvelez la même offre à temps.`);
  return NextResponse.json({ success: true, ...(await load(id))!.body });
}
