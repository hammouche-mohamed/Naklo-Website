import { NextRequest, NextResponse } from "next/server";
import { rateLimit, clientIp } from "@/lib/rateLimit";

/**
 * Password help. Naklo has no e-mail service yet, so we never change a
 * password here (that let anyone lock out — or, in dev, take over — any
 * account). The restaurant contacts Naklo and the platform admin issues a new
 * password from the admin panel. Same answer whether or not the email exists.
 */
export async function POST(request: NextRequest) {
  if (!rateLimit(`forgot:${clientIp(request.headers)}`, 5, 15 * 60_000)) {
    return NextResponse.json({ error: "Too many requests — try again later." }, { status: 429 });
  }
  return NextResponse.json({
    success: true,
    message: "Contact Naklo support to receive a new password.",
  });
}
