import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { publicSupportInfo, getPlatformSettings } from "@/lib/platform";
import { sendMail } from "@/lib/mailer";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "SUP-007" }, { status: 401 }) };
  // only the owner can talk to the platform operator and see their contact details
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "SUP-008" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/** The operator's contact details and this restaurant's conversations (?id=... for one conversation). */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const id = request.nextUrl.searchParams.get("id");
  if (id) {
    const thread = await prisma.supportThread.findFirst({ where: { id, restaurantId: g.restaurantId }, include: { messages: { orderBy: { createdAt: "asc" } } } });
    if (!thread) return NextResponse.json({ error: "Not found", code: "SUP-009" }, { status: 404 });
    await prisma.supportMessage.updateMany({ where: { threadId: id, sender: "ADMIN", readByOwner: false }, data: { readByOwner: true } });
    return NextResponse.json({ thread });
  }
  const threads = await prisma.supportThread.findMany({
    where: { restaurantId: g.restaurantId },
    orderBy: { lastMessageAt: "desc" },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 1 }, _count: { select: { messages: { where: { sender: "ADMIN", readByOwner: false } } } } },
  });
  return NextResponse.json({
    contact: await publicSupportInfo(),
    unread: threads.reduce((n, t) => n + t._count.messages, 0),
    threads: threads.map((t) => ({ id: t.id, subject: t.subject, status: t.status, lastMessageAt: t.lastMessageAt, unread: t._count.messages, preview: t.messages[0]?.body.slice(0, 120) ?? "" })),
  });
}

/** Write to the platform operator: a new conversation ({ subject, body }) or a reply ({ threadId, body }). */
export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const b = await request.json().catch(() => ({}));
  const body = typeof b.body === "string" ? b.body.trim().slice(0, 4000) : "";
  if (!body) return NextResponse.json({ error: "Write your message first.", code: "SUP-010" }, { status: 400 });

  if (b.threadId) {
    const t = await prisma.supportThread.findFirst({ where: { id: String(b.threadId), restaurantId: g.restaurantId } });
    if (!t) return NextResponse.json({ error: "Not found", code: "SUP-011" }, { status: 404 });
    await prisma.$transaction([
      prisma.supportMessage.create({ data: { threadId: t.id, sender: "OWNER", body, readByOwner: true } }),
      prisma.supportThread.update({ where: { id: t.id }, data: { lastMessageAt: new Date(), status: "open" } }),
    ]);
    void tellOperator(g.restaurantId!, t.subject, body);
    return NextResponse.json({ success: true, threadId: t.id });
  }
  const subject = typeof b.subject === "string" ? b.subject.trim().slice(0, 120) : "";
  if (!subject) return NextResponse.json({ error: "Give your message a subject.", code: "SUP-012" }, { status: 400 });
  const t = await prisma.supportThread.create({ data: { restaurantId: g.restaurantId, subject, messages: { create: { sender: "OWNER", body, readByOwner: true } } } });
  // a first reply in the operator's own words, right away: the owner knows it arrived and when to expect an answer
  const s = await getPlatformSettings();
  if (s.supportWelcome) await prisma.supportMessage.create({ data: { threadId: t.id, sender: "ADMIN", body: s.supportWelcome, readByAdmin: true } });
  void tellOperator(g.restaurantId!, subject, body);
  return NextResponse.json({ success: true, threadId: t.id });
}

/** E-mail the platform admin when an owner writes (best effort: the inbox in the panel always has it). */
async function tellOperator(restaurantId: string, subject: string, body: string) {
  try {
    const [s, r] = await Promise.all([getPlatformSettings(), prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { name: true } })]);
    if (!s.supportEmail) return;
    const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
    await sendMail({ to: s.supportEmail, subject: `Message de ${r?.name ?? "un restaurant"} : ${subject}`, html: `<p><b>${esc(r?.name ?? "")}</b> vous écrit :</p><blockquote style="white-space:pre-wrap">${esc(body.slice(0, 1500))}</blockquote><p>Répondez depuis le panneau plateforme, onglet « Messages ».</p>` });
  } catch {}
}
