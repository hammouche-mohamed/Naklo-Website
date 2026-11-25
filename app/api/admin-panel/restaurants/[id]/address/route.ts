import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { platformAccess } from "@/lib/platformAccess";
import { audit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { slugProblem, restaurantOrigin } from "@/lib/hosts";
import { setAddressByPlatform, releaseAddress } from "@/lib/address";

/**
 * The platform's hand on a restaurant's address (the owner has one free choice; everything else is here).
 *   GET  ?check=name    is this name usable for this restaurant? (free / held by another restaurant / an old address of another)
 *   POST { slug, keepOld? }       set the address (keepOld: the previous one keeps redirecting, default true)
 *   POST { action: "release" }    take the address back: the name is free again, the restaurant is unreachable by name until you set a new one
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await platformAccess(request, "addresses"))) return NextResponse.json({ error: "Unauthorized", code: "ADR-120" }, { status: 401 });
  const { id } = await params;
  const name = (request.nextUrl.searchParams.get("check") ?? "").trim().toLowerCase();
  const r = await prisma.restaurant.findUnique({ where: { id }, select: { slug: true } });
  if (!r) return NextResponse.json({ error: "Restaurant not found.", code: "ADR-121" }, { status: 404 });
  if (!name) return NextResponse.json({ error: "Type a name.", code: "ADR-122" }, { status: 400 });
  const bad = slugProblem(name);
  if (bad) return NextResponse.json({ name, result: bad });
  if (name === r.slug) return NextResponse.json({ name, result: "same" });
  const [holder, alias] = await Promise.all([prisma.restaurant.findUnique({ where: { slug: name }, select: { id: true, name: true } }), prisma.slugAlias.findUnique({ where: { slug: name } })]);
  if (holder && holder.id !== id) return NextResponse.json({ name, result: "held", holder: holder.name });
  if (alias && alias.restaurantId !== id) {
    const other = await prisma.restaurant.findUnique({ where: { id: alias.restaurantId }, select: { name: true } });
    return NextResponse.json({ name, result: "old", holder: other?.name ?? "?" });
  }
  return NextResponse.json({ name, result: "ok" });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await platformAccess(request, "addresses");
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "ADR-123" }, { status: 401 });
  const { id } = await params;
  const b = await request.json().catch(() => ({}));
  const r = await prisma.restaurant.findUnique({ where: { id }, select: { id: true, slug: true } });
  if (!r) return NextResponse.json({ error: "Restaurant not found.", code: "ADR-129" }, { status: 404 });
  const actor = { name: session.name ?? "Naklo", role: "PLATFORM" as const };

  if (b.action === "release") {
    const done = await releaseAddress(id);
    if (!done.ok) return NextResponse.json({ error: "Could not release the address.", code: "ADR-124" }, { status: 500 });
    await audit(id, actor, "address.release", `${done.old} released by the platform`);
    await createNotification({
      restaurantId: id,
      type: "staff_announcement",
      title: "Adresse retirée · Address removed · تم سحب العنوان",
      description: `Votre adresse ${done.old} a été retirée par notre équipe. Contactez-nous pour en recevoir une nouvelle. / Your address ${done.old} was removed by our team. Contact us to get a new one. / تم سحب عنوانك ${done.old} من طرف فريقنا. تواصل معنا للحصول على عنوان جديد.`,
      recipientRole: "OWNER",
    }).catch(() => {});
    return NextResponse.json({ success: true });
  }

  const slug = String(b.slug ?? "").trim().toLowerCase();
  const done = await setAddressByPlatform(id, slug, b.keepOld !== false);
  if (!done.ok) {
    if (done.reason === "format") return NextResponse.json({ error: "3 to 30 characters: lowercase letters, digits and hyphens (not at the start or end).", code: "ADR-125" }, { status: 400 });
    if (done.reason === "reserved") return NextResponse.json({ error: "This name is reserved for the platform.", code: "ADR-126" }, { status: 400 });
    if (done.reason === "same") return NextResponse.json({ error: "This is already its address.", code: "ADR-127" }, { status: 400 });
    const msg = done.holder ? `This name belongs to another restaurant (${done.holder}). Change that one first.` : "This name is taken.";
    return NextResponse.json({ error: msg, code: "ADR-128" }, { status: 409 });
  }
  await audit(id, actor, "address.set", `${done.old} -> ${slug}${b.keepOld === false ? " (old name freed)" : ""}${done.tookFrom ? ` (taken over from the old address of ${done.tookFrom})` : ""}`);
  await createNotification({
    restaurantId: id,
    type: "staff_announcement",
    title: "Adresse mise à jour · Address updated · تم تحديث العنوان",
    description: `Votre adresse est maintenant ${restaurantOrigin(slug)?.replace(/^https?:\/\//, "") ?? slug}. Vos QR codes et cartes NFC continuent de fonctionner. / Your address is now ${restaurantOrigin(slug)?.replace(/^https?:\/\//, "") ?? slug}. Your QR codes and NFC cards keep working. / عنوانك الآن ${restaurantOrigin(slug)?.replace(/^https?:\/\//, "") ?? slug}. رموز QR وبطاقات NFC تواصل العمل.`,
    recipientRole: "OWNER",
  }).catch(() => {});
  return NextResponse.json({ success: true, slug, origin: restaurantOrigin(slug), tookFrom: done.tookFrom });
}
