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
  const restaurantId = session.restaurantId;
  let stopped = false;
  let sending = false;
  let stop = () => {};
  const stream = new ReadableStream({
    start(controller) {
      let interval: ReturnType<typeof setInterval> | null = null;
      let heartbeat: ReturnType<typeof setInterval> | null = null;
      let onAbort = () => {};
      const cleanup = () => {
        if (stopped) return;
        stopped = true;
        if (interval) clearInterval(interval);
        if (heartbeat) clearInterval(heartbeat);
        request.signal.removeEventListener("abort", onAbort);
      };
      onAbort = () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      };
      stop = cleanup;

      const send = async () => {
        if (stopped || sending) return;
        sending = true;
        try {
          const orders = await prisma.order.findMany({
            where: {
              restaurantId,
              OR: [
                { status: { in: ["new", "preparing", "ready"] } },
                { createdAt: { gte: new Date(Date.now() - 60_000) } },
              ],
            },
            select: { id: true, status: true, updatedAt: true },
            orderBy: { updatedAt: "desc" },
            take: 100,
          });
          if (!stopped) {
            controller.enqueue(encoder.encode(`event: naklo\ndata: ${JSON.stringify(orders)}\n\n`));
          }
        } catch {
          if (!stopped) controller.enqueue(encoder.encode("event: naklo-error\ndata: {\"error\":\"retry\"}\n\n"));
        } finally {
          sending = false;
        }
      };

      request.signal.addEventListener("abort", onAbort, { once: true });
      if (request.signal.aborted) {
        onAbort();
        return;
      }
      void send();
      interval = setInterval(send, 3000);
      heartbeat = setInterval(() => {
        if (!stopped) controller.enqueue(encoder.encode(": ping\n\n"));
      }, 15_000);
    },
    cancel() {
      stop();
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
