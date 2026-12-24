import { NextRequest, NextResponse } from "next/server";
import { platformAccess } from "@/lib/platformAccess";
import { prisma } from "@/lib/db";
import { clean } from "@/lib/logFilters";
import { audit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";
import { slugStatus, applySlugChange } from "@/lib/address";

/** Address change requests from restaurants that already used their free choice.
 *  GET            -> pending requests and the latest decisions.
 *  POST { id, action: "approve" | "reject", note? } */
export async function GET(request: NextRequest) {
  if (!(await platformAccess(request, "addresses"))) return NextResponse.json({ error: "Unauthorized", code: "ARQ-001" }, { status: 401 });
  const [pending, recent] = await Promise.all([
    prisma.addressRequest.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, take: 100 }),
    prisma.addressRequest.findMany({ where: { status: { in: ["approved", "rejected"] } }, orderBy: { decidedAt: "desc" }, take: 15 }),
  ]);
  const ids = [...new Set([...pending, ...recent].map((r) => r.restaurantId))];
  const names = new Map((await prisma.restaurant.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((r) => [r.id, r.name]));
  const withName = <T extends { restaurantId: string }>(x: T) => ({ ...x, restaurantName: names.get(x.restaurantId) ?? " - " });
  return NextResponse.json({ pending: pending.map(withName), recent: recent.map(withName) });
}

export async function POST(request: NextRequest) {
  const session = await platformAccess(request, "addresses");
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "ARQ-002" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const id = String(b.id ?? "");
  const note = clean(b.note, 300) || null;
  const actor = { name: session.name ?? "Naklo", role: "PLATFORM" as const };
  const req = await prisma.addressRequest.findUnique({ where: { id } });
  if (!req) return NextResponse.json({ error: "Request not found.", code: "ARQ-003" }, { status: 404 });
  if (req.status !== "pending") return NextResponse.json({ error: "This request was already handled.", code: "ARQ-004" }, { status: 409 });

  const tell = (title: string, description: string) => createNotification({ restaurantId: req.restaurantId, type: "staff_announcement", title, description, recipientRole: "OWNER" }).catch(() => {});

  const replyInChat = async (body: string) => {
    try {
      const existing = await prisma.supportThread.findFirst({
        where: {
          restaurantId: req.restaurantId,
          OR: [
            { subject: { contains: req.newSlug } },
            { subject: { contains: "adresse" } },
            { subject: { contains: "address" } },
          ],
        },
        orderBy: { lastMessageAt: "desc" },
      });
      if (existing) {
        await prisma.$transaction([
          prisma.supportMessage.create({ data: { threadId: existing.id, sender: "ADMIN", body, readByAdmin: true } }),
          prisma.supportThread.update({ where: { id: existing.id }, data: { lastMessageAt: new Date() } }),
        ]);
      } else {
        await prisma.supportThread.create({
          data: {
            restaurantId: req.restaurantId,
            subject: `Changement d'adresse : ${req.currentSlug} → ${req.newSlug}`,
            messages: { create: { sender: "ADMIN", body, readByAdmin: true } },
          },
        });
      }
    } catch {}
  };

  if (b.action === "reject") {
    const done = await prisma.addressRequest.updateMany({ where: { id, status: "pending" }, data: { status: "rejected", note, decidedAt: new Date() } });
    if (!done.count) return NextResponse.json({ error: "This request was already handled.", code: "ARQ-004" }, { status: 409 });
    await audit(req.restaurantId, actor, "address.reject", `${req.currentSlug} -> ${req.newSlug}${note ? `: ${note}` : ""}`, id);
    const msg = `Votre demande « ${req.newSlug} » n'a pas été acceptée.${note ? ` ${note}` : ""} / Your request "${req.newSlug}" was not accepted.${note ? ` ${note}` : ""} / لم يتم قبول طلبك "${req.newSlug}".${note ? ` ${note}` : ""}`;
    await tell("Changement d'adresse refusé · Address change declined · تم رفض تغيير العنوان", msg);
    await replyInChat(`Refusé / Declined : ${msg}`);
    return NextResponse.json({ success: true });
  }

  if (b.action === "approve") {
    // the name may have been taken since the request was made
    const s = await slugStatus(req.newSlug, req.restaurantId);
    if (s !== "ok") return NextResponse.json({ error: s === "taken" ? "This name was taken in the meantime. Reject the request and tell the owner." : "This name is no longer valid or is reserved.", code: "ARQ-005" }, { status: 409 });
    const claimed = await prisma.addressRequest.updateMany({ where: { id, status: "pending" }, data: { status: "approved", note, decidedAt: new Date() } });
    if (!claimed.count) return NextResponse.json({ error: "This request was already handled.", code: "ARQ-004" }, { status: 409 });
    const done = await applySlugChange(req.restaurantId, req.newSlug);
    if (!done.ok) {
      await prisma.addressRequest.update({ where: { id }, data: { status: "pending", note: null, decidedAt: null } }); // nothing changed: put it back
      return NextResponse.json({ error: "The change could not be applied (the name was just taken). Try again.", code: "ARQ-006" }, { status: 409 });
    }
    await audit(req.restaurantId, actor, "address.approve", `${done.old} -> ${req.newSlug}`, id);
    const msg = `Votre nouvelle adresse est « ${req.newSlug} ». L'ancienne continue de rediriger ; vos QR codes et cartes NFC fonctionnent toujours. / Your new address is "${req.newSlug}". The old one still redirects; your QR codes and NFC cards keep working. / عنوانك الجديد هو "${req.newSlug}". العنوان القديم ما زال يعيد التوجيه ورموز QR وبطاقات NFC تعمل كالمعتاد.`;
    await tell("Adresse modifiée · Address changed · تم تغيير العنوان", msg);
    await replyInChat(`Accepté / Approved : ${msg}`);
    return NextResponse.json({ success: true });
  }
  return NextResponse.json({ error: "Invalid action", code: "ARQ-007" }, { status: 400 });
}
