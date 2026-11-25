import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { platformAccess, forgetAssistant, parsePerms } from "@/lib/platformAccess";
import { isPerm, type Perm } from "@/lib/platformPerms";
import { revokeSessions } from "@/lib/sessions";
import { tempPassword } from "@/lib/credentials";
import { audit } from "@/lib/audit";
import { clean } from "@/lib/logFilters";

/**
 * The super admin's assistants (role PLATFORM_ASSISTANT). Only the super admin can list / create / change / remove them:
 * an assistant can never create another account or widen its own permissions.
 *   GET                                     the list
 *   POST   { name, email, password?, permissions }   create (a password is generated when none is typed; shown ONCE)
 *   PATCH  { id, permissions? | disabled? | resetPassword? | name? }
 *   DELETE ?id=
 */
const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const cleanPerms = (v: unknown): Perm[] => (Array.isArray(v) ? [...new Set(v.filter(isPerm))] : []);
const actor = (name: string | undefined) => ({ name: name ?? "Super admin", role: "PLATFORM" as const });

export async function GET(request: NextRequest) {
  if (!(await platformAccess(request, "super"))) return NextResponse.json({ error: "Unauthorized", code: "AST-001" }, { status: 401 });
  const users = await prisma.user.findMany({ where: { role: "PLATFORM_ASSISTANT" }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, email: true, permissions: true, disabledAt: true, passwordTemp: true, createdAt: true } });
  const last = await prisma.authSession.groupBy({ by: ["userId"], where: { userId: { in: users.map((u) => u.id) } }, _max: { lastSeenAt: true } });
  const seen = new Map(last.map((l) => [l.userId, l._max.lastSeenAt]));
  return NextResponse.json({ assistants: users.map(({ permissions, ...u }) => ({ ...u, permissions: parsePerms(permissions), lastSeenAt: seen.get(u.id) ?? null })) });
}

export async function POST(request: NextRequest) {
  const s = await platformAccess(request, "super");
  if (!s) return NextResponse.json({ error: "Unauthorized", code: "AST-002" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const name = clean(b.name, 80);
  const email = clean(b.email, 190).toLowerCase();
  if (!name) return NextResponse.json({ error: "Enter a name.", code: "AST-003", field: "name" }, { status: 400 });
  if (!MAIL.test(email)) return NextResponse.json({ error: "Enter a valid e-mail address.", code: "AST-004", field: "email" }, { status: 400 });
  const typed = typeof b.password === "string" && b.password ? b.password : "";
  if (typed && (typed.length < 8 || typed.length > 100)) return NextResponse.json({ error: "Password: at least 8 characters.", code: "AST-005", field: "password" }, { status: 400 });
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) return NextResponse.json({ error: "This e-mail already has an account.", code: "AST-006", field: "email" }, { status: 409 });
  const permissions = cleanPerms(b.permissions);
  const password = typed || tempPassword();
  const u = await prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 12), role: "PLATFORM_ASSISTANT", permissions: JSON.stringify(permissions), passwordTemp: true } });
  await audit(null, actor(s.name), "assistant.create", `${name} <${email}>: ${permissions.join(", ") || "no permission"}`, u.id);
  return NextResponse.json({ success: true, id: u.id, credentials: { email, password } });
}

export async function PATCH(request: NextRequest) {
  const s = await platformAccess(request, "super");
  if (!s) return NextResponse.json({ error: "Unauthorized", code: "AST-007" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const id = String(b.id ?? "");
  const u = await prisma.user.findFirst({ where: { id, role: "PLATFORM_ASSISTANT" } });
  if (!u) return NextResponse.json({ error: "Not found", code: "AST-008" }, { status: 404 });
  const data: Record<string, unknown> = {};
  let password: string | undefined;
  if (typeof b.name === "string" && clean(b.name, 80)) data.name = clean(b.name, 80);
  if (b.permissions !== undefined) data.permissions = JSON.stringify(cleanPerms(b.permissions));
  if (typeof b.disabled === "boolean") data.disabledAt = b.disabled ? new Date() : null;
  if (b.resetPassword) {
    password = tempPassword();
    data.passwordHash = await bcrypt.hash(password, 12);
    data.passwordTemp = true;
  }
  await prisma.user.update({ where: { id }, data });
  forgetAssistant(id);
  // a disabled account, or a reset password, ends every device that was signed in
  if (b.disabled === true || password) await revokeSessions({ userId: id }, "platform");
  if (b.permissions !== undefined) await audit(null, actor(s.name), "assistant.permissions", `${u.name}: ${cleanPerms(b.permissions).join(", ") || "no permission"}`, id);
  if (typeof b.disabled === "boolean") await audit(null, actor(s.name), b.disabled ? "assistant.disable" : "assistant.enable", u.name, id);
  if (password) await audit(null, actor(s.name), "assistant.reset_password", u.name, id);
  return NextResponse.json({ success: true, ...(password ? { credentials: { email: u.email, password } } : {}) });
}

export async function DELETE(request: NextRequest) {
  const s = await platformAccess(request, "super");
  if (!s) return NextResponse.json({ error: "Unauthorized", code: "AST-009" }, { status: 401 });
  const id = clean(request.nextUrl.searchParams.get("id"), 40);
  const u = await prisma.user.findFirst({ where: { id, role: "PLATFORM_ASSISTANT" } });
  if (!u) return NextResponse.json({ error: "Not found", code: "AST-010" }, { status: 404 });
  await revokeSessions({ userId: id }, "platform");
  await prisma.user.delete({ where: { id } });
  forgetAssistant(id);
  await audit(null, actor(s.name), "assistant.delete", `${u.name} <${u.email}>`, id);
  return NextResponse.json({ success: true });
}
