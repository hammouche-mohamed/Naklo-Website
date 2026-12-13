import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const encoder = new TextEncoder();
  let stopped = false;
  const stream = new ReadableStream({
    start(controller) {
      const send = async () => {
        if (stopped) return;
        try {
          const [orders, notifications] = await Promise.all([
            prisma.order.findMany({
              where: {
                restaurantId: session.restaurantId!,
                OR: [
                  { status: { in: ["new", "preparing", "ready"] } },
                  { createdAt: { gte: new Date(Date.now() - 60_000) } },
                ],
              },
              select: { id: true, status: true, updatedAt: true },
              orderBy: { updatedAt: "desc" },
              take: 100,
            }),
            prisma.notification.findMany({
              where: {
                restaurantId: session.restaurantId!,
                createdAt: { gte: new Date(Date.now() - 60_000) },
              },
              select: { id: true, type: true, read: true, createdAt: true },
              orderBy: { createdAt: "desc" },
              take: 100,
            }),
          ]);
          controller.enqueue(encoder.encode(`event: naklo\ndata: ${JSON.stringify({ orders, notifications, at: Date.now() })}\n\n`));
        } catch {
          controller.enqueue(encoder.encode("event: naklo-error\ndata: {\"error\":\"retry\"}\n\n"));
        }
      };

      void send();
      const interval = setInterval(send, 3000);
      const heartbeat = setInterval(() => {
        if (!stopped) controller.enqueue(encoder.encode(": ping\n\n"));
      }, 15_000);

      request.signal.addEventListener("abort", () => {
        stopped = true;
        clearInterval(interval);
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {}
      }, { once: true });
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
