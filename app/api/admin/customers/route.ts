import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getValidatedSession } from "@/lib/auth";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "CUS-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "CUS-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/** Customers who left a phone number when ordering. ?q=search&sort=recent|spent|orders */
export async function GET(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  const sort = request.nextUrl.searchParams.get("sort");
  const customers = await prisma.customer.findMany({
    where: { restaurantId: g.restaurantId, ...(q ? { OR: [{ name: { contains: q } }, { phone: { contains: q.replace(/[^\d+]/g, "") || q } }] } : {}) },
    orderBy: sort === "spent" ? { totalSpent: "desc" } : sort === "orders" ? { ordersCount: "desc" } : { lastOrderAt: "desc" },
    take: 500,
  });
  const all = await prisma.customer.aggregate({ where: { restaurantId: g.restaurantId }, _count: true, _sum: { totalSpent: true } });
  const since = new Date(Date.now() - 30 * 86_400_000);
  const recent = await prisma.customer.count({ where: { restaurantId: g.restaurantId, lastOrderAt: { gte: since } } });
  return NextResponse.json({ customers, summary: { count: all._count, totalSpent: all._sum.totalSpent ?? 0, active30: recent } });
}

/** Forget a customer (their phone and name are deleted; past orders stay). */
export async function DELETE(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const r = await prisma.customer.deleteMany({ where: { id: request.nextUrl.searchParams.get("id") ?? "", restaurantId: g.restaurantId } });
  if (r.count) await audit(g.restaurantId, { name: "Owner", role: "OWNER" as const }, "customer.delete", "customer removed from the list (right to be forgotten)", request.nextUrl.searchParams.get("id"));
  return r.count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Not found", code: "CUS-003" }, { status: 404 });
}
