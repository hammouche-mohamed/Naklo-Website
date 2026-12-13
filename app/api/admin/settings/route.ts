import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { audit, actorOf } from "@/lib/audit";
import { clearLock } from "@/lib/lock";
import { signToken, COOKIE_NAME } from "@/lib/auth";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const HEX = /^#[0-9a-fA-F]{6}$/;

export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "SET-001" }, { status: 401 });

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: session.restaurantId },
      include: { settings: true },
    });
    if (!restaurant) return NextResponse.json({ error: "Restaurant not found", code: "SET-002" }, { status: 404 });

    // The admin password hash and the station codes never go to the browser (codes only to the owner).
    const { adminPassword, kitchenCode, waiterCode, cashierCode, ...safe } = restaurant;
    const isOwner = OWNER_ROLES.includes(session.selectedRole || session.role);
    // is the owner's sign-in password one the platform team made? (then an alert asks them to change it)
    const me = isOwner && session.userId ? await prisma.user.findUnique({ where: { id: session.userId }, select: { passwordTemp: true } }) : null;
    return NextResponse.json({
      success: true,
      restaurant: {
        ...safe,
        hasAdminPassword: !!adminPassword,
        passwordTemp: me?.passwordTemp ?? false,
        accessTemp: isOwner ? safe.accessTemp : false,
        // Staff stations don't need the access codes
        kitchenCode: isOwner ? kitchenCode : undefined,
        waiterCode: isOwner ? waiterCode : undefined,
        cashierCode: isOwner ? cashierCode : undefined,
      },
    });
  } catch (error) {
    console.error("[GET_SETTINGS]", error);
    return NextResponse.json({ error: "Server error", code: "SET-003" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "SET-004" }, { status: 401 });
    if (!OWNER_ROLES.includes(session.selectedRole || session.role)) {
      return NextResponse.json({ error: "Forbidden", code: "SET-005" }, { status: 403 });
    }

    const body = await request.json();
    const { name, phone, address, cuisine, logo, coverPhoto, kitchenCode, waiterCode, cashierCode, adminPassword, settings } = body;

    const data: Record<string, unknown> = {};
    if (typeof name === "string" && name.trim()) data.name = name.trim();
    for (const [k, v] of Object.entries({ phone, address, cuisine, logo, coverPhoto })) {
      if (v !== undefined) data[k] = typeof v === "string" && v.trim() ? v.trim() : null;
    }
    const CODE = /^[A-Za-z0-9]{4,12}$/;
    if (kitchenCode !== undefined) {
      if (kitchenCode && !CODE.test(String(kitchenCode).trim())) return NextResponse.json({ error: "A code is 4 to 12 letters or digits.", code: "SET-006" }, { status: 400 });
      data.kitchenCode = kitchenCode ? String(kitchenCode).trim() : null;
    }
    if (waiterCode !== undefined) {
      if (waiterCode && !CODE.test(String(waiterCode).trim())) return NextResponse.json({ error: "A code is 4 to 12 letters or digits.", code: "SET-007" }, { status: 400 });
      data.waiterCode = waiterCode ? String(waiterCode).trim() : null;
    }
    if (cashierCode !== undefined) {
      if (cashierCode && !CODE.test(String(cashierCode).trim())) return NextResponse.json({ error: "A code is 4 to 12 letters or digits.", code: "SET-012" }, { status: 400 });
      data.cashierCode = cashierCode ? String(cashierCode).trim() : null;
    }
    if (typeof adminPassword === "string" && adminPassword.length > 0) {
      if (adminPassword.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters.", code: "SET-008" }, { status: 400 });
      data.adminPassword = await bcrypt.hash(adminPassword, 10);
      data.accessTemp = false; // the owner chose it: the "temporary access" alert goes away
    }

    if (settings && typeof settings === "object") {
      const s: Record<string, unknown> = {};
      const num = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : Math.max(0, Math.min(100, Number(v) || 0)));
      if (num(settings.vatRate) !== undefined) s.vatRate = num(settings.vatRate);
      if (num(settings.serviceCharge) !== undefined) s.serviceCharge = num(settings.serviceCharge);
      if (settings.discountLimitPct !== undefined && settings.discountLimitPct !== "") s.discountLimitPct = Math.max(0, Math.min(100, Math.round(Number(settings.discountLimitPct) || 0)));
      if (settings.lateAfterMins !== undefined && settings.lateAfterMins !== "") s.lateAfterMins = Math.max(3, Math.min(180, Math.round(Number(settings.lateAfterMins) || 15)));
      if (typeof settings.openingHours === "string") s.openingHours = settings.openingHours;
      if (settings.customFilters !== undefined) s.customFilters = settings.customFilters;
      if (settings.brandColor !== undefined) s.brandColor = HEX.test(settings.brandColor ?? "") ? settings.brandColor : null;
      for (const k of ["notifNewOrder", "notifLowStock", "notifStaffLogin", "notifSoundAlerts", "notifDailySummary", "stockEnabled", "waiterCanPay", "stationsEnabled"]) {
        if (typeof settings[k] === "boolean") s[k] = settings[k];
      }
      data.settings = { upsert: { create: s, update: s } };
    }

    const before = await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, include: { settings: true } });
    let restaurant;
    try {
      restaurant = await prisma.restaurant.update({ where: { id: session.restaurantId }, data, include: { settings: true } });
    } catch (e) {
      if ((e as { code?: string })?.code === "P2002") return NextResponse.json({ error: "This code is already used. Choose another one.", code: "SET-009" }, { status: 409 });
      throw e;
    }
    // journal what touches money or access (values of secrets are never written down)
    const me = actorOf(session);
    const b = before?.settings, a = restaurant.settings;
    const diffs = [["VAT", b?.vatRate, a?.vatRate], ["service charge", b?.serviceCharge, a?.serviceCharge], ["waiters may take payment", b?.waiterCanPay, a?.waiterCanPay], ["discount limit %", b?.discountLimitPct, a?.discountLimitPct]].filter(([, x, y]) => x !== y).map(([k, x, y]) => `${k}: ${x} -> ${y}`);
    if (diffs.length) await audit(session.restaurantId, me, "settings.money", diffs.join("; "));
    const secretsChanged = (data.kitchenCode !== undefined && data.kitchenCode !== before?.kitchenCode) || (data.waiterCode !== undefined && data.waiterCode !== before?.waiterCode) || (data.cashierCode !== undefined && data.cashierCode !== before?.cashierCode) || !!data.adminPassword;
    if (secretsChanged) await audit(session.restaurantId, me, "access.change", [data.adminPassword ? "management password" : "", data.kitchenCode !== undefined && data.kitchenCode !== before?.kitchenCode ? "kitchen code" : "", data.waiterCode !== undefined && data.waiterCode !== before?.waiterCode ? "waiter code" : "", data.cashierCode !== undefined && data.cashierCode !== before?.cashierCode ? "till code" : ""].filter(Boolean).join(", ") + " changed");
    const { adminPassword: _pw, ...safe } = restaurant;
    const res = NextResponse.json({ success: true, restaurant: { ...safe, hasAdminPassword: !!_pw } });
    if (secretsChanged) {
      // a changed code / password ends every OTHER session (a code that leaked stops working); this owner stays signed in
      const bumped = await prisma.restaurant.update({ where: { id: session.restaurantId }, data: { sessionEpoch: { increment: 1 } }, select: { sessionEpoch: true } });
      clearLock(session.restaurantId);
      res.cookies.set(COOKIE_NAME, await signToken({ ...session, epoch: bumped.sessionEpoch }), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 7, path: "/" });
    }
    return res;
  } catch (error: unknown) {
    console.error("[PATCH_SETTINGS]", error);
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "This access code is already used by another restaurant  -  choose another one.", code: "SET-010" }, { status: 400 });
    }
    return NextResponse.json({ error: "Server error", code: "SET-011" }, { status: 500 });
  }
}
