import { NextRequest, NextResponse } from "next/server";
import { getValidatedSession } from "@/lib/auth";
import { platformAccess } from "@/lib/platformAccess";
import { supportMediaUrl, saveMedia } from "@/lib/media";

export const runtime = "nodejs";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const MAX_CHAT_BYTES = 2 * 1024 * 1024; // 2 MB

/** Upload a photo or PDF attachment for a support chat message. */
export async function POST(request: NextRequest) {
  const admin = await platformAccess(request, "support");
  const session = admin ? null : await getValidatedSession(request);
  const isOwner = !!session?.restaurantId && OWNER_ROLES.includes(session.selectedRole || session.role);
  if (!admin && !isOwner) return NextResponse.json({ error: "Unauthorized", code: "SUP-UPL-001" }, { status: 401 });

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file selected.", code: "SUP-UPL-002" }, { status: 400 });
    if (file.size > MAX_CHAT_BYTES) return NextResponse.json({ error: "File too large (max 2 MB).", code: "SUP-UPL-003" }, { status: 413 });

    const buf = Buffer.from(await file.arrayBuffer());
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50;
    const isWebp = buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP";
    const isPdf = buf.subarray(0, 4).toString() === "%PDF";
    if (!(isJpg || isPng || isWebp || isPdf)) {
      return NextResponse.json({ error: "Use a JPG, PNG, WebP image or a PDF file.", code: "SUP-UPL-004" }, { status: 415 });
    }
    const mime = isJpg ? "image/jpeg" : isPng ? "image/png" : isWebp ? "image/webp" : "application/pdf";
    const targetRestaurantId = admin ? String(form.get("restaurantId") ?? "") : session!.restaurantId!;
    if (!targetRestaurantId) return NextResponse.json({ error: "Missing restaurant id.", code: "SUP-UPL-005" }, { status: 400 });

    const saved = await saveMedia(targetRestaurantId, buf, mime, "support");
    if ("full" in saved) return NextResponse.json({ error: "Storage limit reached.", code: "SUP-UPL-006" }, { status: 413 });
    const safeName = file.name.replace(/[|\[\]\r\n]/g, "_").slice(0, 80) || (isPdf ? "document.pdf" : "image");
    return NextResponse.json({ success: true, url: supportMediaUrl(saved.id), name: safeName, isImage: !isPdf });
  } catch (error) {
    console.error("[SUPPORT_UPLOAD]", error);
    return NextResponse.json({ error: "Upload failed.", code: "SUP-UPL-007" }, { status: 500 });
  }
}
