import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getSessionFromRequest } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { activateInvoice } from "@/lib/billing";

/**
 * Platform admin: confirm or reject a payment request by hand. Online (Chargily) payments activate by themselves;
 * this stays for a manual fix (a payment received another way, or one that needs a person's eye).
 * Approving activates the plan and sets the paid-until date.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "PAY-001" }, { status: 401 });

  try {
    const { id } = await params;
    const { action } = await request.json();
    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice) return NextResponse.json({ error: "Invoice not found", code: "PAY-002" }, { status: 404 });
    if (invoice.status !== "pending") return NextResponse.json({ error: "This request was already handled.", code: "PAY-003" }, { status: 409 });

    if (action === "reject") {
      // only a still-pending request can be rejected (a double click or a second admin changes nothing)
      const done = await prisma.invoice.updateMany({ where: { id, status: "pending" }, data: { status: "rejected" } });
      if (done.count === 0) return NextResponse.json({ error: "This request was already handled.", code: "PAY-004" }, { status: 409 });
      await audit(invoice.restaurantId, { name: session.name ?? "Naklo", role: "PLATFORM" }, "invoice.reject", `${invoice.billingCycle} ${invoice.planId} ${invoice.amount} DZD`, id);
      await createNotification({
        restaurantId: invoice.restaurantId,
        type: "staff_announcement",
        title: "Paiement non confirmé · Payment not confirmed · الدفع غير مؤكد",
        description: "Votre demande n'a pas pu être confirmée. Réessayez depuis la page Abonnement, ou contactez-nous. / Your request could not be confirmed. Try again from the Subscription page, or contact us. / لم يتم تأكيد طلبك. حاول مرة أخرى من صفحة الاشتراك أو تواصل معنا.",
        recipientRole: "OWNER",
      }).catch(() => {});
      return NextResponse.json({ success: true });
    }
    if (action !== "approve") return NextResponse.json({ error: "Invalid action", code: "PAY-005" }, { status: 400 });

    const done = await activateInvoice(id, { name: session.name ?? "Naklo", role: "PLATFORM" });
    if (done.status === "notfound") return NextResponse.json({ error: "Invoice not found", code: "PAY-008" }, { status: 404 });
    if (done.status === "handled") return NextResponse.json({ error: "This request was already handled.", code: "PAY-006" }, { status: 409 });
    return NextResponse.json({ success: true, endDate: done.endDate, emailed: done.emailed });
  } catch (error) {
    console.error("[APPROVE_INVOICE]", error);
    return NextResponse.json({ error: "Server error", code: "PAY-007" }, { status: 500 });
  }
}
