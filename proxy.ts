import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionFromRequest, signToken, sessionCookie, COOKIE_NAME, type SessionPayload } from "@/lib/auth";
import { openWhenLocked, restaurantGuard } from "@/lib/lock";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { logAccess } from "@/lib/accessLog";
import { isMainHostname, publicRequestOrigin, slugProblem, subdomainOf, restaurantOrigin } from "@/lib/hosts";
import { resolveHost } from "@/lib/hostLookup";
import { isBlockedIp } from "@/lib/security";

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/select-role",
  "/contact",
  "/api/contact",
  "/signup",
  "/terms",
  "/privacy",
  "/api/auth/signup",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/select-role",
  "/api/auth/reset-password", // forgot password, step 2 (the e-mailed code is the proof)
  "/api/auth/admin-reset/request", // owner management password: needs the restaurant session, checked in the route
  "/api/auth/admin-reset/confirm",
  "/forgot-password",
  "/api/auth/waiters", // the "who are you?" list on the role screen (the route itself needs the restaurant session)
  "/api/auth/session",
  "/api/plans",
  "/api/webhooks/chargily",
  "/api/health",
  "/api/log-error",
  "/llms.txt",
  "/llms-full.txt",
  "/robots.txt",
  "/sitemap.xml",
  "/opengraph-image", // the preview picture of shared links: chat apps fetch it without signing in
  "/qr-invalid",
  "/table-inactive",
  "/restaurant-not-found",
  "/restaurant-unavailable",
  // Diners (no session) call a waiter from the menu; the route only accepts type "waiter"
  "/api/kitchen/notifications",
  "/api/events",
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
  "/api/support/upload",
  "/api/support/media",
  "/branches",
  "/kitchen",
  "/pos",
  "/caisse",
  "/api/caisse",
];

const ROLE_ROUTES: Record<string, string[]> = {
  SUPER_ADMIN: ["/admin-panel", "/api/admin-panel", "/api/plans", "/api/support/upload", "/api/support/media"],
  // the super admin's hired assistant: only the console; what it may DO inside is decided per route (lib/platformAccess.ts)
  PLATFORM_ASSISTANT: ["/admin-panel", "/api/admin-panel", "/api/support/upload", "/api/support/media"],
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
    "/api/caisse",
  ],
  // the cashier: the till, the drawer, and the floor (to add an order for a table or take a reservation); the setup APIs stay management only
  CASHIER: ["/caisse", "/api/caisse", "/api/admin/cash", "/api/admin/settings", "/api/admin/notifications", "/api/admin/tables", "/api/admin/menu", "/api/admin/reservations", "/api/kitchen"],
  CLIENT: [
    "/menu",
    "/api/orders",
    "/api/restaurants",
    "/api/scan",
  ],
};

