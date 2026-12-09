import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit, actorOf } from "@/lib/audit";
import { getValidatedSession } from "@/lib/auth";
import { effectiveLimits, lockOf, overLimit, planPrice, SOLD_CYCLES, subscriptionState, type BillingCycle } from "@/lib/subscription";
import { clearLock } from "@/lib/lock";
import { signToken, COOKIE_NAME, type SessionPayload } from "@/lib/auth";
import { publicPlan } from "@/lib/plans";
import { chargilyConfigured, createCheckout } from "@/lib/chargily";
import { activateInvoice } from "@/lib/billing";
import { getPlatformSettings, parseReminderDays } from "@/lib/platform";
import { publicAppOrigin, publicRequestOrigin } from "@/lib/hosts";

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
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "SUB-001" }, { status: 401 });

  try {
    const [restaurant, plans, invoices, tables, waiters] = await Promise.all([
      prisma.restaurant.findUnique({ where: { id: session.restaurantId } }),
      prisma.platformPlan.findMany({ orderBy: { priceDzd: "asc" } }),
      prisma.invoice.findMany({ where: { restaurantId: session.restaurantId }, orderBy: { createdAt: "desc" }, take: 24 }),
      prisma.table.count({ where: { restaurantId: session.restaurantId } }),
      prisma.staffMember.count({ where: { restaurantId: session.restaurantId, role: { in: ["WAITER", "CASHIER"] }, active: true } }),
    ]);
    if (!restaurant) return NextResponse.json({ error: "Restaurant not found", code: "SUB-002" }, { status: 404 });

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
      addressReleaseAt: restaurant.slugReleasedAt ? null : restaurant.slugReleaseAt, // unpaid trial: the address is taken back on this date
      addressReleased: !!restaurant.slugReleasedAt && !restaurant.slugChosenAt,
    });
    return await syncLock(res, session, lockOf(sub.state));
  } catch (error) {
    console.error("[GET_SUBSCRIPTION]", error);
    return NextResponse.json({ error: "Server error", code: "SUB-003" }, { status: 500 });
  }
}

