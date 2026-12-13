import { NextRequest, NextResponse } from "next/server";
import { platformAccess } from "@/lib/platformAccess";
import { prisma } from "@/lib/db";
import { clean } from "@/lib/logFilters";
import { audit } from "@/lib/audit";

/** To-dos created when a restaurant moves to a plan with more tables: make the NFC cards and QR stands for the NEW tables.
 *  GET            -> open and recently done tasks.
 *  POST { id, action: "done" | "reopen", note? } */
export async function GET(request: NextRequest) {
  if (!(await platformAccess(request, "qr"))) return NextResponse.json({ error: "Unauthorized", code: "KIT-001" }, { status: 401 });
  const [todo, done] = await Promise.all([
    prisma.kitTask.findMany({ where: { status: "todo" }, orderBy: { createdAt: "asc" }, take: 100 }),
    prisma.kitTask.findMany({ where: { status: "done" }, orderBy: { doneAt: "desc" }, take: 10 }),
  ]);
  const ids = [...new Set([...todo, ...done].map((t) => t.restaurantId))];
  const names = new Map((await prisma.restaurant.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((r) => [r.id, r.name]));
  const withName = <T extends { restaurantId: string }>(x: T) => ({ ...x, restaurantName: names.get(x.restaurantId) ?? " - " });
  return NextResponse.json({ todo: todo.map(withName), done: done.map(withName), open: todo.length });
}

export async function POST(request: NextRequest) {
  const session = await platformAccess(request, "qr");
  if (!session) return NextResponse.json({ error: "Unauthorized", code: "KIT-002" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const id = String(b.id ?? "");
  const task = await prisma.kitTask.findUnique({ where: { id } });
  if (!task) return NextResponse.json({ error: "Task not found.", code: "KIT-003" }, { status: 404 });
  const done = b.action === "done";
  if (!done && b.action !== "reopen") return NextResponse.json({ error: "Invalid action", code: "KIT-004" }, { status: 400 });
  await prisma.kitTask.update({ where: { id }, data: { status: done ? "done" : "todo", doneAt: done ? new Date() : null, note: clean(b.note, 300) || task.note } });
  await audit(task.restaurantId, { name: session.name ?? "Naklo", role: "PLATFORM" }, done ? "kit.done" : "kit.reopen", `${task.fromPlan} -> ${task.toPlan}`, id);
  return NextResponse.json({ success: true });
}
