import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { payerOf } from "@/lib/bills";

/** Recent bills (to reprint a receipt, and for the owner review). Till staff see today; the owner can pick a period, a person, or only discounted bills. */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "CSA-010" }, { status: 401 });
  const me = await payerOf(session);
  if (!me) return NextResponse.json({ error: "Forbidden", code: "CSA-011" }, { status: 403 });
  const q = request.nextUrl.searchParams;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  let since = start;
  if (me.owner) {
    const days = Math.min(90, Math.max(1, Math.round(Number(q.get("days")) || 1)));
    since = new Date(start.getTime() - (days - 1) * 86_400_000);
  }
  const bills = await prisma.bill.findMany({
    where: {
      restaurantId: session.restaurantId,
      createdAt: { gte: since },
      ...(me.owner && q.get("staffId") ? { staffId: q.get("staffId")! } : {}),
      ...(me.owner && q.get("discounts") === "1" ? { discount: { gt: 0 } } : {}),
    },
    include: { payments: { select: { method: true, amount: true } } },
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  return NextResponse.json({ bills });
}
