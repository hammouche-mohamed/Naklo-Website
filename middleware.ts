import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/select-role",
  "/contact",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/select-role",
  "/api/auth/test-table",
  "/api/plans",
];

const ROLE_ROUTES: Record<string, string[]> = {
  SUPER_ADMIN: ["/admin-panel", "/api/admin-panel", "/api/plans"],
  RESTAURANT_OWNER: [
    "/dashboard",
    "/menu-manager",
    "/table-manager",
    "/settings",
    "/orders",
    "/history",
    "/analytics",
    "/staff",
    "/subscription",
    "/api/admin",
    "/stock",
    "/kitchen",
    "/pos",
  ],
  ADMIN: [
    "/dashboard",
    "/menu-manager",
    "/table-manager",
    "/settings",
    "/orders",
    "/history",
    "/analytics",
    "/staff",
    "/subscription",
    "/api/admin",
    "/stock",
    "/kitchen",
    "/pos",
  ],
  KITCHEN: ["/kitchen", "/api/kitchen", "/api/admin/menu", "/api/admin/settings", "/api/admin/notifications", "/api/admin/inventory"],
  WAITER: [
    "/pos",
    "/api/kitchen",
    "/api/admin/tables",
    "/api/admin/menu",
    "/api/admin/settings",
    "/api/admin/notifications",
  ],
  CLIENT: [
    "/menu",
    "/api/orders",
    "/api/restaurants",
    "/api/scan",
  ],
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths and static assets
  if (
    PUBLIC_PATHS.some((p) => pathname === p) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/api/restaurants") ||
    pathname.startsWith("/api/orders") ||
    pathname.startsWith("/scan") ||
    pathname.startsWith("/menu") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/order-status") ||
    pathname.startsWith("/receipt") ||
    pathname.startsWith("/api/scan")
  ) {
    return NextResponse.next();
  }

  const session = await getSessionFromRequest(request);
  const isApiRoute = pathname.startsWith("/api/");

  // No session — return JSON for API requests, redirect for page requests
  if (!session) {
    if (isApiRoute) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Super admin can access everything
  if (session.role === "SUPER_ADMIN") {
    return NextResponse.next();
  }

  // Check role-based access (use selectedRole if available, otherwise use base role)
  const effectiveRole = session.selectedRole || session.role;
  const allowedPrefixes = ROLE_ROUTES[effectiveRole] ?? [];
  const isAllowed = allowedPrefixes.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (!isAllowed) {
    if (isApiRoute) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Redirect to their home based on selected role
    const home = getRoleHome(effectiveRole);
    return NextResponse.redirect(new URL(home, request.url));
  }

  return NextResponse.next();
}

function getRoleHome(role: string): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "/admin-panel";
    case "RESTAURANT_OWNER":
    case "ADMIN":
      return "/dashboard";
    case "KITCHEN":
      return "/kitchen/display";
    case "WAITER":
      return "/pos";
    case "CLIENT":
      return "/menu";
    default:
      return "/login";
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.svg$).*)",
  ],
};
