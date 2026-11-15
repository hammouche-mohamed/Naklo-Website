import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { reconcileInvoice } from "@/lib/billing";

/**
 * The owner comes back from the payment page: ask Chargily what happened to this invoice and settle it right away
 * (does not wait for the webhook, and covers a webhook that never arrives).  GET ?invoice=<id>
 */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "SUB-101" }, { status: 401 });
  const id = request.nextUrl.searchParams.get("invoice") ?? "";
  const inv = await prisma.invoice.findFirst({ where: { id, restaurantId: session.restaurantId }, select: { id: true } });
  if (!inv) return NextResponse.json({ error: "Not found", code: "SUB-102" }, { status: 404 });
  const result = await reconcileInvoice(inv.id);
  const fresh = await prisma.invoice.findUnique({ where: { id: inv.id }, select: { status: true, failReason: true } });
  return NextResponse.json({ result, status: fresh?.status, failReason: fresh?.failReason });
}
