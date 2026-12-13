import { NextRequest, NextResponse } from "next/server";
import { getValidatedSession } from "@/lib/auth";
import { IMAGE_TYPES, MAX_UPLOAD_BYTES } from "@/lib/storage";
import { mediaUrl, mediaUsage, saveMedia } from "@/lib/media";

export const runtime = "nodejs";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/** How much photo storage the restaurant has used. */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "UPL-001" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "UPL-002" }, { status: 403 });
  return NextResponse.json(await mediaUsage(session.restaurantId));
}

/** Upload one image (menu photo, logo, cover). It is stored in the database; returns a /media URL. */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "UPL-001" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "UPL-002" }, { status: 403 });

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file", code: "UPL-003" }, { status: 400 });
    const ext = IMAGE_TYPES[file.type];
    if (!ext) return NextResponse.json({ error: "Use a JPG, PNG or WebP image.", code: "UPL-004" }, { status: 415 });
    if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "Image too large (900 KB max: photos are shrunk before sending).", code: "UPL-005" }, { status: 413 });

    const buf = Buffer.from(await file.arrayBuffer());
    // Verify magic bytes  -  never trust the declared MIME type alone
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50;
    const isWebp = buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP";
    if (!(isJpg || isPng || isWebp)) return NextResponse.json({ error: "Invalid image file.", code: "UPL-006" }, { status: 415 });
    // the stored type is the REAL one (from the bytes), not the one the sender claimed
    const mime = isJpg ? "image/jpeg" : isPng ? "image/png" : "image/webp";

    const saved = await saveMedia(session.restaurantId, buf, mime);
    if ("full" in saved) return NextResponse.json({ error: "Your photo storage is full. Delete photos you no longer use, or contact us.", code: "UPL-008" }, { status: 413 });
    return NextResponse.json({ success: true, url: mediaUrl(saved.id) });
  } catch (error) {
    console.error("[UPLOAD]", error);
    return NextResponse.json({ error: "Upload failed", code: "UPL-007" }, { status: 500 });
  }
}
