import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { platformAccess } from "@/lib/platformAccess";
import { rateLimit } from "@/lib/rateLimit";
import { revokeSessions } from "@/lib/sessions";
import { audit } from "@/lib/audit";

/** A platform user (super admin or assistant) changes their own sign-in password; their other devices are signed out. */
export async function POST(request: NextRequest) {
  const s = await platformAccess(request);
  if (!s) return NextResponse.json({ error: "Unauthorized", code: "ACC-020" }, { status: 401 });
  if (!(await rateLimit(`platform-pw:${s.userId}`, 8, 15 * 60_000))) return NextResponse.json({ error: "Too many tries. Wait a few minutes.", code: "ACC-021" }, { status: 429 });
  const b = await request.json().catch(() => ({}));
  const current = typeof b.current === "string" ? b.current : "";
  const next = typeof b.next === "string" ? b.next : "";
  if (next.length < 8 || next.length > 100) return NextResponse.json({ error: "Password: at least 8 characters.", code: "ACC-022", field: "next" }, { status: 400 });
  if (next === current) return NextResponse.json({ error: "The new password must be different from the current one.", code: "ACC-023", field: "next" }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { id: s.userId } });
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) return NextResponse.json({ error: "The current password is wrong.", code: "ACC-024", field: "current" }, { status: 403 });
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 12), passwordTemp: false } });
  await revokeSessions({ userId: user.id, exceptId: s.sid }, "self");
  await audit(null, { name: s.name, role: "PLATFORM" }, "access.change", "platform password changed", user.id);
  return NextResponse.json({ success: true });
}
