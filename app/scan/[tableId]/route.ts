import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tableId: string }> }
) {
  // Capture tableId from the URL (e.g., /scan/12)
  const tableId = (await params).tableId;

  // We are redirecting the user to the customer menu
  const url = request.nextUrl.clone();
  url.pathname = "/menu";

  const response = NextResponse.redirect(url);

  // Set the secure cookie. In a real app we might also set the restaurantId.
  response.cookies.set({
    name: "naklo_table_id",
    value: tableId,
    path: "/",
    httpOnly: false, // Must be false so the client component can read it
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 4, // 4 hours session
  });

  return response;
}
