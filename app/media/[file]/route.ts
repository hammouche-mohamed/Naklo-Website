import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { MEDIA_ID } from "@/lib/media";

export const runtime = "nodejs";

const HEADERS = { "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" };

/**
 * Serves uploaded photos (stored in the database, table Media) with long-lived caching:
 * the bytes of an address never change, so a phone asks the database once.   /media/<id>
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!MEDIA_ID.test(file)) return new NextResponse("Not found", { status: 404 });
  try {
    const etag = `"${file}"`;
    if (req.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers: { ...HEADERS, ETag: etag } });
    const m = await prisma.media.findUnique({ where: { id: file }, select: { data: true, mime: true } });
    if (!m) return new NextResponse("Not found", { status: 404 });
    return new NextResponse(new Uint8Array(m.data), { headers: { ...HEADERS, "Content-Type": m.mime, ETag: etag, "Content-Length": String(m.data.length) } });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
