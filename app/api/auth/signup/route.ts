import { trialPlan } from "@/lib/plans";
import { NextRequest, NextResponse } from "next/server";
import { blockedResponse } from "@/lib/security";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { signToken, COOKIE_NAME } from "@/lib/auth";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { randomCode } from "@/lib/credentials";
import { getPlatformSettings } from "@/lib/platform";
import { sendMail } from "@/lib/mailer";
import { welcomeEmail } from "@/lib/emails";
import { logAccess } from "@/lib/accessLog";
import { createSession } from "@/lib/sessions";
import { publicAppOrigin, publicRequestOrigin, RESERVED_SLUGS, slugProblem } from "@/lib/hosts";

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30)
    .replace(/-+$/, "") || "restaurant";

const DEFAULT_HOURS = {
  Monday: { open: true, from: "10:00", to: "22:00" },
  Tuesday: { open: true, from: "10:00", to: "22:00" },
  Wednesday: { open: true, from: "10:00", to: "22:00" },
  Thursday: { open: true, from: "10:00", to: "22:00" },
  Friday: { open: true, from: "12:00", to: "23:00" },
  Saturday: { open: true, from: "12:00", to: "23:00" },
  Sunday: { open: true, from: "10:00", to: "22:00" },
};

/** Public information for the sign-up and home pages: how long the free trial is, and which plan it opens. */
export async function GET() {
  const s = await getPlatformSettings();
  const plan = await trialPlan();
  return NextResponse.json({ trialDays: s.defaultTrialDays, trialPlan: plan ? { id: plan.id, name: plan.name } : null });
}

/**
 * Self-service sign-up: creates the business, its first restaurant and the owner account,
 * with the free trial the platform admin configured. One trial per business.
 */
