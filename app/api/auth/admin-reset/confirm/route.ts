import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { blockedResponse } from "@/lib/security";
import { getSessionFromRequest } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { logAccess } from "@/lib/accessLog";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { passwordChangedEmail } from "@/lib/emails";
import { checkCode } from "@/lib/resetCodes";
import { audit } from "@/lib/audit";
import { loginSucceeded } from "@/lib/loginGuard";

/** Second step: the e-mailed code and the new management (owner) password. */
export async function POST(request: NextRequest) {
  const blocked = await blockedResponse(request.headers);
  if (blocked) return blocked;
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId || session.role !== "RESTAURANT_OWNER") return NextResponse.json({ error: "Unauthorized", code: "AUT-040" }, { status: 401 });
  if (!(await rateLimit(`admin-reset-ok:${session.userId}`, 10, 15 * 60_000))) return NextResponse.json({ error: "Too many requests  -  try again later.", code: "AUT-041" }, { status: 429 });

  const b = await request.json().catch(() => ({}));
  const code = typeof b.code === "string" ? b.code.replace(/\s/g, "") : "";
  const password = typeof b.password === "string" ? b.password : "";
  if (!/^\d{6}$/.test(code)) return NextResponse.json({ error: "The code has 6 digits.", code: "AUT-042" }, { status: 400 });
  if (password.length < 8 || password.length > 100) return NextResponse.json({ error: "Password: at least 8 characters.", code: "AUT-043", field: "password" }, { status: 400 });
  if ((await checkCode(session.userId, "admin", code)) !== "ok") {
    logAccess({ kind: "locked", email: session.email, restaurantId: session.restaurantId, detail: "Management reset: wrong or expired code", headers: request.headers });
    return NextResponse.json({ error: "This code is wrong or has expired. Ask for a new one.", code: "AUT-044" }, { status: 400 });
  }

  await prisma.restaurant.update({ where: { id: session.restaurantId }, data: { adminPassword: await bcrypt.hash(password, 10), accessTemp: false } });
  loginSucceeded(`role:${session.userId}`); // wrong-password waiting time is over
  await audit(session.restaurantId, { name: session.name ?? "Owner", role: "OWNER" }, "access.reset_by_email", "Management password changed with an e-mailed code");
  logAccess({ kind: "reset", email: session.email, restaurantId: session.restaurantId, role: "OWNER", detail: "Management password changed with an e-mailed code", headers: request.headers });
  sendMail({ to: session.email, ...passwordChangedEmail({ purpose: "admin" }) }).catch(() => {});
  return NextResponse.json({ success: true });
}
