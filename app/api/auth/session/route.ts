import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, getSessionFromRequest, verifyToken } from "@/lib/auth";
import { payerOf } from "@/lib/bills";
import { sessionRevocationReason } from "@/lib/sessions";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    const payload = token ? await verifyToken(token) : null;
    const reason = payload?.sid ? await sessionRevocationReason(payload.sid) : null;
    return NextResponse.json({ success: false, session: null, reason }, { status: 200 });
  }

  // may this person take payments / give discounts? (the owner decides per waiter and per cashier)
  const role = session.selectedRole || session.role;
  const payer = role === "WAITER" || role === "CASHIER" ? await payerOf(session).catch(() => null) : null;
  return NextResponse.json({
    success: true,
    session: {
      userId: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      restaurantId: session.restaurantId,
      restaurantSlug: session.restaurantSlug,
      selectedRole: session.selectedRole || null,
      staffId: session.staffId ?? null,
      staffName: session.staffName ?? null,
      locked: session.locked ?? null,
      canPay: payer ? payer.canPay : null,
      canDiscount: payer ? payer.canDiscount : null,
    },
  });
}