export async function POST(request: NextRequest) {
  {
    const blocked = await blockedResponse(request.headers);
    if (blocked) {
      logAccess({ kind: "locked", detail: "Try refused: this address is blocked", headers: request.headers });
      return blocked;
    }
  }
  try {
    // every sign-up is a free trial: besides the per-address limit, cap the whole platform so a script rotating addresses cannot farm trials
    if (!rateLimit("signup:global", 40, 60 * 60_000) || !rateLimit(`signup:${clientIp(request.headers)}`, 5, 60 * 60_000)) {
      return NextResponse.json({ error: "Too many attempts — try again later.", code: "AUT-016" }, { status: 429 });
    }
    const b = await request.json().catch(() => ({}));
    const restaurantName = typeof b.restaurantName === "string" ? b.restaurantName.trim().slice(0, 80) : "";
    const requestedSubdomain = typeof b.subdomain === "string" ? b.subdomain.trim().toLowerCase() : "";
    const claimableSubdomain = slugProblem(requestedSubdomain) === null ? requestedSubdomain : null;
    const ownerName = typeof b.ownerName === "string" ? b.ownerName.trim().slice(0, 80) : "";
    const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 190) : "";
    const password = typeof b.password === "string" ? b.password : "";
    const phone = typeof b.phone === "string" ? b.phone.replace(/[^\d+\s]/g, "").trim().slice(0, 20) || null : null;
    // the owner chooses the team's access at sign-up (blank: we generate one)
    const CODE = /^[A-Za-z0-9]{4,12}$/;
    const pick = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const chosen = { kitchenCode: pick(b.kitchenCode), waiterCode: pick(b.waiterCode), cashierCode: pick(b.cashierCode) };
    for (const [k, v] of Object.entries(chosen)) if (v && !CODE.test(v)) return NextResponse.json({ error: "A code is 4 to 12 letters or digits.", code: "AUT-027", field: k }, { status: 400 });
    const managementPassword = typeof b.managementPassword === "string" ? b.managementPassword : "";
    if (managementPassword && (managementPassword.length < 8 || managementPassword.length > 100)) return NextResponse.json({ error: "Management password: at least 8 characters.", code: "AUT-028", field: "managementPassword" }, { status: 400 });
    const city = typeof b.city === "string" ? b.city.trim().slice(0, 60) || null : null;

    if (restaurantName.length < 2 || ownerName.length < 2) return NextResponse.json({ error: "Please fill in your restaurant and your name.", code: "AUT-017", field: "name" }, { status: 400 });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Enter a valid e-mail address.", code: "AUT-018", field: "email" }, { status: 400 });
    if (password.length < 8 || password.length > 100) return NextResponse.json({ error: "Password: at least 8 characters.", code: "AUT-019", field: "password" }, { status: 400 });
    if (await prisma.user.findUnique({ where: { email } })) return NextResponse.json({ error: "This e-mail already has an account.", code: "AUT-020", field: "email", exists: true }, { status: 409 });

    const settings = await getPlatformSettings();
    const trialDays = settings.defaultTrialDays;
    // the trial opens the basic plan, with its limits
    const plan = await trialPlan();

    // A landing-page address is only a preference; it is claimed here only if the normal checks find it free.
    const taken = async (x: string) => !!(await prisma.restaurant.findUnique({ where: { slug: x }, select: { id: true } })) || !!(await prisma.slugAlias.findUnique({ where: { slug: x } }));
    let stem = claimableSubdomain && !(await taken(claimableSubdomain)) ? claimableSubdomain : slugify(restaurantName);
    if (stem.length < 3 || RESERVED_SLUGS.has(stem)) stem = `${stem}-resto`.slice(0, 30);
    let slug = stem;
    for (let i = 2; await taken(slug); i++) slug = `${stem.slice(0, 26)}-${i}`;
    const code = async (field: "kitchenCode" | "waiterCode") => {
      if (chosen[field]) return chosen[field];
      for (let i = 0; i < 20; i++) {
        const c = randomCode();
        if (!(await prisma.restaurant.findFirst({ where: { [field]: c } }))) return c;
      }
      return randomCode(8);
    };

    const now = new Date();
    const end = trialDays > 0 ? new Date(now.getTime() + trialDays * 86_400_000) : new Date(now.getTime() - 10 * 86_400_000);
    const passwordHash = await bcrypt.hash(password, 12);
    const kitchenCode = await code("kitchenCode");
    const waiterCode = await code("waiterCode");
    const cashierCode = chosen.cashierCode || randomCode();
    // kitchen / waiter codes are unique across the platform: a code someone else already uses cannot be taken
    for (const f of ["kitchenCode", "waiterCode"] as const) {
      const val = f === "kitchenCode" ? kitchenCode : waiterCode;
      if (chosen[f] && (await prisma.restaurant.findFirst({ where: { [f]: val }, select: { id: true } }))) return NextResponse.json({ error: "This code is already used by another restaurant. Choose another one.", code: "AUT-029", field: f }, { status: 409 });
    }

    const org = await prisma.organization.create({ data: { name: restaurantName, trialUsed: true } });
    const restaurant = await prisma.restaurant.create({
      data: {
        name: restaurantName,
        slug,
        organizationId: org.id,
        address: city,
        phone,
        plan: plan?.id ?? "FREE",
        planExpiresAt: end,
        adminPassword: await bcrypt.hash(managementPassword || password, 10), // the owner (management) password: chosen here, else the account password; changeable later
        kitchenCode,
        waiterCode,
        cashierCode,
        subscriptionStatus: trialDays > 0 ? "ACTIVE" : "EXPIRED",
        subscriptionStartDate: trialDays > 0 ? now : null,
        subscriptionEndDate: end,
        isTrial: trialDays > 0,
        settings: { create: { openingHours: JSON.stringify(DEFAULT_HOURS) } },
        subscriptionHistory: trialDays > 0 ? { create: { action: "TRIAL_STARTED", toTier: plan?.id ?? "FREE", startDate: now, endDate: end, notes: `${trialDays}-day free trial` } } : undefined,
      },
    });
    const user = await prisma.user.create({ data: { email, passwordHash, name: ownerName, role: "RESTAURANT_OWNER", restaurantId: restaurant.id } });

    const sid = await createSession({ userId: user.id, email: user.email, name: user.name, role: "OWNER", restaurantId: restaurant.id, restaurantName: restaurant.name, headers: request.headers });
    const token = await signToken({ sid, userId: user.id, email: user.email, name: user.name, role: user.role, restaurantId: restaurant.id, restaurantSlug: restaurant.slug });
    (await cookies()).set(COOKIE_NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });

    // Welcome e-mail (best effort)
    const base = publicAppOrigin() ?? publicRequestOrigin(request.headers.get("host"));
    sendMail({ to: email, ...welcomeEmail({ restaurant: restaurantName, ownerName, trialDays, planName: plan?.name, loginUrl: `${base}/login`, kitchenCode, waiterCode, cashierCode }) }).catch(() => {});

    logAccess({ kind: "signup", email, restaurantId: restaurant.id, restaurantName: restaurantName, role: "OWNER", actorName: ownerName, detail: `Free trial ${trialDays} days`, headers: request.headers });
    return NextResponse.json({ success: true, redirect: "/select-role", trialDays });
  } catch (error) {
    console.error("[SIGNUP]", error);
    return NextResponse.json({ error: "Something went wrong. Please try again.", code: "AUT-021" }, { status: 500 });
  }
}
