import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tableId: string }> }
) {
  const tableId = (await params).tableId;

  const session = await getSessionFromRequest(request);
  const effectiveRole = session?.selectedRole || session?.role;

  // Allow explicit client override (e.g. from select-role test modal)
  const isClientOverride = request.nextUrl.searchParams.get("client") === "1";

  if (!isClientOverride && session && ["RESTAURANT_OWNER", "ADMIN", "WAITER"].includes(effectiveRole || "") && tableId !== "takeaway") {
    const url = request.nextUrl.clone();
    url.pathname = "/pos";
    url.searchParams.set("tableId", tableId);
    if (url.hostname === "0.0.0.0") {
      url.hostname = "localhost";
    }
    return NextResponse.redirect(url);
  }

  const url = request.nextUrl.clone();
  url.pathname = "/menu";
  if (url.hostname === "0.0.0.0") {
    url.hostname = "localhost";
  }

  const response = NextResponse.redirect(url);

  const cookieOpts = {
    path: "/",
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: 60 * 60 * 4,
  };

  if (tableId === "takeaway") {
    response.cookies.set({ name: "naklo_order_type", value: "takeaway", ...cookieOpts });
    response.cookies.delete("naklo_table_id");
    const rSlug = request.nextUrl.searchParams.get("r");
    if (rSlug) {
      response.cookies.set({ name: "naklo_restaurant_slug", value: rSlug, ...cookieOpts });
    } else {
      response.cookies.delete("naklo_restaurant_slug");
    }
  } else {
    // Look up the table to find the restaurant slug
    try {
      const table = await prisma.table.findUnique({
        where: { id: tableId },
        include: { restaurant: { select: { slug: true } } },
      });

      if (table?.restaurant?.slug) {
        response.cookies.set({ name: "naklo_restaurant_slug", value: table.restaurant.slug, ...cookieOpts });
      }
    } catch {
      // Non-blocking: slug lookup failed, menu will fall back to localStorage
    }

    response.cookies.set({ name: "naklo_table_id", value: tableId, ...cookieOpts });
    response.cookies.set({ name: "naklo_order_type", value: "dine-in", ...cookieOpts });
  }

  return response;
}
