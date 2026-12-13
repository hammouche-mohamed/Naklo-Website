import { NextRequest, NextResponse } from "next/server";
import { blockedResponse } from "@/lib/security";
import { logAccess } from "@/lib/accessLog";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { resetCodeEmail } from "@/lib/emails";
import { issueCode } from "@/lib/resetCodes";

/**
 * Forgot the sign-in password: the code is e-mailed to the account's own address.
 * The answer is the same whether or not the e-mail has an account, so this cannot be used to find out who is registered.
 * Only restaurant owners can use it: the platform admin account is never reset by e-mail.
 */
export async function POST(request: NextRequest) {
  {
    const blocked = await blockedResponse(request.headers);
    if (blocked) {
      logAccess({ kind: "locked", detail: "Try refused: this address is blocked", headers: request.headers });
      return blocked;
    }
  }
  if (!(await rateLimit(`forgot:${clientIp(request.headers)}`, 6, 15 * 60_000))) {
    return NextResponse.json({ error: "Too many requests  -  try again later.", code: "AUT-001" }, { status: 429 });
  }
  const b = await request.json().catch(() => ({}));
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 190) : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Enter a valid e-mail address.", code: "AUT-030" }, { status: 400 });
  // one e-mail address cannot be flooded with codes
  if (!(await rateLimit(`forgot-mail:${email}`, 3, 15 * 60_000))) return NextResponse.json({ success: true });

  const user = await prisma.user.findUnique({ where: { email }, include: { restaurant: { select: { name: true } } } });
  if (user && user.role === "RESTAURANT_OWNER") {
    const code = await issueCode(user.id, "account");
    if (code) {
      const res = await sendMail({ to: user.email, ...resetCodeEmail({ code, purpose: "account", restaurant: user.restaurant?.name }) });
      logAccess({ kind: "reset", email, restaurantId: user.restaurantId, role: "OWNER", detail: res.ok ? "Reset code sent" : `Reset code NOT sent: ${res.error}`, headers: request.headers });
    }
  }
  return NextResponse.json({ success: true });
}
