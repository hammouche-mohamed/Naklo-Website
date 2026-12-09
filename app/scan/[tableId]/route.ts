import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { publicRequestOrigin } from "@/lib/hosts";
import { findTableByScan } from "@/lib/tableQr";

/** Table QR / NFC link: /scan/<key>. The key is the table's code (or, for a table never re-issued, its id). */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tableId: string }> }
) {
  const key = (await params).tableId;
  const incomingUrl = new URL(
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
    publicRequestOrigin(request.headers.get("host")),
  );

  const session = await getSessionFromRequest(request);
  const effectiveRole = session?.selectedRole || session?.role;

  // Allow explicit client override (e.g. from select-role test modal)
  const isClientOverride = request.nextUrl.searchParams.get("client") === "1";

  const cookieOpts = {
    path: "/",
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: 60 * 60 * 4,
  };

  if (key === "takeaway") {
    const url = new URL(incomingUrl);
    url.pathname = "/menu";
    const response = NextResponse.redirect(url);
    response.cookies.set({ name: "naklo_order_type", value: "takeaway", ...cookieOpts });
    response.cookies.delete("naklo_table_id");
    const rSlug = request.nextUrl.searchParams.get("r");
    if (rSlug) response.cookies.set({ name: "naklo_restaurant_slug", value: rSlug, ...cookieOpts });
    else response.cookies.delete("naklo_restaurant_slug");
    return response;
  }

  // The table behind the link. A link that was replaced (the platform re-issued this table's QR) no longer opens anything.
  const table = await findTableByScan(key).catch(() => null);
  if (!table) {
    const url = new URL(incomingUrl);
    url.pathname = "/qr-invalid";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // a table that is off or hidden (the plan allows fewer tables than before) does nothing: its QR / NFC stay valid for later
  if (table.activation !== "on") {
    const url = new URL(incomingUrl);
    url.pathname = "/table-inactive";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!isClientOverride && session && ["RESTAURANT_OWNER", "ADMIN", "WAITER"].includes(effectiveRole || "")) {
    const url = new URL(incomingUrl);
    url.pathname = "/pos";
    url.search = "";
    url.searchParams.set("tableId", table.id);
    return NextResponse.redirect(url);
  }

  const url = new URL(incomingUrl);
  url.pathname = "/menu";
  url.search = "";
  const response = NextResponse.redirect(url);
  if (table.restaurant?.slug) response.cookies.set({ name: "naklo_restaurant_slug", value: table.restaurant.slug, ...cookieOpts });
  response.cookies.set({ name: "naklo_table_id", value: table.id, ...cookieOpts });
  response.cookies.set({ name: "naklo_order_type", value: "dine-in", ...cookieOpts });
  return response;
}
