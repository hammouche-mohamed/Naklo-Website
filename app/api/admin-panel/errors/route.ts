import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import { pruneErrors } from "@/lib/errorLog";

async function isSuper(request: NextRequest) {
  return (await getSessionFromRequest(request))?.role === "SUPER_ADMIN";
}

/** The error list (newest first) and how many unresolved ones happened in the last 24 hours. */
export async function GET(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "PLT-003" }, { status: 401 });
  const showResolved = request.nextUrl.searchParams.get("resolved") === "1";
  const rows = await prisma.errorLog.findMany({ where: showResolved ? {} : { resolved: false }, orderBy: { lastSeen: "desc" }, take: 200 });
  const recent = await prisma.errorLog.count({ where: { resolved: false, lastSeen: { gte: new Date(Date.now() - 86_400_000) } } });
  return NextResponse.json({ errors: rows, recent });
}

/** { id, resolved } marks one problem fixed (it comes back by itself if it happens again); { resolveAll: true } clears the list. */
export async function PATCH(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "PLT-004" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  if (b.resolveAll) {
    const r = await prisma.errorLog.updateMany({ where: { resolved: false }, data: { resolved: true } });
    return NextResponse.json({ success: true, count: r.count });
  }
  const r = await prisma.errorLog.updateMany({ where: { id: String(b.id ?? "") }, data: { resolved: b.resolved !== false } });
  return r.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found", code: "PLT-005" }, { status: 404 });
}

/** Delete old resolved entries now. */
export async function DELETE(request: NextRequest) {
  if (!(await isSuper(request))) return NextResponse.json({ error: "Unauthorized", code: "PLT-006" }, { status: 401 });
  const r = await pruneErrors();
  return NextResponse.json({ success: true, deleted: r.count });
}