async function handle(request: NextRequest) {
  const publicOrigin = publicRequestOrigin(request.headers.get("host"));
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
    const tooMany = pathname.startsWith("/api/auth/") && pathname !== "/api/auth/session" ? !(await rateLimit(`flood-auth:${ip}`, 60, 60_000)) : !(await rateLimit(`flood-api:${ip}`, 1500, 60_000));
    if (tooMany) return NextResponse.json({ error: "Too many requests  -  slow down.", code: "GWY-001" }, { status: 429, headers: { "Retry-After": "60" } });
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
    // JSON bodies are small; uploads (photos & support attachments) get a bigger allowance
    const max = pathname.startsWith("/api/admin/upload") ? 6_000_000 : pathname.startsWith("/api/support/upload") ? 3_000_000 : 1_000_000;
    if (Number(request.headers.get("content-length") ?? 0) > max) return NextResponse.json({ error: "Payload too large", code: "GWY-003" }, { status: 413 });
  }

  // Allow public paths and static assets
  if (
    PUBLIC_PATHS.some((p) => pathname === p) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/api/restaurants") ||
    pathname.startsWith("/api/orders") ||
    pathname.startsWith("/scan") ||
    pathname === "/menu" ||
    pathname.startsWith("/menu/") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/order-status") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/Rpublicsharelink/") ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/optimized/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/api/cron/") ||
    pathname.startsWith("/receipt") ||
    pathname.startsWith("/api/scan")
  ) {
    return NextResponse.next();
  }

  const session = await getSessionFromRequest(request);
  const isApiRoute = pathname.startsWith("/api/");

  // No session  -  return JSON for API requests, redirect for page requests
  if (!session) {
    if (isApiRoute) {
      return NextResponse.json({ error: "Unauthorized", code: "GWY-004" }, { status: 401 });
    }

    const loginUrl = new URL("/login", publicOrigin);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Super admin can access everything
  if (session.role === "SUPER_ADMIN" || session.role === "PLATFORM_ASSISTANT") {
    if (session.role === "PLATFORM_ASSISTANT" && !ROLE_ROUTES.PLATFORM_ASSISTANT.some((p) => pathname.startsWith(p))) {
      if (isApiRoute) return NextResponse.json({ error: "Forbidden", code: "GWY-008" }, { status: 403 });
      return NextResponse.redirect(new URL("/admin-panel?denied=1", publicOrigin));
    }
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
        logAccess({ kind: "platform_access", email: session.email, role: session.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "PLATFORM_ASSISTANT", actorName: session.name, path: `${request.method} ${pathname}`, headers: request.headers });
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
      return NextResponse.redirect(new URL("/login", publicOrigin));
    }
    if (g.lock && !openWhenLocked(pathname, request.method)) {
      if (isApiRoute) return NextResponse.json({ error: "Subscription ended or paused", code: "GWY-006", locked: g.lock }, { status: 402 });
      return NextResponse.redirect(new URL("/subscription", publicOrigin));
    }
  }

  // A restaurant account must pick a station first (admin needs the admin
  // password there)  -  until then it can't reach any protected page or API.
  if (session.role === "RESTAURANT_OWNER" && !session.selectedRole) {
    if (isApiRoute) return NextResponse.json({ error: "Select a role first", code: "GWY-007" }, { status: 403 });
    return NextResponse.redirect(new URL("/select-role", publicOrigin));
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

    // Redirect to their home based on selected role, with a notice (a silent jump looks like a bug)
    const homeUrl = new URL(getRoleHome(effectiveRole), publicOrigin);
    homeUrl.searchParams.set("denied", "1");
    return NextResponse.redirect(homeUrl);
  }

  return slide(session);
}


// ── restaurant addresses: pizza.nakloapp.com ───────────────────────────────────────────────────────────────────
// Only what a guest needs is served on a restaurant's own address; staff, owners and the platform console live on the main domain only.
const GUEST_PREFIXES = [
  "/menu", "/cart", "/order-status", "/profile", "/scan", "/Rpublicsharelink", "/receipt", "/restaurant-not-found", "/restaurant-unavailable", "/qr-invalid", "/table-inactive", "/table-inactive",
  "/api/restaurants", "/api/orders", "/api/kitchen/notifications", "/api/log-error", "/api/auth/session", "/api/health",
  "/media", "/assets", "/fonts", "/_next", "/favicon", "/icon", "/apple-icon", "/pwa-icon", "/manifest", "/sw.js", "/offline",
];
const SLUG_COOKIE = "naklo_restaurant_slug";

