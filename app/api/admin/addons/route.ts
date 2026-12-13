import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

async function guard(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return { error: NextResponse.json({ error: "Unauthorized", code: "ADD-001" }, { status: 401 }) };
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return { error: NextResponse.json({ error: "Forbidden", code: "ADD-002" }, { status: 403 }) };
  return { restaurantId: session.restaurantId };
}

/**
 * { type: "kit", quantity, note }  an order request for table kits (NFC card + QR stand, one-time purchase): it lands in the platform admin's inbox as a message.
 */
export async function POST(request: NextRequest) {
  const g = await guard(request);
  if (g.error) return g.error;
  const b = await request.json().catch(() => ({}));

  if (b.type === "kit" || b.type === "nfc" || b.type === "stand") {
    if (!(await rateLimit(`addon:${g.restaurantId}`, 5, 60 * 60_000))) return NextResponse.json({ error: "Too many requests.", code: "ADD-007" }, { status: 429 });
    const qty = Math.max(1, Math.min(500, Math.round(Number(b.quantity) || 1)));
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";
    const label = b.type === "stand" ? "supports QR imprimés" : b.type === "nfc" ? "cartes NFC" : "kits de table (carte NFC + support QR)";
    await prisma.supportThread.create({ data: { restaurantId: g.restaurantId!, subject: `Demande : ${label} × ${qty}`, messages: { create: { sender: "OWNER", body: `Je souhaite commander ${qty} ${label}.${note ? `\n\n${note}` : ""}`, readByOwner: true } } } });
    return NextResponse.json({ success: true });
  }
  return NextResponse.json({ error: "Invalid request", code: "ADD-008" }, { status: 400 });
}
