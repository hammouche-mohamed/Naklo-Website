import { NextRequest, NextResponse } from "next/server";
import { blockedResponse } from "@/lib/security";
import { getSessionFromRequest } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { logAccess } from "@/lib/accessLog";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { resetCodeEmail } from "@/lib/emails";
import { issueCode } from "@/lib/resetCodes";

/**
 * The owner forgot the management (owner) password. They are signed in to the restaurant account but have not opened the management area:
 * they type the restaurant e-mail again, a code is sent to it, and the next step (confirm) sets a new password.
 */
export async function POST(request: NextRequest) {
  const blocked = await blockedResponse(request.headers);
  if (blocked) return blocked;
  const session = await getSessionFromRequest(request);
  if (!session?.restaurantId || session.role !== "RESTAURANT_OWNER") return NextResponse.json({ error: "Unauthorized", code: "AUT-035" }, { status: 401 });
  if (!(await rateLimit(`admin-reset:${session.userId}`, 4, 15 * 60_000))) return NextResponse.json({ error: "Too many requests  -  try again later.", code: "AUT-036" }, { status: 429 });

  const b = await request.json().catch(() => ({}));
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!email || email !== session.email.trim().toLowerCase()) {
    logAccess({ kind: "locked", email: session.email, restaurantId: session.restaurantId, detail: "Management reset: wrong restaurant e-mail typed", headers: request.headers });
    return NextResponse.json({ error: "This is not the restaurant e-mail.", code: "AUT-037" }, { status: 400 });
  }
  const restaurant = await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { name: true } });
  const code = await issueCode(session.userId, "admin");
  if (!code) return NextResponse.json({ error: "A code was just sent. Wait a minute before asking for another.", code: "AUT-038" }, { status: 429 });
  const res = await sendMail({ to: session.email, ...resetCodeEmail({ code, purpose: "admin", restaurant: restaurant?.name }) });
  logAccess({ kind: "reset", email: session.email, restaurantId: session.restaurantId, role: "OWNER", detail: res.ok ? "Management reset code sent" : `Management reset code NOT sent: ${res.error}`, headers: request.headers });
  if (!res.ok) return NextResponse.json({ error: "The e-mail could not be sent. Contact Naklo support.", code: "AUT-039" }, { status: 502 });
  return NextResponse.json({ success: true });
}
