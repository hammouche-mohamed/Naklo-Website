import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { platformAccess } from "@/lib/platformAccess";
import { rateLimit } from "@/lib/rateLimit";
import { audit } from "@/lib/audit";

/** A platform user changes their own sign-in e-mail (requires current password). */
export async function POST(request: NextRequest) {
  const s = await platformAccess(request);
  if (!s) return NextResponse.json({ error: "Unauthorized", code: "ACC-030" }, { status: 401 });
  if (!(await rateLimit(`platform-email:${s.userId}`, 6, 15 * 60_000))) return NextResponse.json({ error: "Too many tries. Wait a few minutes.", code: "ACC-031" }, { status: 429 });

  const b = await request.json().catch(() => ({}));
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const password = typeof b.password === "string" ? b.password : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Adresse e-mail invalide.", code: "ACC-032" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: s.userId } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return NextResponse.json({ error: "Le mot de passe actuel est incorrect.", code: "ACC-033" }, { status: 403 });
  }
  if (email === user.email.toLowerCase()) return NextResponse.json({ error: "C’est déjà votre adresse e-mail.", code: "ACC-034" }, { status: 400 });
  if (await prisma.user.findFirst({ where: { email, NOT: { id: user.id } } })) {
    return NextResponse.json({ error: "Cette adresse e-mail est déjà utilisée.", code: "ACC-035" }, { status: 409 });
  }

  await prisma.user.update({ where: { id: user.id }, data: { email } });
  await audit(null, { name: s.name, role: "PLATFORM" }, "access.change", `platform e-mail changed to ${email}`, user.id);
  return NextResponse.json({ success: true, email });
}
