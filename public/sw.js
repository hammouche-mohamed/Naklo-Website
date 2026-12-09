/* Naklo service worker: keeps screens working when the connection drops.
   - app files (JS, CSS, fonts, icon font): saved once, served instantly
   - pages and the last menu / tables / kitchen tickets: network first, the saved copy when offline
   - everything else (orders, payments, login...) always goes to the network, never cached */
const VERSION = "v8";
const STATIC = `naklo-static-${VERSION}`;
const PAGES = `naklo-pages-${VERSION}`;
const DATA = `naklo-data-${VERSION}`;
const EXT = `naklo-ext-${VERSION}`;
const KEEP = [STATIC, PAGES, DATA, EXT];

// The only API reads that are saved for offline use
const DATA_API = [/^\/api\/restaurants\/[^/]+\/menu$/, /^\/api\/admin\/menu$/, /^\/api\/admin\/tables$/, /^\/api\/kitchen\/orders$/];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll(["/offline.html", "/pwa-icon/192", "/fonts/material-symbols.woff2"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The app asks us to forget private screens and data when someone logs out
self.addEventListener("message", (event) => {
  if (event.data === "clear-data") event.waitUntil(Promise.all([caches.delete(PAGES), caches.delete(DATA)]));
});

const withTimeout = (request, ms) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(request, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
};

async function networkFirst(request, cacheName, isNavigation) {
  const cache = await caches.open(cacheName);
  try {
    const res = await withTimeout(request, 6000);
    // Redirected responses can't be replayed for navigations; only keep clean copies
    if (res.ok && !res.redirected && res.type === "basic") cache.put(request, res.clone());
    return res;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (isNavigation) {
      const offline = await caches.match("/offline.html");
      if (offline) return offline;
    }
    return new Response(JSON.stringify({ error: "offline" }), { status: 503, headers: { "Content-Type": "application/json" } });
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then(async (res) => {
      if (res.ok || res.type === "opaque") {
        await cache.put(request, res.clone());
        if (max) {
          const keys = await cache.keys();
          if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
        }
      }
      return res;
    })
    .catch(() => cached);
  return cached || refresh;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Other sites' files are left to the browser: the security policy (connect-src 'self') forbids fetching them from here,
  // so handling them would leave broken pictures
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  if (path.startsWith("/_next/static/") || path.startsWith("/pwa-icon/") || path.startsWith("/assets/") || path.startsWith("/fonts/")) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }
  if (path.startsWith("/media/")) {
    event.respondWith(staleWhileRevalidate(request, EXT, 150));
    return;
  }
  if (path.startsWith("/api/")) {
    if (DATA_API.some((re) => re.test(path))) event.respondWith(networkFirst(request, DATA, false));
    return;
  }
  if (path.startsWith("/_next/")) return;

  const isNavigation = request.mode === "navigate";
  // Next fetches page data for in-app navigation with an RSC header
  if (isNavigation || request.headers.get("RSC")) event.respondWith(networkFirst(request, PAGES, isNavigation));
});
