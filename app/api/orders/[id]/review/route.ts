import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { rateLimit, clientIp } from "@/lib/rateLimit";

/** A guest rates their meal once the order has been served. One review per order, no account needed. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!(await rateLimit(`review:${clientIp(request.headers)}`, 12, 60 * 60_000))) {
      return NextResponse.json({ error: "Too many attempts  -  try again later.", code: "ORD-001" }, { status: 429 });
    }
    const body = await request.json().catch(() => ({}));
    const rating = Math.round(Number(body.rating));
    if (!(rating >= 1 && rating <= 5)) return NextResponse.json({ error: "Rating must be 1 to 5", code: "ORD-002" }, { status: 400 });
    const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 500) || null : null;

    const order = await prisma.order.findUnique({ where: { id }, include: { table: { select: { number: true } } } });
    if (!order) return NextResponse.json({ error: "Order not found", code: "ORD-003" }, { status: 404 });
    if (order.status !== "completed") return NextResponse.json({ error: "You can rate once your order has been served.", code: "ORD-004" }, { status: 409 });
    if (await prisma.review.findUnique({ where: { orderId: id } })) return NextResponse.json({ error: "Already rated", code: "ORD-005" }, { status: 409 });

    await prisma.review.create({ data: { restaurantId: order.restaurantId, orderId: id, rating, comment } });

    const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
    await createNotification({
      restaurantId: order.restaurantId,
      type: "review_new",
      title: `New review ${stars}`,
      description: `${order.table ? `Table ${order.table.number}` : "Takeaway"}${comment ? `  -  “${comment.slice(0, 120)}”` : ""}`,
      recipientRole: "OWNER",
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[POST_REVIEW]", error);
    return NextResponse.json({ error: "Server error", code: "ORD-006" }, { status: 500 });
  }
}
