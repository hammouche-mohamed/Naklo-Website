  import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Public share link for a restaurant: naklo.app/Rpublicsharelink/<slug>
 * Opens the menu in takeaway mode (no table). Restaurants put this link
 * on Instagram, Google Maps, etc.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  let restaurant = await prisma.restaurant
    .findUnique({ where: { slug }, select: { slug: true, active: true, isAccessDisabled: true } })
    .catch(() => null);
  if (!restaurant) {
    // an old address of a restaurant that changed its name keeps working
    const old = await prisma.slugAlias.findUnique({ where: { slug } }).catch(() => null);
    if (old) restaurant = await prisma.restaurant.findUnique({ where: { id: old.restaurantId }, select: { slug: true, active: true, isAccessDisabled: true } }).catch(() => null);
  }

  const host =
  request.headers.get("x-forwarded-host") ||
  request.headers.get("host") ||
  "nakloapp.com";

  const origin = `https://${host}`;
  const url = new URL("/", origin);
  // a guest who scanned a wrong or old link is told so (and a closed account says "unavailable"), not dropped on the marketing site
  if (!restaurant || !restaurant.active || restaurant.isAccessDisabled) {
    url.pathname = !restaurant ? "/restaurant-not-found" : "/restaurant-unavailable";
    return NextResponse.redirect(url);
  }

  url.pathname = "/menu";
  const res = NextResponse.redirect(url);
  const opts = {
    path: "/",
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: 60 * 60 * 4,
  };
  res.cookies.set({ name: "naklo_restaurant_slug", value: restaurant.slug, ...opts });
  res.cookies.set({ name: "naklo_order_type", value: "takeaway", ...opts });
  res.cookies.delete("naklo_table_id");
  return res;
}
