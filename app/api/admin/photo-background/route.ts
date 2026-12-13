import { NextRequest, NextResponse } from "next/server";
import { getValidatedSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { BusyError, PIXEL_BYTES, findSubject } from "@/lib/subjectModel";

export const runtime = "nodejs";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/**
 * "Change the background", step 1: the browser sends a small copy of the dish photo (raw 320x320 RGB pixels) and gets back
 * the map of where the dish is. The browser then draws the finished picture. NOTHING is stored here: the pixels live in
 * memory for the time of the calculation only. The finished picture is saved only if the owner chooses it (normal upload).
 */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "PHB-001" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "PHB-002" }, { status: 403 });
  if (!(await rateLimit(`photo-bg:${session.restaurantId}`, 40, 10 * 60_000))) return NextResponse.json({ error: "Too many photos in a row. Wait a few minutes.", code: "PHB-003" }, { status: 429 });
  if (Number(request.headers.get("content-length")) !== PIXEL_BYTES) return NextResponse.json({ error: "Unexpected data.", code: "PHB-004" }, { status: 400 });

  try {
    const rgb = new Uint8Array(await request.arrayBuffer());
    if (rgb.length !== PIXEL_BYTES) return NextResponse.json({ error: "Unexpected data.", code: "PHB-005" }, { status: 400 });
    const mask = await findSubject(rgb);
    if (!mask) return NextResponse.json({ error: "No dish found in this photo.", code: "PHB-006" }, { status: 422 });
    return new NextResponse(Buffer.from(mask), { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof BusyError) return NextResponse.json({ error: "Other photos are being processed. Try again in a moment.", code: "PHB-007" }, { status: 503 });
    console.error("[PHOTO_BACKGROUND]", error);
    return NextResponse.json({ error: "The photo could not be processed.", code: "PHB-008" }, { status: 500 });
  }
}
