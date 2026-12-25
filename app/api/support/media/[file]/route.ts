import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { platformAccess } from "@/lib/platformAccess";
import { MEDIA_ID } from "@/lib/media";

export const runtime = "nodejs";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];
const HEADERS = {
  "Cache-Control": "private, max-age=3600",
  "X-Content-Type-Options": "nosniff",
};

/**
 * Authenticated download route for support chat attachments.
 * Only platform support admins or the owning restaurant's owner/admin can access it.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!MEDIA_ID.test(file)) return new NextResponse("Not found", { status: 404 });

  const admin = await platformAccess(req, "support");
  const session = admin ? null : await getValidatedSession(req);
  const isOwner = !!session?.restaurantId && OWNER_ROLES.includes(session.selectedRole || session.role);
  if (!admin && !isOwner) return new NextResponse("Unauthorized", { status: 401 });

  try {
    const m = await prisma.media.findUnique({ where: { id: file }, select: { restaurantId: true, data: true, mime: true } });
    if (!m) return new NextResponse("Not found", { status: 404 });

    if (!admin && session?.restaurantId && m.restaurantId !== session.restaurantId) {
      // Allow owners viewing a branch within the same organization
      const [ownerRest, fileRest] = await Promise.all([
        prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { organizationId: true } }),
        prisma.restaurant.findUnique({ where: { id: m.restaurantId }, select: { organizationId: true } }),
      ]);
      if (!ownerRest?.organizationId || ownerRest.organizationId !== fileRest?.organizationId) {
        return new NextResponse("Forbidden", { status: 403 });
      }
    }

    return new NextResponse(new Uint8Array(m.data), {
      headers: {
        ...HEADERS,
        "Content-Type": m.mime,
        "Content-Disposition": "inline",
        "Content-Length": String(m.data.length),
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
