import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { getValidatedSession, signToken, COOKIE_NAME } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { audit, actorOf } from "@/lib/audit";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/** The owner changes the sign-in e-mail of their restaurant account (requires current password). */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId || !session.userId) return NextResponse.json({ error: "Unauthorized", code: "ACC-010" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "ACC-011" }, { status: 403 });
  if (!(await rateLimit(`account-email:${session.userId}`, 6, 15 * 60_000))) return NextResponse.json({ error: "Too many tries. Wait a few minutes.", code: "ACC-012" }, { status: 429 });

  const b = await request.json().catch(() => ({}));
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const password = typeof b.password === "string" ? b.password : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Invalid e-mail address.", code: "ACC-013" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || user.restaurantId !== session.restaurantId || !(await bcrypt.compare(password, user.passwordHash))) {
    return NextResponse.json({ error: "The current password is wrong.", code: "ACC-014" }, { status: 403 });
  }
  if (email === user.email.toLowerCase()) return NextResponse.json({ error: "This is already your e-mail address.", code: "ACC-015" }, { status: 400 });
  if (await prisma.user.findFirst({ where: { email, NOT: { id: user.id } } })) {
    return NextResponse.json({ error: "This e-mail address is already used.", code: "ACC-016" }, { status: 409 });
  }

  await prisma.user.update({ where: { id: user.id }, data: { email } });
  await audit(session.restaurantId, actorOf(session), "access.change", `owner e-mail changed to ${email}`);

  const res = NextResponse.json({ success: true, email });
  res.cookies.set(COOKIE_NAME, await signToken({ ...session, email }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
  return res;
}
