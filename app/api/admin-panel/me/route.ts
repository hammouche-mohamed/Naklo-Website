import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { platformAccess } from "@/lib/platformAccess";

/** Who is in the console, and what the screens may show (the real checks stay on every API). */
export async function GET(request: NextRequest) {
  const s = await platformAccess(request);
  if (!s) return NextResponse.json({ error: "Unauthorized", code: "MEP-001" }, { status: 401 });
  const u = await prisma.user.findUnique({ where: { id: s.userId }, select: { passwordTemp: true } });
  return NextResponse.json({ role: s.isSuper ? "SUPER_ADMIN" : "PLATFORM_ASSISTANT", name: s.name, email: s.email, permissions: [...s.perms], passwordTemp: !!u?.passwordTemp });
}
