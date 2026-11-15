import { NextRequest, NextResponse } from "next/server";
import { blockedResponse } from "@/lib/security";
import { logAccess } from "@/lib/accessLog";
import { rateLimit, clientIp } from "@/lib/rateLimit";

/**
 * Password help. Naklo has no e-mail service yet, so we never change a
 * password here (that let anyone lock out — or, in dev, take over — any
 * account). The restaurant contacts Naklo and the platform admin issues a new
 * password from the admin panel. Same answer whether or not the email exists.
 */
export async function POST(request: NextRequest) {
  {
    const blocked = await blockedResponse(request.headers);
    if (blocked) {
      logAccess({ kind: "locked", detail: "Try refused: this address is blocked", headers: request.headers });
      return blocked;
    }
  }
  if (!rateLimit(`forgot:${clientIp(request.headers)}`, 5, 15 * 60_000)) {
    return NextResponse.json({ error: "Too many requests — try again later.", code: "AUT-001" }, { status: 429 });
  }
  return NextResponse.json({
    success: true,
    message: "Contact Naklo support to receive a new password.",
  });
}
