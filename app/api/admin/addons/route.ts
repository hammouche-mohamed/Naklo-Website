import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const RESERVED = new Set(["www", "app", "admin", "api", "mail", "support", "status", "naklo"]);

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "ADD-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "ADD-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/** Add-ons state: whether the plan includes a custom domain, and the domain set (if any). */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const r = await prisma.restaurant.findUnique({ where: { id: g.restaurantId }, select: { plan: true, isTrial: true, customDomain: true, customDomainStatus: true } });
  const [plan, top] = await Promise.all([prisma.platformPlan.findUnique({ where: { id: r?.plan ?? "" } }), prisma.platformPlan.findFirst({ where: { customDomain: true }, orderBy: { priceDzd: "asc" } })]);
  return NextResponse.json({ domainIncluded: !!plan?.customDomain && !r?.isTrial, domainPlanName: top?.name ?? null, customDomain: r?.customDomain ?? null, customDomainStatus: r?.customDomainStatus ?? null });
}

/**
 * { type: "nfc" | "stand", quantity, note }  an order request for physical add-ons: it lands in the platform admin's inbox as a message.
 * { type: "domain", domain }                  set the restaurant's own address (top plan only); the platform admin verifies it.
 * { type: "domain", domain: null }            remove it.
 */
export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const b = await request.json().catch(() => ({}));

  if (b.type === "domain") {
    const r = await prisma.restaurant.findUnique({ where: { id: g.restaurantId }, select: { plan: true, isTrial: true } });
    const plan = await prisma.platformPlan.findUnique({ where: { id: r?.plan ?? "" } });
    if (!plan?.customDomain || r?.isTrial) return NextResponse.json({ error: "A custom domain is included in the top plan only, once you subscribe (not during the free trial).", code: "ADD-003" }, { status: 403 });
    if (b.domain === null || b.domain === "") {
      await prisma.restaurant.update({ where: { id: g.restaurantId }, data: { customDomain: null, customDomainStatus: null } });
      return NextResponse.json({ success: true });
    }
    const domain = String(b.domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(domain)) return NextResponse.json({ error: "Enter a valid address like menu.myrestaurant.dz", code: "ADD-004" }, { status: 400 });
    if (domain === "naklo.dz" || domain.endsWith(".naklo.dz") || RESERVED.has(domain.split(".")[0])) return NextResponse.json({ error: "This address is reserved.", code: "ADD-005" }, { status: 400 });
    if (await prisma.restaurant.findFirst({ where: { customDomain: domain, NOT: { id: g.restaurantId } }, select: { id: true } })) return NextResponse.json({ error: "This address is already used by another restaurant.", code: "ADD-006" }, { status: 409 });
    await prisma.restaurant.update({ where: { id: g.restaurantId }, data: { customDomain: domain, customDomainStatus: "pending" } });
    // tell the platform admin there is a domain to connect
    await prisma.supportThread.create({ data: { restaurantId: g.restaurantId!, subject: `Domaine personnalisé : ${domain}`, messages: { create: { sender: "OWNER", body: `Je souhaite utiliser l'adresse ${domain} pour mon menu. Merci de la connecter.`, readByOwner: true } } } });
    return NextResponse.json({ success: true, status: "pending" });
  }

  if (b.type === "nfc" || b.type === "stand") {
    if (!rateLimit(`addon:${g.restaurantId}`, 5, 60 * 60_000)) return NextResponse.json({ error: "Too many requests.", code: "ADD-007" }, { status: 429 });
    const qty = Math.max(1, Math.min(500, Math.round(Number(b.quantity) || 1)));
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";
    const label = b.type === "nfc" ? "cartes NFC" : "supports QR imprimés";
    await prisma.supportThread.create({ data: { restaurantId: g.restaurantId!, subject: `Demande : ${label} × ${qty}`, messages: { create: { sender: "OWNER", body: `Je souhaite commander ${qty} ${label}.${note ? `\n\n${note}` : ""}`, readByOwner: true } } } });
    return NextResponse.json({ success: true });
  }
  return NextResponse.json({ error: "Invalid request", code: "ADD-008" }, { status: 400 });
}
