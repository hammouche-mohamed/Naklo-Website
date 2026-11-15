import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPlatformSettings } from "@/lib/platform";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { sendMail } from "@/lib/mailer";
import { supportReplyEmail } from "@/lib/emails";
import { billingRecipient } from "@/lib/reminders";

async function isSuper(request: NextRequest) {
  return (await getSessionFromRequest(request))?.role === "SUPER_ADMIN";
}

/** Inbox: every restaurant's conversations, unread first (?id=... opens one conversation). */
export async function GET(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "SUP-001" }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id");
  if (id) {
    const thread = await prisma.supportThread.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: "asc" } }, restaurant: { select: { name: true, slug: true } } } });
    if (!thread) return NextResponse.json({ error: "Not found", code: "SUP-002" }, { status: 404 });
    await prisma.supportMessage.updateMany({ where: { threadId: id, sender: "OWNER", readByAdmin: false }, data: { readByAdmin: true } });
    return NextResponse.json({ thread });
  }
  const threads = await prisma.supportThread.findMany({
    orderBy: { lastMessageAt: "desc" },
    take: 200,
    include: { restaurant: { select: { name: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1 }, _count: { select: { messages: { where: { sender: "OWNER", readByAdmin: false } } } } },
  });
  // an owner's message left unanswered for longer than the promised reply time is "late"
  const replyHours = (await getPlatformSettings()).supportReplyHours;
  const limit = new Date(Date.now() - replyHours * 3_600_000);
  const lateIds = new Set((await prisma.supportMessage.findMany({ where: { sender: "OWNER", readByAdmin: false, createdAt: { lt: limit }, thread: { status: "open" } }, select: { threadId: true } })).map((m) => m.threadId));
  const rows = threads.map((t) => ({ id: t.id, restaurant: t.restaurant.name, subject: t.subject, status: t.status, lastMessageAt: t.lastMessageAt, unread: t._count.messages, late: lateIds.has(t.id), preview: t.messages[0]?.body.slice(0, 120) ?? "" }));
  return NextResponse.json({ threads: rows, unread: rows.reduce((n, t) => n + t.unread, 0), late: rows.filter((t) => t.late).length, replyHours });
}

/** Reply to a restaurant: they get an in-app alert, and an e-mail when e-mail is set up. */
export async function POST(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "SUP-003" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const body = typeof b.body === "string" ? b.body.trim().slice(0, 4000) : "";
  const thread = await prisma.supportThread.findUnique({ where: { id: String(b.threadId ?? "") }, include: { restaurant: { select: { id: true, name: true } } } });
  if (!thread || !body) return NextResponse.json({ error: "Write your reply first.", code: "SUP-004" }, { status: 400 });
  await prisma.$transaction([
    prisma.supportMessage.create({ data: { threadId: thread.id, sender: "ADMIN", body, readByAdmin: true } }),
    prisma.supportThread.update({ where: { id: thread.id }, data: { lastMessageAt: new Date() } }),
  ]);
  await createNotification({ restaurantId: thread.restaurant.id, type: "support_reply", title: "Réponse de l'équipe Naklo", description: thread.subject, recipientRole: "OWNER" });
  let emailed = false;
  try {
    const to = await billingRecipient(thread.restaurant.id);
    if (to) {
      const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") || request.nextUrl.origin;
      emailed = (await sendMail({ to, ...supportReplyEmail({ restaurant: thread.restaurant.name, subject: thread.subject, body, url: `${base}/support` }) })).ok;
    }
  } catch {}
  return NextResponse.json({ success: true, emailed });
}

/** Close or reopen a conversation. */
export async function PATCH(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "SUP-005" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const r = await prisma.supportThread.updateMany({ where: { id: String(b.id ?? "") }, data: { status: b.status === "closed" ? "closed" : "open" } });
  return r.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found", code: "SUP-006" }, { status: 404 });
}
