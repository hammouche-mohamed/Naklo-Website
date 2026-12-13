import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, getSessionFromRequest } from "@/lib/auth";
import { logAccess } from "@/lib/accessLog";
import { deactivateWaiterSession, revokeSessions } from "@/lib/sessions";

export async function POST(request: NextRequest) {
  const s = await getSessionFromRequest(request).catch(() => null);
  if (s) {
    if (s.sid && s.restaurantId && s.staffId) {
      await deactivateWaiterSession(s.restaurantId, s.staffId, s.sid).catch(() => {});
    }
    if (s.sid) await revokeSessions({ id: s.sid }, "self").catch(() => {});
    const role = s.role === "SUPER_ADMIN" || s.role === "PLATFORM_ASSISTANT" ? s.role : s.selectedRole === "ADMIN" || s.selectedRole === "RESTAURANT_OWNER" ? "OWNER" : s.selectedRole ?? "OWNER";
    logAccess({ kind: "logout", email: s.email, restaurantId: s.restaurantId, role, actorName: s.staffName || s.name, headers: request.headers });
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
  return response;
}
