import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { getValidatedSession, signToken, COOKIE_NAME, sessionCookie } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { audit, actorOf } from "@/lib/audit";
import { clearLock } from "@/lib/lock";
import { sendMail } from "@/lib/mailer";
import { passwordChangedEmail } from "@/lib/emails";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/**
 * The owner changes the password they sign in with (typing the current one first).
 * It ends every OTHER session of the restaurant; this device stays signed in. It also clears the "your password is temporary" alert.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId || !session.userId) return NextResponse.json({ error: "Unauthorized", code: "ACC-001" }, { status: 401 });
    if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "ACC-002" }, { status: 403 });
    if (!(await rateLimit(`account-pw:${session.userId}`, 8, 15 * 60_000))) return NextResponse.json({ error: "Too many tries. Wait a few minutes.", code: "ACC-003" }, { status: 429 });

    const b = await request.json().catch(() => ({}));
    const current = typeof b.current === "string" ? b.current : "";
    const next = typeof b.next === "string" ? b.next : "";
    if (!current) return NextResponse.json({ error: "Enter your current password.", code: "ACC-007", field: "current" }, { status: 400 });
    if (next.length < 8 || next.length > 100) return NextResponse.json({ error: "Password: at least 8 characters.", code: "ACC-004", field: "next" }, { status: 400 });
    if (next === current) return NextResponse.json({ error: "The new password must be different from the current one.", code: "ACC-005", field: "next" }, { status: 400 });

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || !(await bcrypt.compare(current, user.passwordHash))) {
      return NextResponse.json({ error: "The current password is wrong.", code: "ACC-006", field: "current" }, { status: 403 });
    }
    if (user.restaurantId !== session.restaurantId) {
      // Allow owners viewing one of their branches (same organization) to still update their own owner account password
      if (!user.restaurantId) {
        return NextResponse.json({ error: "Forbidden", code: "ACC-008" }, { status: 403 });
      }
      const [home, currentRest] = await Promise.all([
        prisma.restaurant.findUnique({ where: { id: user.restaurantId }, select: { organizationId: true } }),
        prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { organizationId: true } }),
      ]);
      if (!home?.organizationId || home.organizationId !== currentRest?.organizationId) {
        return NextResponse.json({ error: "Forbidden", code: "ACC-008" }, { status: 403 });
      }
    }

    const passwordHash = await bcrypt.hash(next, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash, passwordTemp: false } });
    const bumped = await prisma.restaurant.update({ where: { id: session.restaurantId }, data: { sessionEpoch: { increment: 1 } }, select: { sessionEpoch: true } });
    clearLock(session.restaurantId);
    await audit(session.restaurantId, actorOf(session), "access.change", "sign-in password changed by the owner");
    sendMail({ to: user.email, ...passwordChangedEmail({ purpose: "account" }) }).catch(() => {});

    const res = NextResponse.json({ success: true, passwordTemp: false });
    res.cookies.set(COOKIE_NAME, await signToken({ ...session, epoch: bumped.sessionEpoch }), sessionCookie(session.selectedRole));
    return res;
  } catch (error) {
    console.error("[CHANGE_ACCOUNT_PASSWORD]", error);
    return NextResponse.json({ error: "Could not save the new password. Please try again.", code: "ACC-009" }, { status: 500 });
  }
}
