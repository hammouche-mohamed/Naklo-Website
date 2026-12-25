import { NextRequest, NextResponse } from "next/server";
import { platformAccess } from "@/lib/platformAccess";
import { prisma } from "@/lib/db";
import { getPlatformSettings } from "@/lib/platform";
import { createNotification } from "@/lib/notifications";
import { sendMail } from "@/lib/mailer";
import { supportReplyEmail } from "@/lib/emails";
import { billingRecipient } from "@/lib/reminders";
import { publicAppOrigin, publicRequestOrigin } from "@/lib/hosts";

/** Inbox: every restaurant's conversations, unread first (?id=... opens one conversation). */
export async function GET(request: NextRequest) {
  if (!(await platformAccess(request, "support"))) return NextResponse.json({ error: "Unauthorized", code: "SUP-001" }, { status: 401 });
  const id = request.nextUrl.searchParams.get("id");
  if (id) {
    const thread = await prisma.supportThread.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: "asc" } }, restaurant: { select: { id: true, name: true, slug: true } } } });
    if (!thread) return NextResponse.json({ error: "Not found", code: "SUP-002" }, { status: 404 });
    await prisma.supportMessage.updateMany({ where: { threadId: id, sender: "OWNER", readByAdmin: false }, data: { readByAdmin: true } });
    return NextResponse.json({ thread });
  }
  const threads = await prisma.supportThread.findMany({
    orderBy: { lastMessageAt: "desc" },
    take: 200,
    include: { restaurant: { select: { id: true, name: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1 }, _count: { select: { messages: { where: { sender: "OWNER", readByAdmin: false } } } } },
  });
  // an owner's message left unanswered for longer than the promised reply time is "late"
  const replyHours = (await getPlatformSettings()).supportReplyHours;
  const limit = new Date(Date.now() - replyHours * 3_600_000);
  const lateIds = new Set((await prisma.supportMessage.findMany({ where: { sender: "OWNER", readByAdmin: false, createdAt: { lt: limit }, thread: { status: "open" } }, select: { threadId: true } })).map((m) => m.threadId));
  const rows = threads.map((t) => ({ id: t.id, restaurantId: t.restaurant.id, restaurant: t.restaurant.name, subject: t.subject, status: t.status, lastMessageAt: t.lastMessageAt, unread: t._count.messages, late: lateIds.has(t.id), preview: t.messages[0]?.body.slice(0, 120) ?? "" }));
  return NextResponse.json({ threads: rows, unread: rows.reduce((n, t) => n + t.unread, 0), late: rows.filter((t) => t.late).length, replyHours });
}

/** Reply to a restaurant: they get an in-app alert, and an e-mail when e-mail is set up. */
export async function POST(request: NextRequest) {
  if (!(await platformAccess(request, "support"))) return NextResponse.json({ error: "Unauthorized", code: "SUP-003" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const body = typeof b.body === "string" ? b.body.trim().slice(0, 4000) : "";
  const thread = await prisma.supportThread.findUnique({ where: { id: String(b.threadId ?? "") }, include: { restaurant: { select: { id: true, name: true } } } });
  if (!thread || !body) return NextResponse.json({ error: "Write your reply first.", code: "SUP-004" }, { status: 400 });
  if (thread.status === "closed") {
    return NextResponse.json({ error: "Cette conversation est close. Rouvrez-la pour répondre.", code: "SUP-017" }, { status: 403 });
  }
  await prisma.$transaction([
    prisma.supportMessage.create({ data: { threadId: thread.id, sender: "ADMIN", body, readByAdmin: true } }),
    prisma.supportThread.update({ where: { id: thread.id }, data: { lastMessageAt: new Date() } }),
  ]);
  await createNotification({ restaurantId: thread.restaurant.id, type: "support_reply", title: "Réponse de l'équipe Naklo", description: thread.subject, recipientRole: "OWNER" });
  let emailed = false;
  try {
    const to = await billingRecipient(thread.restaurant.id);
    if (to) {
      const base = publicAppOrigin() ?? publicRequestOrigin(request.headers.get("host"));
      emailed = (await sendMail({ to, ...supportReplyEmail({ restaurant: thread.restaurant.name, subject: thread.subject, body, url: `${base}/support` }) })).ok;
    }
  } catch {}
  return NextResponse.json({ success: true, emailed });
}

const WEEK_MS = 7 * 86_400_000;
const EDIT_WINDOW_MS = 60_000;

/** Close/reopen a conversation, OR edit an admin message (within 1 min). */
export async function PATCH(request: NextRequest) {
  if (!(await platformAccess(request, "support"))) return NextResponse.json({ error: "Unauthorized", code: "SUP-005" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  if (b.messageId) {
    const body = typeof b.body === "string" ? b.body.trim().slice(0, 4000) : "";
    if (!body) return NextResponse.json({ error: "Write your message first.", code: "SUP-004" }, { status: 400 });
    const msg = await prisma.supportMessage.findFirst({ where: { id: String(b.messageId), sender: "ADMIN" } });
    if (!msg) return NextResponse.json({ error: "Not found", code: "SUP-002" }, { status: 404 });
    if (Date.now() - msg.createdAt.getTime() > EDIT_WINDOW_MS) {
      return NextResponse.json({ error: "Modification autorisée uniquement pendant la première minute.", code: "SUP-014" }, { status: 403 });
    }
    await prisma.supportMessage.update({ where: { id: msg.id }, data: { body } });
    return NextResponse.json({ success: true });
  }
  const closing = b.status === "closed";
  const r = await prisma.supportThread.updateMany({
    where: { id: String(b.id ?? "") },
    data: { status: closing ? "closed" : "open", ...(closing ? { lastMessageAt: new Date() } : {}) },
  });
  return r.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found", code: "SUP-006" }, { status: 404 });
}

/** Delete an admin message OR delete a closed thread (1 week after close). */
export async function DELETE(request: NextRequest) {
  if (!(await platformAccess(request, "support"))) return NextResponse.json({ error: "Unauthorized", code: "SUP-005" }, { status: 401 });
  const messageId = request.nextUrl.searchParams.get("messageId");
  const threadId = request.nextUrl.searchParams.get("threadId");
  if (messageId) {
    const msg = await prisma.supportMessage.findFirst({ where: { id: messageId, sender: "ADMIN" } });
    if (!msg) return NextResponse.json({ error: "Not found", code: "SUP-002" }, { status: 404 });
    await prisma.supportMessage.delete({ where: { id: msg.id } });
    return NextResponse.json({ success: true });
  }
  if (threadId) {
    const t = await prisma.supportThread.findUnique({ where: { id: threadId } });
    if (!t) return NextResponse.json({ error: "Not found", code: "SUP-002" }, { status: 404 });
    if (t.status !== "closed" || Date.now() - t.lastMessageAt.getTime() < WEEK_MS) {
      return NextResponse.json({ error: "Suppression possible uniquement 1 semaine après la clôture.", code: "SUP-016" }, { status: 403 });
    }
    await prisma.supportThread.delete({ where: { id: t.id } });
    return NextResponse.json({ success: true });
  }
  return NextResponse.json({ error: "Missing id", code: "SUP-002" }, { status: 400 });
}
