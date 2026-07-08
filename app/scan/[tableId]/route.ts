import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tableId: string }> }
) {
  const tableId = (await params).tableId;

  const session = await getSessionFromRequest(request);
  const effectiveRole = session?.selectedRole || session?.role;

  if (session && ["RESTAURANT_OWNER", "ADMIN", "WAITER"].includes(effectiveRole || "") && tableId !== "takeaway") {
    const url = request.nextUrl.clone();
    url.pathname = "/pos";
    url.searchParams.set("tableId", tableId);
    return NextResponse.redirect(url);
  }

  const url = request.nextUrl.clone();
  url.pathname = "/menu";

  const response = NextResponse.redirect(url);

  if (tableId === "takeaway") {
    response.cookies.set({
      name: "naklo_order_type",
      value: "takeaway",
      path: "/",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 4,
    });
    // Remove table cookie
    response.cookies.delete("naklo_table_id");
  } else {
    response.cookies.set({
      name: "naklo_table_id",
      value: tableId,
      path: "/",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 4,
    });
    response.cookies.set({
      name: "naklo_order_type",
      value: "dine-in",
      path: "/",
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 4,
    });
  }

  return response;
}
