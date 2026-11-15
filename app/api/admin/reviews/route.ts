import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "REV-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "REV-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/** Review inbox: newest first, with the average and the 1-5 star breakdown. ?filter=todo|low */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const filter = request.nextUrl.searchParams.get("filter");
  const all = await prisma.review.findMany({ where: { restaurantId: g.restaurantId }, select: { rating: true, handled: true } });
  const dist = [0, 0, 0, 0, 0];
  all.forEach((r) => (dist[r.rating - 1] += 1));
  const avg = all.length ? Math.round((all.reduce((s, r) => s + r.rating, 0) / all.length) * 10) / 10 : null;

  const reviews = await prisma.review.findMany({
    where: { restaurantId: g.restaurantId, ...(filter === "todo" ? { handled: false } : {}), ...(filter === "low" ? { rating: { lte: 3 } } : {}) },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { order: { select: { id: true, total: true, orderType: true, table: { select: { number: true } }, items: { select: { name: true, qty: true } } } } },
  });
  return NextResponse.json({
    summary: { count: all.length, avg, dist, todo: all.filter((r) => !r.handled).length },
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      handled: r.handled,
      createdAt: r.createdAt,
      table: r.order?.table?.number ?? null,
      takeaway: r.order ? r.order.orderType === "takeaway" : false,
      ref: r.order ? r.order.id.slice(-4).toUpperCase() : null,
      total: r.order?.total ?? null,
      items: r.order?.items.slice(0, 4).map((i) => `${i.qty}× ${i.name}`) ?? [],
    })),
  });
}

/** Mark a review as handled (or not). */
export async function PATCH(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const body = await request.json().catch(() => ({}));
  const r = await prisma.review.updateMany({ where: { id: String(body.id ?? ""), restaurantId: g.restaurantId }, data: { handled: !!body.handled } });
  return r.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found", code: "REV-003" }, { status: 404 });
}
