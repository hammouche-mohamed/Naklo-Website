import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { clearLock } from "@/lib/lock";
import { audit } from "@/lib/audit";
import { platformAccess } from "@/lib/platformAccess";
import { getSessionFromRequest } from "@/lib/auth";
import { addMonths } from "@/lib/subscription";
import { tempPassword } from "@/lib/credentials";
import { revokeSessions } from "@/lib/sessions";

const DAY = 86_400_000;

/**
 * Platform admin actions on one restaurant:
 *  { name, plan, active }                edit
 *  { extendMonths: n } / { extendDays: n } / { reduceDays: n } / { endDate }  adjust the paid-until date
 *  { resetPassword: true }               new owner password, returned once
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // any platform user may reach this; each FIELD then needs its own permission
  const session = await platformAccess(request);
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "RMG-017" }, { status: 401 });

  try {
    const { id } = await params;
    const body = await request.json();
    const denied = (p: "restaurants_edit" | "money" | "grants" | "restaurants_access") => !session.perms.has(p);
    if (
      ((body.name !== undefined || body.active !== undefined || body.billingEmail !== undefined) && denied("restaurants_edit")) ||
      (body.plan !== undefined && denied("money")) ||
      ((body.extendMonths !== undefined || body.extendDays !== undefined || body.reduceDays !== undefined || body.endDate !== undefined) && denied("grants")) ||
      (body.resetPassword && denied("restaurants_access"))
    ) return NextResponse.json({ error: "Your account is not allowed to do this.", code: "RMG-032" }, { status: 403 });
    const r = await prisma.restaurant.findUnique({ where: { id }, include: { users: { where: { role: "RESTAURANT_OWNER" } } } });
    if (!r) return NextResponse.json({ error: "Restaurant not found", code: "RMG-018" }, { status: 404 });

    const data: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim().slice(0, 80);
    if (typeof body.active === "boolean") data.active = body.active;
    if (body.active === false && r.active) {
      data.sessionEpoch = { increment: 1 };
    }
    if (typeof body.plan === "string" && body.plan) {
      if (!(await prisma.platformPlan.findUnique({ where: { id: body.plan } }))) return NextResponse.json({ error: "Plan not found", code: "RMG-019" }, { status: 404 });
      data.plan = body.plan;
    }

    const mail = (v: unknown) => (typeof v === "string" && v.trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ? v.trim().slice(0, 150) : null);
    if (body.billingEmail !== undefined) {
      if (body.billingEmail && !mail(body.billingEmail)) return NextResponse.json({ error: "Invalid billing e-mail", code: "RMG-020" }, { status: 400 });
      data.billingEmail = mail(body.billingEmail);
    }

    let newEnd: Date | null = null;
    const now = new Date();
    const reduceDays = body.reduceDays === undefined ? undefined : Number(body.reduceDays);
    if (
      reduceDays !== undefined &&
      (!Number.isInteger(reduceDays) || reduceDays < 1 || reduceDays > 365 || body.extendMonths !== undefined || body.extendDays !== undefined || body.endDate !== undefined)
    ) return NextResponse.json({ error: "Choose a valid number of days to remove.", code: "RMG-033" }, { status: 400 });
    if (Number(body.extendMonths) > 0) {
      const base = r.subscriptionEndDate && r.subscriptionEndDate > now ? r.subscriptionEndDate : now;
      newEnd = addMonths(base, Math.min(24, Math.round(Number(body.extendMonths))));
    } else if (Number(body.extendDays) > 0) {
      // a longer free trial for this restaurant only (the default stays in the platform settings)
      const base = r.subscriptionEndDate && r.subscriptionEndDate > now ? r.subscriptionEndDate : now;
      newEnd = new Date(base.getTime() + Math.min(365, Math.round(Number(body.extendDays))) * DAY);
    } else if (reduceDays !== undefined) {
      if (!r.subscriptionEndDate) return NextResponse.json({ error: "This restaurant has no end date to reduce.", code: "RMG-034" }, { status: 400 });
      newEnd = new Date(r.subscriptionEndDate.getTime() - reduceDays * DAY);
    } else if (typeof body.endDate === "string" && body.endDate) {
      newEnd = new Date(`${body.endDate}T23:59:59`);
    }
    if (newEnd) {
      Object.assign(data, {
        subscriptionEndDate: newEnd,
        planExpiresAt: newEnd,
        subscriptionStatus: newEnd > now ? "ACTIVE" : "EXPIRED",
        isAccessDisabled: newEnd <= now,
        subscriptionGracePeriodEnd: null,
        pausedAt: null,
        pausedDaysLeft: null,
          pausedMsLeft: null,
      });
    }

    let credentials: { email: string; password: string } | null = null;
    if (body.resetPassword && r.users[0]) {
      const password = tempPassword();
      await prisma.user.update({ where: { id: r.users[0].id }, data: { passwordHash: await bcrypt.hash(password, 12), passwordTemp: true } });
      credentials = { email: r.users[0].email, password };
      // the old password may be in someone else's hands: end every session signed in before this reset
      await prisma.restaurant.update({ where: { id }, data: { sessionEpoch: { increment: 1 } } });
      await audit(id, { name: session.name ?? "Naklo", role: "PLATFORM" }, "access.reset", "Owner password reset");
    }

    const updated = await prisma.restaurant.update({ where: { id }, data });
    clearLock(id);
    if (body.active === false && r.active) {
      await revokeSessions({ restaurantId: id }, "platform").catch(() => {});
    }
    if (newEnd || data.plan) {
      await prisma.subscriptionHistory.create({
        data: {
          restaurantId: id,
          action: data.plan && data.plan !== r.plan ? (newEnd ? "UPGRADE" : "PLAN_CHANGED") : reduceDays !== undefined ? "ADJUSTMENT" : "RENEW",
          fromTier: r.plan,
          toTier: (data.plan as string) ?? r.plan,
          startDate: now,
          endDate: newEnd,
          notes: reduceDays !== undefined ? `Reduced by ${reduceDays} day(s) by platform admin` : "Set by platform admin",
        },
      });
    }

    const { adminPassword, ...safe } = updated;
    return NextResponse.json({ success: true, restaurant: safe, credentials });
  } catch (error) {
    console.error("[PATCH_RESTAURANT]", error);
    return NextResponse.json({ error: "Server error", code: "RMG-021" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "RMG-022" }, { status: 401 });
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const r = await prisma.restaurant.findUnique({ where: { id } });
    if (!r) return NextResponse.json({ error: "Restaurant not found", code: "RMG-023" }, { status: 404 });
    // Deleting wipes all of the restaurant's data: require the slug as confirmation
    if (body.confirm !== r.slug) return NextResponse.json({ error: "Confirmation does not match.", code: "RMG-024" }, { status: 400 });
    await prisma.restaurant.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_RESTAURANT]", error);
    return NextResponse.json({ error: "Server error", code: "RMG-025" }, { status: 500 });
  }
}
