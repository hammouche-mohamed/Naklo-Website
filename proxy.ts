import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest, signToken, sessionCookie, COOKIE_NAME, type SessionPayload } from "@/lib/auth";
import { openWhenLocked, restaurantGuard } from "@/lib/lock";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { logAccess } from "@/lib/accessLog";

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/select-role",
  "/contact",
  "/signup",
  "/terms",
  "/privacy",
  "/api/auth/signup",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/select-role",
  "/api/auth/session",
  "/api/plans",
  "/api/webhooks/chargily",
  "/api/health",
  "/api/log-error",
  // Diners (no session) call a waiter from the menu; the route only accepts type "waiter"
  "/api/kitchen/notifications",
];

// Pages and APIs a restaurant owner / manager can open (shared by both management roles)
const OWNER_PAGES = [
  "/dashboard",
  "/menu-manager",
  "/ingredients",
  "/audit",
  "/logins",
  "/table-manager",
  "/settings",
  "/orders",
  "/history",
  "/analytics",
  "/staff",
  "/subscription",
  "/api/admin",
  "/api/kitchen", // the owner sees and manages live orders too (Orders page, dashboard)
  "/stock",
  "/reservations",
  "/customers",
  "/reviews",
  "/promotions",
  "/packs",
  "/cash",
  "/support",
  "/branches",
  "/kitchen",
  "/pos",
];

const ROLE_ROUTES: Record<string, string[]> = {
  SUPER_ADMIN: ["/admin-panel", "/api/admin-panel", "/api/plans"],
  RESTAURANT_OWNER: OWNER_PAGES,
  ADMIN: OWNER_PAGES,
  KITCHEN: ["/kitchen", "/api/kitchen", "/api/admin/menu", "/api/admin/settings", "/api/admin/notifications", "/api/admin/inventory"],
  WAITER: [
    "/pos",
    "/api/kitchen",
    "/api/admin/tables",
    "/api/admin/menu",
    "/api/admin/settings",
    "/api/admin/notifications",
    "/api/admin/reservations",
  ],
  CLIENT: [
    "/menu",
    "/api/orders",
    "/api/restaurants",
    "/api/scan",
  ],
};

export async function proxy(request: NextRequest) {
  /** Continue the request; a session that is more than a day old is renewed, so screens in use never run out (no inactivity logout). */
  const slide = async (session: SessionPayload) => {
    const res = NextResponse.next();
    if (session.iat && Date.now() / 1000 - session.iat > 24 * 3600) {
      res.cookies.set(COOKIE_NAME, await signToken(session), sessionCookie(session.selectedRole));
    }
    return res;
  };
  const { pathname } = request.nextUrl;

  // Flood protection per client address: scrapers, password sprays and request floods get a 429.
  // Generous for real use (a venue's guests and staff share one Wi-Fi address); the strict per-account limits live in the routes.
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/cron/")) {
    const ip = clientIp(request.headers);
    const tooMany = pathname.startsWith("/api/auth/") && pathname !== "/api/auth/session" ? !rateLimit(`flood-auth:${ip}`, 60, 60_000) : !rateLimit(`flood-api:${ip}`, 1500, 60_000);
    if (tooMany) return NextResponse.json({ error: "Too many requests — slow down.", code: "GWY-001" }, { status: 429, headers: { "Retry-After": "60" } });
  }

  // ── cross-site request forgery + oversized bodies, for every state-changing API call ──
  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method) && !pathname.startsWith("/api/cron/")) {
    // a browser always sends Origin on POST/PATCH/DELETE: if it names another site, refuse
    const origin = request.headers.get("origin");
    if (origin) {
      let sameSite = false;
      try {
        sameSite = new URL(origin).host === request.headers.get("host");
      } catch {}
      if (!sameSite) return NextResponse.json({ error: "Forbidden", code: "GWY-002" }, { status: 403 });
    }
    // JSON bodies are small; uploads (photos) get a bigger allowance
    const max = pathname.startsWith("/api/admin/upload") ? 6_000_000 : 1_000_000;
    if (Number(request.headers.get("content-length") ?? 0) > max) return NextResponse.json({ error: "Payload too large", code: "GWY-003" }, { status: 413 });
  }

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
    pathname.startsWith("/profile") ||
    pathname.startsWith("/Rpublicsharelink/") ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/api/cron/") ||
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
      return NextResponse.json({ error: "Unauthorized", code: "GWY-004" }, { status: 401 });
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Super admin can access everything
  if (session.role === "SUPER_ADMIN") {
    // Journal of the platform area: every page opened and every change made there (a repeat within a minute counts once)
    const isPlatformPage = !isApiRoute && pathname.startsWith("/admin-panel");
    const isPlatformChange = isApiRoute && pathname.startsWith("/api/admin-panel") && !["GET", "HEAD", "OPTIONS"].includes(request.method);
    const isDownload = isApiRoute && pathname.startsWith("/api/admin-panel/backups/");
    if (isPlatformPage || isPlatformChange || isDownload) {
      const seen = ((globalThis as unknown as { __nakloPlat?: Map<string, number> }).__nakloPlat ??= new Map());
      const key = `${session.userId}|${request.method}|${pathname}`;
      if (Date.now() - (seen.get(key) ?? 0) > 60_000) {
        seen.set(key, Date.now());
        if (seen.size > 2000) seen.clear();
        logAccess({ kind: "platform_access", email: session.email, role: "SUPER_ADMIN", actorName: session.name, path: `${request.method} ${pathname}`, headers: request.headers });
      }
    }
    return slide(session);
  }

  // The real state of the restaurant, checked on every request (short cache): a password / code reset ends older sessions,
  // and a restaurant that has not paid (or paused) can only reach the payment area, even from a device signed in earlier.
  if (session.restaurantId) {
    const g = await restaurantGuard(session.restaurantId);
    if ((session.epoch ?? 0) < g.epoch) {
      if (isApiRoute) return NextResponse.json({ error: "Session expired, please sign in again.", code: "GWY-005" }, { status: 401 });
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (g.lock && !openWhenLocked(pathname, request.method)) {
      if (isApiRoute) return NextResponse.json({ error: "Subscription ended or paused", code: "GWY-006", locked: g.lock }, { status: 402 });
      return NextResponse.redirect(new URL("/subscription", request.url));
    }
  }

  // A restaurant account must pick a station first (admin needs the admin
  // password there) — until then it can't reach any protected page or API.
  if (session.role === "RESTAURANT_OWNER" && !session.selectedRole) {
    if (isApiRoute) return NextResponse.json({ error: "Select a role first", code: "GWY-007" }, { status: 403 });
    return NextResponse.redirect(new URL("/select-role", request.url));
  }

  // Check role-based access
  const effectiveRole = session.selectedRole || session.role;
  const allowedPrefixes = ROLE_ROUTES[effectiveRole] ?? [];
  const isAllowed = allowedPrefixes.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (!isAllowed) {
    if (isApiRoute) {
      return NextResponse.json({ error: "Forbidden", code: "GWY-008" }, { status: 403 });
    }

    // Redirect to their home based on selected role
    const home = getRoleHome(effectiveRole);
    return NextResponse.redirect(new URL(home, request.url));
  }

  return slide(session);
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
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icon$|apple-icon$|pwa-icon/|.*\\.png$|.*\\.jpg$|.*\\.svg$).*)",
  ],
};
