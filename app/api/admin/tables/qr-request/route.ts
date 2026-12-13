import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { audit, actorOf } from "@/lib/audit";
import { rateLimit } from "@/lib/rateLimit";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/** { reason, tables? }  the owner asks the platform to replace the QR code (or NFC card) of one or more tables.
 *  Owners can print their QR codes but never change them: Naklo issues stands and NFC cards, so a change is a conversation. */
export async function POST(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "QRC-001" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "QRC-002" }, { status: 403 });
  if (!(await rateLimit(`qr-request:${session.restaurantId}`, 3, 60 * 60_000))) return NextResponse.json({ error: "Too many requests. Try again later.", code: "QRC-003" }, { status: 429 });
  const b = await request.json().catch(() => ({}));
  const reason = String(b.reason ?? "").trim().slice(0, 500);
  const tables = String(b.tables ?? "").trim().slice(0, 120);
  if (reason.length < 5) return NextResponse.json({ error: "Tell us why (a few words).", code: "QRC-004" }, { status: 400 });
  const r = await prisma.restaurant.findUnique({ where: { id: session.restaurantId }, select: { name: true, slug: true } });
  await prisma.supportThread.create({
    data: {
      restaurantId: session.restaurantId,
      subject: `QR code : demande de changement${tables ? ` (${tables})` : ""}`,
      messages: { create: { sender: "OWNER", body: `${r?.name ?? ""} demande le remplacement d'un QR code${tables ? ` : ${tables}` : ""}.\n\nRaison : ${reason}`, readByOwner: true } },
    },
  });
  await audit(session.restaurantId, actorOf(session), "qr.change_request", `${tables || " - "}: ${reason}`);
  return NextResponse.json({ success: true });
}
