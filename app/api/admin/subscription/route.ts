import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit, actorOf } from "@/lib/audit";
import { getValidatedSession } from "@/lib/auth";
import { effectiveLimits, lockOf, overLimit, planPrice, SOLD_CYCLES, subscriptionState, type BillingCycle } from "@/lib/subscription";
import { clearLock } from "@/lib/lock";
import { signToken, COOKIE_NAME, type SessionPayload } from "@/lib/auth";
import { publicPlan } from "@/lib/plans";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const CYCLES: BillingCycle[] = SOLD_CYCLES;
const DAY = 86_400_000;

/** Re-issue the session cookie when the lock changed (paid / resumed -> opens; expired / paused -> closes). */
async function syncLock(res: NextResponse, session: SessionPayload, lock: "EXPIRED" | "PAUSED" | null) {
  if ((session.locked ?? null) === lock) return res;
  // after an unlock the owner must pick a role again (and type the admin password): never keep an auto-selected role
  const next: SessionPayload = { ...session, locked: lock ?? undefined, selectedRole: lock ? session.selectedRole : undefined };
  res.cookies.set(COOKIE_NAME, await signToken(next), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });
  return res;
}

/** Current plan, lifecycle state, available plans and invoice history. */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [restaurant, plans, invoices, tables, waiters] = await Promise.all([
      prisma.restaurant.findUnique({ where: { id: session.restaurantId } }),
      prisma.platformPlan.findMany({ orderBy: { priceDzd: "asc" } }),
      prisma.invoice.findMany({ where: { restaurantId: session.restaurantId }, orderBy: { createdAt: "desc" }, take: 24 }),
      prisma.table.count({ where: { restaurantId: session.restaurantId } }),
      prisma.staffMember.count({ where: { restaurantId: session.restaurantId, role: "WAITER", active: true } }),
    ]);
    if (!restaurant) return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });

    const sub = subscriptionState(restaurant);
    const res = NextResponse.json({
      success: true,
      plan: (() => {
        const p = plans.find((x) => x.id === restaurant.plan);
        if (!p) return null;
        // the restaurant's real limits: its plan's plus what the platform admin added for it
        const eff = effectiveLimits(restaurant, p);
        return { ...publicPlan(p), maxTables: eff.tables, maxWaiters: eff.waiters, extraTables: eff.extraTables, extraWaiters: eff.extraWaiters };
      })(),
      planId: restaurant.plan,
      ...sub,
      tables,
      waiters,
      plans: plans.map(publicPlan),
      invoices,
      isTrial: restaurant.isTrial,
      pausedAt: restaurant.pausedAt,
    });
    return await syncLock(res, session, lockOf(sub.state));
  } catch (error) {
    console.error("[GET_SUBSCRIPTION]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

/**
 * Request a plan / renewal. Never activates anything by itself: it records a
 * pending invoice that the platform admin approves once payment is received.
 */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const role = session.selectedRole || session.role;
  if (!OWNER_ROLES.includes(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = await request.json().catch(() => ({}));

    // ── pause: freeze the days left, charge nothing, close the restaurant until it is resumed ──
    if (body.action === "pause" || body.action === "resume") {
      const r = await prisma.restaurant.findUnique({ where: { id: session.restaurantId } });
      if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
      const now = new Date();
      const st = subscriptionState(r, now);
      if (body.action === "pause") {
        if (st.state !== "ACTIVE" || r.isTrial || (st.daysLeft ?? 0) <= 0) {
          return NextResponse.json({ error: r.isTrial ? "A free trial can't be paused." : "Only an active, paid subscription can be paused." }, { status: 400 });
        }
        await prisma.$transaction([
          prisma.restaurant.update({ where: { id: r.id }, data: { pausedAt: now, pausedDaysLeft: st.daysLeft, pausedMsLeft: Math.max(0, (r.subscriptionEndDate ?? r.planExpiresAt ?? now).getTime() - now.getTime()), subscriptionStatus: "PAUSED" } }),
          prisma.subscriptionHistory.create({ data: { restaurantId: r.id, action: "PAUSED", fromTier: r.plan, toTier: r.plan, startDate: now, endDate: r.subscriptionEndDate, notes: `${st.daysLeft} day(s) frozen` } }),
        ]);
        clearLock(r.id);
        await audit(r.id, actorOf(session), "subscription.pause", `${st.daysLeft} day(s) frozen`);
        return await syncLock(NextResponse.json({ success: true, state: "PAUSED" }), session, "PAUSED");
      }
      if (!r.pausedAt) return NextResponse.json({ error: "Not paused." }, { status: 400 });
      // the EXACT time that was left (rounding the days up would hand out up to a free day per pause)
      const end = new Date(now.getTime() + (r.pausedMsLeft ?? (r.pausedDaysLeft ?? 0) * DAY));
      await prisma.$transaction([
        prisma.restaurant.update({ where: { id: r.id }, data: { pausedAt: null, pausedDaysLeft: null, pausedMsLeft: null, subscriptionStatus: "ACTIVE", subscriptionEndDate: end, planExpiresAt: end, isAccessDisabled: false, subscriptionGracePeriodEnd: null } }),
        prisma.subscriptionHistory.create({ data: { restaurantId: r.id, action: "RESUMED", fromTier: r.plan, toTier: r.plan, startDate: now, endDate: end, notes: `${r.pausedDaysLeft ?? 0} day(s) given back` } }),
      ]);
      clearLock(r.id);
      await audit(r.id, actorOf(session), "subscription.resume", `back until ${end.toISOString().slice(0, 10)}`);
      return await syncLock(NextResponse.json({ success: true, state: "ACTIVE", endDate: end }), session, null);
    }

    const planId = String(body.planId ?? "");
    const cycle = (CYCLES.includes(body.billingCycle) ? body.billingCycle : "quarter") as BillingCycle;
    const paymentMethod = typeof body.paymentMethod === "string" ? body.paymentMethod.slice(0, 32) : null;
    const reference = typeof body.reference === "string" ? body.reference.trim().slice(0, 120) : null;

    const plan = await prisma.platformPlan.findUnique({ where: { id: planId } });
    if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

    // A plan that is too small for what the restaurant already uses cannot be chosen: remove tables / waiters first, or take a bigger plan
    const [usedTables, usedWaiters] = await Promise.all([
      prisma.table.count({ where: { restaurantId: session.restaurantId } }),
      prisma.staffMember.count({ where: { restaurantId: session.restaurantId, role: "WAITER", active: true } }),
    ]);
    const cur = await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { plan: true, extraTables: true, extraWaiters: true, extrasPlan: true } });
    // renewing the same plan keeps the extras the platform admin granted; any other plan starts from its own limits
    const lim = cur && cur.plan === plan.id ? effectiveLimits(cur, plan) : { tables: plan.maxTables, waiters: plan.maxWaiters };
    if (overLimit(usedTables, lim.tables) || overLimit(usedWaiters, lim.waiters)) {
      return NextResponse.json(
        { error: `You use ${usedTables} table(s) and ${usedWaiters} waiter account(s); ${plan.name} allows ${lim.tables || "unlimited"} and ${lim.waiters || "unlimited"}. Choose a bigger plan or remove some first.`, tooSmall: true },
        { status: 409 }
      );
    }

    // One open request at a time
    await prisma.invoice.updateMany({
      where: { restaurantId: session.restaurantId, status: "pending" },
      data: { status: "rejected" },
    });

    const restaurant = await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { plan: true } });
    const invoice = await prisma.invoice.create({
      data: {
        restaurantId: session.restaurantId,
        planId: plan.id,
        billingCycle: cycle,
        amount: planPrice(plan, cycle),
        status: "pending",
        isUpgrade: restaurant?.plan !== plan.id,
        paymentMethod,
        reference,
      },
    });

    return NextResponse.json({ success: true, invoice });
  } catch (error) {
    console.error("[POST_SUBSCRIPTION]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

