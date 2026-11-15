import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { verifySignature, getCheckout } from "@/lib/chargily";
import { activateInvoice, markInvoiceFailed } from "@/lib/billing";

/**
 * Chargily calls this when a payment is paid / failed / cancelled / expired. Public (no session): the HMAC signature is the proof.
 * Always answers 200 once the event is understood, so Chargily does not keep retrying; answers 5xx only when WE failed (so it retries).
 * Idempotent: the same event twice changes nothing the second time.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text(); // the signature is computed on the exact bytes: never re-serialise the JSON
  if (!verifySignature(raw, request.headers.get("signature"))) {
    return NextResponse.json({ error: "Invalid signature", code: "HOK-001" }, { status: 403 });
  }
  let event: { type?: string; data?: { id?: string; amount?: number; status?: string; payment_method?: string | null } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid payload", code: "HOK-002" }, { status: 400 });
  }
  const co = event.data;
  if (!event.type?.startsWith("checkout.") || !co?.id) return NextResponse.json({ ok: true });

  try {
    const inv = await prisma.invoice.findUnique({ where: { checkoutId: co.id } });
    if (!inv) {
      console.error("[CHARGILY_WEBHOOK] unknown checkout", co.id);
      return NextResponse.json({ ok: true, ignored: "unknown checkout" });
    }

    if (event.type === "checkout.paid") {
      // ask Chargily too, so a replayed or doctored event can never activate anything by itself
      const real = await getCheckout(co.id);
      if (real.status !== "paid") return NextResponse.json({ ok: true, ignored: "not paid" });
      if (real.amount !== inv.amount) {
        await audit(inv.restaurantId, { name: "Chargily", role: "PLATFORM" }, "invoice.amount_mismatch", `paid ${real.amount} but invoice ${inv.amount} DZD`, inv.id);
        console.error("[CHARGILY_WEBHOOK] amount mismatch", inv.id, real.amount, inv.amount);
        return NextResponse.json({ ok: true, ignored: "amount mismatch: needs a person" });
      }
      const r = await activateInvoice(inv.id, { name: "Chargily", role: "PLATFORM" }, ["pending", "rejected", "failed", "canceled", "expired"], real.payment_method ?? "chargily");
      return NextResponse.json({ ok: true, result: r.status });
    }

    const why = event.type === "checkout.failed" ? "failed" : event.type === "checkout.canceled" ? "canceled" : event.type === "checkout.expired" ? "expired" : null;
    if (why) await markInvoiceFailed(inv.id, why);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[CHARGILY_WEBHOOK]", error);
    return NextResponse.json({ error: "Server error", code: "HOK-003" }, { status: 500 });
  }
}
