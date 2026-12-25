import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { MEDIA_ID, SUPPORT_HASH_PREFIX } from "@/lib/media";

export const runtime = "nodejs";

const HEADERS = { "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" };

/**
 * Serves public uploaded photos (menu dishes, logos, covers) with long-lived caching: /media/<id>.
 * Support chat attachments are NEVER served publicly here; they require /api/support/media/<id>.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!MEDIA_ID.test(file)) return new NextResponse("Not found", { status: 404 });
  try {
    const etag = `"${file}"`;
    if (req.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers: { ...HEADERS, ETag: etag } });
    const m = await prisma.media.findUnique({ where: { id: file }, select: { data: true, mime: true, hash: true } });
    if (!m) return new NextResponse("Not found", { status: 404 });
    // Block new support attachments by hash prefix, and block legacy support attachments referenced in SupportMessage
    if (m.hash.startsWith(SUPPORT_HASH_PREFIX)) return new NextResponse("Not found", { status: 404 });
    const legacySupport = await prisma.supportMessage.findFirst({ where: { body: { contains: `/media/${file}` } }, select: { id: true } });
    if (legacySupport) return new NextResponse("Not found", { status: 404 });
    return new NextResponse(new Uint8Array(m.data), { headers: { ...HEADERS, "Content-Type": m.mime, ETag: etag, "Content-Length": String(m.data.length) } });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