async function hostStep(request: NextRequest): Promise<{ res?: NextResponse; slug?: string }> {
  const hostHeader = request.headers.get("host");
  const label = subdomainOf(hostHeader);
  const { pathname } = request.nextUrl;
  const publicOrigin = publicRequestOrigin(hostHeader);
  const isApi = pathname.startsWith("/api/");
  const rewrite = (path: string, status: number, headers?: Record<string, string>, subdomain?: string) => {
    // skipProxyUrlNormalize keeps this base aligned with Next's internal rewrite origin.
    const url = new URL(path, request.url);
    url.search = request.nextUrl.search;
    if (subdomain) url.searchParams.set("subdomain", subdomain);
    return NextResponse.rewrite(url, { status, headers });
  };
  const page = (path: string, status: number, headers?: Record<string, string>, subdomain?: string) => {
    if (isApi) {
      const error = status === 404 ? "Restaurant not found" : status === 429 ? "Too many requests  -  slow down." : "Restaurant unavailable";
      const code = status === 404 ? "GWY-009" : status === 429 ? "GWY-001" : "GWY-010";
      return NextResponse.json({ error, code }, { status, headers });
    }
    return rewrite(path, status, headers, subdomain);
  };
  const staticPaths = ["/_next", "/favicon", "/brand", "/fonts", "/assets", "/optimized", "/media", "/icon", "/apple-icon", "/pwa-icon", "/manifest", "/sw.js", "/offline"];
  if (staticPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return {};
  if (!label) {
    if (isMainHostname(hostHeader)) return {};
    return {
      res: isApi
        ? NextResponse.json({ error: "Restaurant not found", code: "GWY-009" }, { status: 404 })
        : new NextResponse("Not Found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } }),
    };
  }

  const target = await resolveHost(label);
  if (target.kind === "missing") {
    // names tried at random (bots, typos): cheap to answer, but not unlimited per address
    const subdomain = slugProblem(label) === null ? label : undefined;
    if (!(await rateLimit(`host-miss:${clientIp(request.headers)}`, 60, 60_000))) {
      return { res: page("/restaurant-not-found", 429, { "Retry-After": "60" }, subdomain) };
    }
    return { res: page("/restaurant-not-found", 404, undefined, subdomain) };
  }
  if (target.kind === "moved") {
    const to = restaurantOrigin(target.slug);
    return { res: to ? NextResponse.redirect(to + pathname + request.nextUrl.search, 301) : page("/restaurant-not-found", 404) };
  }
  if (target.kind === "unavailable") return { res: page("/restaurant-unavailable", 503, { "Retry-After": "600" }) };
  if (pathname === "/restaurant-not-found" && request.nextUrl.searchParams.has("subdomain")) {
    const url = new URL(`${pathname}${request.nextUrl.search}`, publicOrigin);
    url.searchParams.delete("subdomain");
    return { res: NextResponse.redirect(url) };
  }

  // the restaurant's address itself = its takeaway menu
  if (pathname === "/") return { res: NextResponse.redirect(new URL(`/Rpublicsharelink/${target.slug}`, publicOrigin)) };
  if (!GUEST_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/") || (p === "/_next" && pathname.startsWith("/_next")))) {
    if (isApi) return { res: NextResponse.json({ error: "Not found", code: "GWY-009" }, { status: 404 }) };
    return { res: rewrite("/restaurant-not-found", 404) };
  }
  return { slug: target.slug };
}

export async function proxy(request: NextRequest) {
  // an address blocked in the platform console (Blocage tab) reaches nothing: no page, no API (except the payment webhook and the health check)
  const { pathname: p0 } = request.nextUrl;
  if (p0 !== "/api/webhooks/chargily" && p0 !== "/api/health" && (await isBlockedIp(clientIp(request.headers)))) {
    return p0.startsWith("/api/")
      ? NextResponse.json({ error: "Access from this address is blocked.", code: "GWY-011" }, { status: 403 })
      : new NextResponse("Access from this address is blocked.", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const h = await hostStep(request);
  if (h.res) return h.res;
  const res = await handle(request);
  // the address decides the restaurant: a cookie left by another restaurant can never win on this host
  if (h.slug && request.cookies.get(SLUG_COOKIE)?.value !== h.slug) {
    res.cookies.set({ name: SLUG_COOKIE, value: h.slug, path: "/", httpOnly: false, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 4 });
  }
  return res;
}

function getRoleHome(role: string): string {
  switch (role) {
    case "SUPER_ADMIN":
    case "PLATFORM_ASSISTANT":
      return "/admin-panel";
    case "RESTAURANT_OWNER":
    case "ADMIN":
      return "/dashboard";
    case "KITCHEN":
      return "/kitchen/display";
    case "WAITER":
      return "/pos";
    case "CASHIER":
      return "/caisse";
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
