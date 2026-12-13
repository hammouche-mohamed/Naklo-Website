import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { platformAccess } from "@/lib/platformAccess";
import { randomCode, tempPassword } from "@/lib/credentials";
import { createNotification } from "@/lib/notifications";
import { clearLock } from "@/lib/lock";
import { audit } from "@/lib/audit";

/**
 * Access recovery for a restaurant, by the platform admin (for owners who forgot a password or a code).
 * Every new secret is generated here and shown ONCE; nothing old is ever readable.
 * (The owner's sign-in password itself is reset with PATCH { resetPassword: true } on the restaurant.)
 */
const superOnly = (request: NextRequest) => platformAccess(request, "restaurants_access");

/** The owner's e-mail and the waiter accounts (names only: codes are never shown). */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await superOnly(request))) return NextResponse.json({ error: "Unauthorized", code: "RMG-001" }, { status: 401 });
  const { id } = await params;
  const r = await prisma.restaurant.findUnique({
    where: { id },
    select: { users: { where: { role: "RESTAURANT_OWNER" }, select: { email: true }, take: 1 }, staff: { select: { id: true, name: true, active: true }, orderBy: { name: "asc" } } },
  });
  if (!r) return NextResponse.json({ error: "Not found", code: "RMG-002" }, { status: 404 });
  return NextResponse.json({ ownerEmail: r.users[0]?.email ?? null, staff: r.staff });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actorSession = await superOnly(request);
  if (!actorSession) return NextResponse.json({ error: "Unauthorized", code: "RMG-003" }, { status: 401 });
  const who = actorSession.name;
  try {
    const { id } = await params;
    const b = await request.json().catch(() => ({}));
    const r = await prisma.restaurant.findUnique({ where: { id }, include: { users: { where: { role: "RESTAURANT_OWNER" }, take: 1 } } });
    if (!r) return NextResponse.json({ error: "Restaurant not found", code: "RMG-004" }, { status: 404 });
    // a reset ends every session signed in before it (a leaked password or code stops working everywhere), and is journaled
    const endSessions = async (what: string) => {
      await prisma.restaurant.update({ where: { id }, data: { sessionEpoch: { increment: 1 } } });
      clearLock(id);
      await audit(id, { name: who ?? "Naklo", role: "PLATFORM" }, "access.reset", what);
    };
    const tell = (description: string) => createNotification({ restaurantId: id, type: "staff_announcement", title: "Accès modifié par l'équipe Naklo", description, recipientRole: "OWNER" }).catch(() => null);

    // the "Gestion" (admin area) password
    if (b.action === "adminPassword") {
      const pw = tempPassword();
      await prisma.restaurant.update({ where: { id }, data: { adminPassword: await bcrypt.hash(pw, 10), accessTemp: true } });
      await endSessions("Management password reset");
      await tell("Le mot de passe « Gestion » a été réinitialisé.");
      return NextResponse.json({ success: true, credentials: { "Mot de passe Gestion": pw } });
    }

    // kitchen / waiter station codes
    if (b.action === "codes") {
      const which = b.which === "kitchen" || b.which === "waiter" ? b.which : "both";
      const data: { kitchenCode?: string; waiterCode?: string } = {};
      // station codes are unique across the platform; never equal to a waiter's personal code or to each other
      const fresh = async (avoid: (string | null | undefined)[]) => {
        for (;;) {
          const c = randomCode();
          if (avoid.includes(c)) continue;
          if (await prisma.restaurant.findFirst({ where: { OR: [{ kitchenCode: c }, { waiterCode: c }] }, select: { id: true } })) continue;
          if (await prisma.staffMember.findFirst({ where: { restaurantId: id, code: c }, select: { id: true } })) continue;
          return c;
        }
      };
      if (which !== "waiter") data.kitchenCode = await fresh([r.waiterCode]);
      if (which !== "kitchen") data.waiterCode = await fresh([data.kitchenCode ?? r.kitchenCode]);
      await prisma.restaurant.update({ where: { id }, data: { ...data, accessTemp: true } });
      await endSessions(`Station codes reset (${which})`);
      await tell(which === "kitchen" ? "Le code cuisine a été changé." : which === "waiter" ? "Le code serveur a été changé." : "Les codes cuisine et serveur ont été changés.");
      return NextResponse.json({ success: true, credentials: { ...(data.kitchenCode ? { "Code cuisine": data.kitchenCode } : {}), ...(data.waiterCode ? { "Code serveur": data.waiterCode } : {}) } });
    }

    // a waiter's personal code
    if (b.action === "staffCode") {
      const s = await prisma.staffMember.findFirst({ where: { id: String(b.staffId ?? ""), restaurantId: id } });
      if (!s) return NextResponse.json({ error: "Waiter not found", code: "RMG-005" }, { status: 404 });
      let c = randomCode();
      while ((await prisma.staffMember.findFirst({ where: { restaurantId: id, code: c } })) || c === r.kitchenCode || c === r.waiterCode) c = randomCode();
      await prisma.staffMember.update({ where: { id: s.id }, data: { code: c, activeSessionId: null } });
      await endSessions(`Waiter code reset (${s.name})`);
      await tell(`Le code personnel de ${s.name} a été changé.`);
      return NextResponse.json({ success: true, credentials: { [`Code de ${s.name}`]: c } });
    }

    // a new sign-in e-mail (lost mailbox, typo at sign-up)
    if (b.action === "ownerEmail") {
      const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Invalid e-mail address", code: "RMG-006" }, { status: 400 });
      const owner = r.users[0];
      if (!owner) return NextResponse.json({ error: "This restaurant has no owner account.", code: "RMG-007" }, { status: 404 });
      if (await prisma.user.findFirst({ where: { email, NOT: { id: owner.id } } })) return NextResponse.json({ error: "This e-mail already has an account.", code: "RMG-008" }, { status: 409 });
      await prisma.user.update({ where: { id: owner.id }, data: { email } });
      await endSessions("Owner sign-in e-mail changed");
      await tell("L'adresse e-mail de connexion a été changée.");
      return NextResponse.json({ success: true, credentials: { "Nouvel e-mail": email } });
    }

    return NextResponse.json({ error: "Invalid action", code: "RMG-009" }, { status: 400 });
  } catch (error) {
    console.error("[RESTAURANT_ACCESS]", error);
    return NextResponse.json({ error: "Server error", code: "RMG-010" }, { status: 500 });
  }
}
