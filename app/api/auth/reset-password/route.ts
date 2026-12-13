import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { blockedResponse } from "@/lib/security";
import { logAccess } from "@/lib/accessLog";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { passwordChangedEmail } from "@/lib/emails";
import { checkCode } from "@/lib/resetCodes";
import { audit } from "@/lib/audit";
import { loginSucceeded } from "@/lib/loginGuard";
import { clearLock } from "@/lib/lock";

/**
 * Second step of "forgot password": e-mail + the 6-digit code + the new password.
 * Every session of the restaurant that was open before is ended (a stolen password stops working).
 */
export async function POST(request: NextRequest) {
  {
    const blocked = await blockedResponse(request.headers);
    if (blocked) {
      logAccess({ kind: "locked", detail: "Try refused: this address is blocked", headers: request.headers });
      return blocked;
    }
  }
  if (!(await rateLimit(`reset:${clientIp(request.headers)}`, 12, 15 * 60_000))) return NextResponse.json({ error: "Too many requests  -  try again later.", code: "AUT-031" }, { status: 429 });
  const b = await request.json().catch(() => ({}));
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 190) : "";
  const code = typeof b.code === "string" ? b.code.replace(/\s/g, "") : "";
  const password = typeof b.password === "string" ? b.password : "";
  if (!/^\d{6}$/.test(code) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "The code has 6 digits.", code: "AUT-032" }, { status: 400 });
  if (password.length < 8 || password.length > 100) return NextResponse.json({ error: "Password: at least 8 characters.", code: "AUT-033", field: "password" }, { status: 400 });

  const bad = () => NextResponse.json({ error: "This code is wrong or has expired. Ask for a new one.", code: "AUT-034" }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.role !== "RESTAURANT_OWNER") return bad(); // same answer as a wrong code
  if ((await checkCode(user.id, "account", code)) !== "ok") {
    logAccess({ kind: "locked", email, restaurantId: user.restaurantId, detail: "Wrong or expired reset code", headers: request.headers });
    return bad();
  }

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12), passwordTemp: false } });
  if (user.restaurantId) await prisma.restaurant.update({ where: { id: user.restaurantId }, data: { sessionEpoch: { increment: 1 } } }); // ends every older session
  if (user.restaurantId) clearLock(user.restaurantId); // the gateway re-reads the new session epoch at once
  loginSucceeded(email); // a lockout from wrong passwords is over
  await audit(user.restaurantId, { name: user.name, role: "OWNER" }, "access.reset_by_email", "Sign-in password changed with an e-mailed code");
  logAccess({ kind: "reset", email, restaurantId: user.restaurantId, role: "OWNER", detail: "Password changed with an e-mailed code", headers: request.headers });
  sendMail({ to: user.email, ...passwordChangedEmail({ purpose: "account" }) }).catch(() => {});
  return NextResponse.json({ success: true });
}
