import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { SAFE_NAME, UPLOAD_DIR } from "@/lib/storage";
import { MEDIA_ID } from "@/lib/media";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const HEADERS = { "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" };

/**
 * Serves uploaded photos with long-lived caching: the bytes of an address never change, so a phone asks the database once.
 *   /media/<id>       a photo stored in the database (the normal case)
 *   /media/<name>.ext a photo still on disk from before the move to the database (scripts/migrate-media.mjs moves them)
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  try {
    if (MEDIA_ID.test(file)) {
      const etag = `"${file}"`;
      if (req.headers.get("if-none-match") === etag) return new NextResponse(null, { status: 304, headers: { ...HEADERS, ETag: etag } });
      const m = await prisma.media.findUnique({ where: { id: file }, select: { data: true, mime: true } });
      if (!m) return new NextResponse("Not found", { status: 404 });
      return new NextResponse(new Uint8Array(m.data), { headers: { ...HEADERS, "Content-Type": m.mime, ETag: etag, "Content-Length": String(m.data.length) } });
    }
    if (!SAFE_NAME.test(file)) return new NextResponse("Not found", { status: 404 });
    const data = await readFile(path.join(UPLOAD_DIR, file));
    return new NextResponse(new Uint8Array(data), { headers: { ...HEADERS, "Content-Type": TYPES[file.split(".").pop() ?? "jpg"] ?? "application/octet-stream" } });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
