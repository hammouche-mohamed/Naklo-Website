/**
 * Restaurant addresses: pizza.naklo.dz  ->  the restaurant whose slug is "pizza".
 * DNS has one wildcard record (*.naklo.dz); the app reads the host name of each request and looks the slug up.
 *
 * NEXT_PUBLIC_ROOT_DOMAIN = the main domain, with the port while developing: "naklo.dz" or "localhost:3000".
 * Leave it empty to turn subdomains off (the app keeps working with the /Rpublicsharelink/<slug> addresses).
 */

const rootRaw = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
const noPort = (h: string) => h.replace(/:\d+$/, "");

export const ROOT_HOST = rootRaw; // naklo.dz  or  localhost:3000
export const ROOT_NAME = noPort(rootRaw); // naklo.dz  or  localhost
export const subdomainsEnabled = ROOT_NAME.length > 0;

/** Names a restaurant can never take: they belong to the platform (site, admin, mail, API...). */
export const RESERVED_SLUGS = new Set([
  "www", "admin", "administrator", "root", "super", "superadmin", "panel", "admin-panel", "dashboard", "app", "apps", "api", "auth", "login", "signup",
  "register", "account", "accounts", "billing", "pay", "payment", "payments", "checkout", "static", "assets", "cdn", "media", "files", "img", "images",
  "mail", "email", "smtp", "imap", "pop", "ftp", "ns1", "ns2", "dns", "vpn", "ssh", "git", "dev", "test", "testing", "staging", "demo", "beta", "preview",
  "status", "health", "monitor", "support", "help", "contact", "docs", "blog", "news", "shop", "store", "web", "site", "naklo", "nakload", "security",
  "legal", "terms", "privacy", "about", "cron", "webhook", "webhooks", "kitchen", "pos", "menu", "scan", "cib", "edahabia", "chargily", "baridimob", "null", "undefined",
]);

/** 3-30 characters: lowercase letters, digits and single hyphens inside (a valid DNS label). */
export const SLUG_RE = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){1,28}[a-z0-9]$/;

/** For looking a name up: older names (up to 40 characters from the first sign-up code) must still resolve. */
export const LABEL_RE = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9]))*$/;
export const isLookupName = (label: string) => label.length >= 1 && label.length <= 63 && LABEL_RE.test(label) && !RESERVED_SLUGS.has(label);

export function slugProblem(slug: string): "format" | "reserved" | null {
  if (!SLUG_RE.test(slug)) return "format";
  if (RESERVED_SLUGS.has(slug)) return "reserved";
  return null;
}

/**
 * The first label of the host when it sits under the root domain, else null.
 * "pizza.naklo.dz" -> "pizza";  "naklo.dz" -> null;  "a.b.naklo.dz" -> "a.b" (never a valid slug, so it ends up "not found").
 */
export function subdomainOf(hostHeader: string | null): string | null {
  if (!subdomainsEnabled || !hostHeader) return null;
  const host = noPort(hostHeader.trim().toLowerCase());
  if (host === ROOT_NAME) return null;
  if (!host.endsWith("." + ROOT_NAME)) return null;
  return host.slice(0, host.length - ROOT_NAME.length - 1);
}

/** The public address of a restaurant: https://pizza.naklo.dz (http while developing). */
export function restaurantOrigin(slug: string): string | null {
  if (!subdomainsEnabled) return null;
  const dev = ROOT_NAME === "localhost" || /^(\d+\.){3}\d+$/.test(ROOT_NAME);
  return `${dev ? "http" : "https"}://${slug}.${ROOT_HOST}`;
}
