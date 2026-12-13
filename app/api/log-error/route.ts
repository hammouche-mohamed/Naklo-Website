import { NextRequest, NextResponse } from "next/server";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { logError } from "@/lib/errorLog";

/** Browsers report their crashes here (public, because a crash can happen before anyone signs in). Rate limited and size capped. */
export async function POST(request: NextRequest) {
  if (!(await rateLimit(`logerr:${clientIp(request.headers)}`, 30, 10 * 60_000))) return NextResponse.json({ ok: false }, { status: 429 });
  const b = await request.json().catch(() => null);
  if (!b || typeof b !== "object" || typeof b.message !== "string" || !b.message) return NextResponse.json({ ok: false }, { status: 400 });
  await logError({ source: "client", message: b.message, stack: typeof b.stack === "string" ? b.stack : undefined, route: typeof b.route === "string" ? b.route : undefined, userAgent: request.headers.get("user-agent") });
  return NextResponse.json({ ok: true });
}
