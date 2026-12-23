import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession, signToken, COOKIE_NAME, sessionCookie } from "@/lib/auth";
import { audit, actorOf } from "@/lib/audit";
import { rateLimit } from "@/lib/rateLimit";
import { restaurantOrigin, subdomainsEnabled, ROOT_HOST } from "@/lib/hosts";
import { slugStatus, applySlugChange } from "@/lib/address";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "ADR-101" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "ADR-102" }, { status: 403 }) };
  return { session, restaurantId: session.restaurantId };
}

const refuse = (s: "format" | "reserved" | "taken") =>
  s === "format"
    ? NextResponse.json({ error: "3 to 30 characters: lowercase letters, digits and hyphens (not at the start or end).", code: "ADR-108" }, { status: 400 })
    : s === "reserved"
      ? NextResponse.json({ error: "This name is reserved.", code: "ADR-109" }, { status: 400 })
      : NextResponse.json({ error: "This name is already taken.", code: "ADR-110" }, { status: 409 });

/** GET            -> the restaurant's address, whether the free first choice is still available, and its change request (if any).
 *  GET ?check=abc -> is "abc" free? */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const r = await prisma.restaurant.findUnique({ where: { id: g.restaurantId }, select: { slug: true, slugChosenAt: true, slugReleaseAt: true, slugReleasedAt: true } });
  if (!r) return NextResponse.json({ error: "Not found", code: "ADR-103" }, { status: 404 });
  const check = request.nextUrl.searchParams.get("check");
  if (check !== null) {
    if (!(await rateLimit(`sub-check:${g.restaurantId}`, 60, 60_000))) return NextResponse.json({ error: "Too many requests.", code: "ADR-104" }, { status: 429 });
    const name = check.trim().toLowerCase();
    return NextResponse.json({ name, result: name === r.slug ? "same" : await slugStatus(name, g.restaurantId) });
  }
  const [pending, last] = await Promise.all([
    prisma.addressRequest.findFirst({ where: { restaurantId: g.restaurantId, status: "pending" }, orderBy: { createdAt: "desc" } }),
    prisma.addressRequest.findFirst({ where: { restaurantId: g.restaurantId, status: { in: ["approved", "rejected"] } }, orderBy: { decidedAt: "desc" } }),
  ]);
  // free: the one free choice is still available (trial or paid) · locked: later changes go through a request
  const mode = r.slugChosenAt ? "locked" : "free";
  return NextResponse.json({
    enabled: subdomainsEnabled,
    root: ROOT_HOST,
    slug: r.slug,
    origin: restaurantOrigin(r.slug),
    mode,
    releaseAt: r.slugReleaseAt, // trial over, never paid: the address is taken back on this date
    released: !!r.slugReleasedAt && !r.slugChosenAt, // the address was taken back: choose a new one
    pending: pending ? { id: pending.id, newSlug: pending.newSlug, reason: pending.reason, createdAt: pending.createdAt } : null,
    last: last ? { status: last.status, newSlug: last.newSlug, note: last.note, decidedAt: last.decidedAt } : null,
  });
}

/**
 * { slug }                  free mode: take the address right now (this happens once).
 * { slug, reason }          locked mode: ask the platform to change it (a person reviews it).
 * { action: "cancel" }      withdraw the pending request.
 */
export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  if (!(await rateLimit(`sub-change:${g.restaurantId}`, 8, 60 * 60_000))) return NextResponse.json({ error: "Too many tries. Try again later.", code: "ADR-105" }, { status: 429 });
  const b = await request.json().catch(() => ({}));
  const r = await prisma.restaurant.findUnique({ where: { id: g.restaurantId }, select: { slug: true, name: true, slugChosenAt: true } });
  if (!r) return NextResponse.json({ error: "Not found", code: "ADR-103" }, { status: 404 });
  const actor = actorOf(g.session);

  if (b.action === "cancel") {
    const n = await prisma.addressRequest.updateMany({ where: { restaurantId: g.restaurantId, status: "pending" }, data: { status: "canceled", decidedAt: new Date() } });
    return n.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "No pending request.", code: "ADR-113" }, { status: 404 });
  }

  if (b.action === "keep") {
    if (r.slugChosenAt) return NextResponse.json({ error: "Your address is already confirmed.", code: "ADR-114" }, { status: 400 });
    await prisma.restaurant.update({ where: { id: g.restaurantId }, data: { slugChosenAt: new Date(), slugReleaseAt: null } });
    await audit(g.restaurantId, actor, "settings.address", `${r.slug} (kept initial address)`);
    return NextResponse.json({ success: true, slug: r.slug, origin: restaurantOrigin(r.slug) });
  }

  const slug = String(b.slug ?? "").trim().toLowerCase();
  if (slug === r.slug) return NextResponse.json({ error: "This is already your address.", code: "ADR-107" }, { status: 400 });
  const s = await slugStatus(slug, g.restaurantId);
  if (s !== "ok") return refuse(s);

  // ── the one free choice ──
  if (!r.slugChosenAt) {
    const done = await applySlugChange(g.restaurantId, slug);
    if (!done.ok) return refuse("taken");
    await audit(g.restaurantId, actor, "settings.address", `${done.old} -> ${slug} (first choice)`);
    const res = NextResponse.json({ success: true, slug, origin: restaurantOrigin(slug) });
    res.cookies.set(COOKIE_NAME, await signToken({ ...g.session, restaurantSlug: slug }), sessionCookie(g.session.selectedRole));
    return res;
  }

  // ── later changes: a request with a reason ──
  const reason = String(b.reason ?? "").trim().slice(0, 300);
  if (reason.length < 5) return NextResponse.json({ error: "Tell us why you want to change your address (a few words).", code: "ADR-112" }, { status: 400 });
  if (await prisma.addressRequest.findFirst({ where: { restaurantId: g.restaurantId, status: "pending" }, select: { id: true } })) return NextResponse.json({ error: "You already have a request waiting for an answer.", code: "ADR-111" }, { status: 409 });
  await prisma.addressRequest.create({ data: { restaurantId: g.restaurantId, currentSlug: r.slug, newSlug: slug, reason } });
  // it also lands in the platform inbox, where the team already looks every day
  await prisma.supportThread.create({ data: { restaurantId: g.restaurantId, subject: `Changement d'adresse : ${r.slug} → ${slug}`, messages: { create: { sender: "OWNER", body: `${r.name} demande à changer son adresse de ${r.slug} à ${slug}.\n\nRaison : ${reason}`, readByOwner: true } } } }).catch(() => {});
  await audit(g.restaurantId, actor, "settings.address_request", `${r.slug} -> ${slug}: ${reason}`);
  return NextResponse.json({ success: true, requested: true });
}
