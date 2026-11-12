import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ success: false, session: null }, { status: 200 });
  }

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
    },
  });
}