/**
 * Request a plan / renewal. Never activates anything by itself: it records a
 * pending invoice that the platform admin approves once payment is received.
 */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "SUB-004" }, { status: 401 });
  const role = session.selectedRole || session.role;
  if (!OWNER_ROLES.includes(role)) return NextResponse.json({ error: "Forbidden", code: "SUB-005" }, { status: 403 });

  try {
    const body = await request.json().catch(() => ({}));

    // ── pause: freeze the days left, charge nothing, close the restaurant until it is resumed ──
    if (body.action === "pause" || body.action === "resume") {
      const r = await prisma.restaurant.findUnique({ where: { id: session.restaurantId } });
      if (!r) return NextResponse.json({ error: "Not found", code: "SUB-006" }, { status: 404 });
      const now = new Date();
      const st = subscriptionState(r, now);
      if (body.action === "pause") {
        if (st.state !== "ACTIVE" || r.isTrial || (st.daysLeft ?? 0) <= 0) {
          return NextResponse.json({ error: r.isTrial ? "A free trial can't be paused." : "Only an active, paid subscription can be paused.", code: r.isTrial ? "SUB-014" : "SUB-015" }, { status: 400 });
        }
        await prisma.$transaction([
          prisma.restaurant.update({ where: { id: r.id }, data: { pausedAt: now, pausedDaysLeft: st.daysLeft, pausedMsLeft: Math.max(0, (r.subscriptionEndDate ?? r.planExpiresAt ?? now).getTime() - now.getTime()), subscriptionStatus: "PAUSED" } }),
          prisma.subscriptionHistory.create({ data: { restaurantId: r.id, action: "PAUSED", fromTier: r.plan, toTier: r.plan, startDate: now, endDate: r.subscriptionEndDate, notes: `${st.daysLeft} day(s) frozen` } }),
        ]);
        clearLock(r.id);
        await audit(r.id, actorOf(session), "subscription.pause", `${st.daysLeft} day(s) frozen`);
        return await syncLock(NextResponse.json({ success: true, state: "PAUSED" }), session, "PAUSED");
      }
      if (!r.pausedAt) return NextResponse.json({ error: "Not paused.", code: "SUB-007" }, { status: 400 });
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
    const paymentMethod = body.paymentMethod === "cib" || body.paymentMethod === "edahabia" ? (body.paymentMethod as string) : null;

    const plan = await prisma.platformPlan.findUnique({ where: { id: planId } });
    if (!plan) return NextResponse.json({ error: "Plan not found", code: "SUB-008" }, { status: 404 });

    // A plan that is too small for what the restaurant already uses cannot be chosen: remove tables / waiters first, or take a bigger plan
    const [usedTables, usedWaiters] = await Promise.all([
      prisma.table.count({ where: { restaurantId: session.restaurantId } }),
      prisma.staffMember.count({ where: { restaurantId: session.restaurantId, role: { in: ["WAITER", "CASHIER"] }, active: true } }),
    ]);
    const cur = await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { plan: true, extraTables: true, extraWaiters: true, extrasPlan: true } });
    // renewing the same plan keeps the extras the platform admin granted; any other plan starts from its own limits
    const lim = cur && cur.plan === plan.id ? effectiveLimits(cur, plan) : { tables: plan.maxTables, waiters: plan.maxWaiters };
    if (overLimit(usedWaiters, lim.waiters)) {
      return NextResponse.json({ error: `You use ${usedWaiters} waiter account(s); ${plan.name} allows ${lim.waiters || "unlimited"}. Choose a bigger plan or remove some first.`, code: "SUB-009", vars: { tables: usedTables, waiters: usedWaiters, plan: plan.name, maxTables: lim.tables || "∞", maxWaiters: lim.waiters || "∞" }, tooSmall: true },
        { status: 409 }
      );
    }

    // ── no double payment ──
    const full = await prisma.restaurant.findUnique({ where: { id: session.restaurantId } });
    // renewal opens when the first reminder e-mail goes out (default 7 days before the end)
    const renewWindow = Math.max(1, ...parseReminderDays((await getPlatformSettings()).reminderDays));
    let credit = 0; // value of the days still unused on the current plan, taken off an upgrade
    if (full) {
      const st = subscriptionState(full);
      const curPlan = await prisma.platformPlan.findUnique({ where: { id: full.plan } });
      const isUpgrade = !!curPlan && plan.id !== curPlan.id && plan.priceDzd > curPlan.priceDzd;
      const endAt = full.subscriptionEndDate ?? full.planExpiresAt;
      if (isUpgrade && curPlan && st.state === "ACTIVE" && !full.isTrial && endAt) {
        credit = Math.max(0, Math.round((curPlan.priceDzd * (endAt.getTime() - Date.now())) / (30 * DAY)));
        // never more than what was really paid for this plan (free trial days or days granted by hand are not money)
        const lastPaid = await prisma.invoice.findFirst({ where: { restaurantId: full.id, planId: full.plan, status: "paid" }, orderBy: { paidAt: "desc" }, select: { amount: true } });
        credit = Math.min(credit, lastPaid?.amount ?? 0);
      }
      // a paid, running subscription can only be renewed in the renewal window, or moved UP to a bigger plan
      if (st.state === "ACTIVE" && !full.isTrial && (st.daysLeft ?? 0) > renewWindow && !isUpgrade) {
        return NextResponse.json({ error: `Your subscription is active for ${st.daysLeft} more day(s). You can renew in the last ${renewWindow} days, or upgrade to a bigger plan now.`, code: "SUB-010", vars: { days: st.daysLeft ?? 0, window: renewWindow }, alreadyActive: true }, { status: 409 });
      }
      // a payment confirmed in the last 24 h: no second one on the same day (an upgrade is still allowed)
      const paidToday = await prisma.invoice.findFirst({ where: { restaurantId: full.id, status: "paid", paidAt: { gte: new Date(Date.now() - 86_400_000) } } });
      if (paidToday && !isUpgrade) {
        return NextResponse.json({ error: "A payment was already confirmed today. A second payment on the same day is not possible; an upgrade to a bigger plan is.", code: "SUB-011", alreadyActive: true }, { status: 409 });
      }
    }
    const amount = Math.max(0, planPrice(plan, cycle) - credit);
    const restaurant = await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { plan: true } });
    const isUpgrade = restaurant?.plan !== plan.id;
    const who = { name: "Naklo", role: "PLATFORM" as const };

    // Nothing to pay (the credit for the unused days covers the whole upgrade): activate right away
    if (amount < 1) {
      const free = await prisma.invoice.create({ data: { restaurantId: session.restaurantId, planId: plan.id, billingCycle: cycle, amount: 0, status: "pending", isUpgrade, provider: "manual", paymentMethod: "credit" } });
      const done = await activateInvoice(free.id, who);
      return NextResponse.json({ success: true, invoice: free, credit, activated: done.status === "ok" });
    }

    if (!chargilyConfigured()) {
      return NextResponse.json({ error: "Online payment is not available yet. Please contact us.", code: "SUB-016" }, { status: 503 });
    }

    // The same request again (page reloaded, button pressed twice): give back the payment page already open instead of a second one
    const open = await prisma.invoice.findFirst({
      where: { restaurantId: session.restaurantId, status: "pending", provider: "chargily", planId: plan.id, billingCycle: cycle, amount, checkoutUrl: { not: null }, createdAt: { gt: new Date(Date.now() - 6 * 3600_000) } },
      orderBy: { createdAt: "desc" },
    });
    if (open) return NextResponse.json({ success: true, invoice: open, credit, checkoutUrl: open.checkoutUrl });

    // One open request at a time (an older checkout that is still paid later is activated anyway by the webhook)
    await prisma.invoice.updateMany({ where: { restaurantId: session.restaurantId, status: "pending" }, data: { status: "canceled", failReason: "replaced" } });

    const invoice = await prisma.invoice.create({
      data: { restaurantId: session.restaurantId, planId: plan.id, billingCycle: cycle, amount, status: "pending", isUpgrade, provider: "chargily", paymentMethod },
    });

    const appBase = publicAppOrigin() ?? publicRequestOrigin(request.headers.get("host"));
    const publicHttps = /^https:\/\//.test(appBase) && !/localhost|127\.0\.0\.1/.test(appBase); // Chargily cannot reach a local address: the return page settles it then
    try {
      const co = await createCheckout({
        amount,
        successUrl: `${appBase}/subscription?paid=${invoice.id}`,
        failureUrl: `${appBase}/subscription?failed=${invoice.id}`,
        webhookUrl: publicHttps ? `${appBase}/api/webhooks/chargily` : undefined,
        description: `Naklo ${plan.name} - ${cycle} - ${invoice.id}`,
        locale: typeof body.locale === "string" ? body.locale : undefined,
        paymentMethod: paymentMethod ?? undefined,
      });
      if (!co.id || !co.checkout_url) throw new Error("no checkout url");
      const saved = await prisma.invoice.update({ where: { id: invoice.id }, data: { checkoutId: co.id, checkoutUrl: co.checkout_url } });
      return NextResponse.json({ success: true, invoice: saved, credit, checkoutUrl: co.checkout_url });
    } catch (err) {
      console.error("[CHARGILY_CREATE]", err);
      await prisma.invoice.update({ where: { id: invoice.id }, data: { status: "failed", failReason: "gateway" } }).catch(() => {});
      return NextResponse.json({ error: "The payment page could not be opened. Nothing was charged. Please try again in a moment.", code: "SUB-017" }, { status: 502 });
    }
  } catch (error) {
    console.error("[POST_SUBSCRIPTION]", error);
    return NextResponse.json({ error: "Server error", code: "SUB-013" }, { status: 500 });
  }
}

