/**
 * Restaurant addresses: pizza.nakloapp.com  ->  the restaurant whose slug is "pizza".
 * DNS has one wildcard record (*.nakloapp.com); the app reads the host name of each request and looks the slug up.
 *
 * NEXT_PUBLIC_ROOT_DOMAIN = the main domain, with the port while developing: "nakloapp.com" or "localhost:3000".
 * Leave it empty to turn subdomains off (the app keeps working with the /Rpublicsharelink/<slug> addresses).
 */

import { SITE_URL } from "./site/seo";

const rootRaw = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/+$/, "");
const noPort = (h: string) => h.replace(/:\d+$/, "");
const siteHost = new URL(SITE_URL).hostname.toLowerCase();

export const ROOT_HOST = process.env.NODE_ENV === "production" ? siteHost : rootRaw;
export const ROOT_NAME = noPort(ROOT_HOST);
export const subdomainsEnabled = ROOT_NAME.length > 0;

function parseAuthority(value: string | null): { hostname: string; port: string } | null {
  const raw = value?.trim().toLowerCase();
  if (!raw || raw.length > 255 || /[\s,/@\\?#]/.test(raw)) return null;
  try {
    const url = new URL(`http://${raw}`);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    const hostname = url.hostname.replace(/\.$/, "");
    if (!hostname || (!/^[a-z0-9.-]+$/.test(hostname) && !/^\[[0-9a-f:]+\]$/.test(hostname))) return null;
    return { hostname, port: url.port };
  } catch {
    return null;
  }
}

function isLocalHostname(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "::1" || host === "0.0.0.0") return true;
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) return false;
  const [a, b] = parts.map(Number);
  return a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function isNakloHostname(hostname: string): boolean {
  return hostname === siteHost || hostname.endsWith(`.${siteHost}`);
}

/** Build public absolute URLs from the validated Host header, never forwarded-host headers. */
export function publicRequestOrigin(hostHeader: string | null): string {
  const authority = parseAuthority(hostHeader);
  if (process.env.NODE_ENV === "production") {
    return authority && isNakloHostname(authority.hostname) ? `https://${authority.hostname}` : SITE_URL;
  }
  if (!authority) return "http://localhost:3000";
  if (isLocalHostname(authority.hostname)) {
    const hostname = authority.hostname === "0.0.0.0" ? "localhost" : authority.hostname;
    return `http://${hostname}${authority.port ? `:${authority.port}` : ""}`;
  }
  if (isNakloHostname(authority.hostname)) return `https://${authority.hostname}`;
  const configuredRoot = parseAuthority(rootRaw)?.hostname;
  if (configuredRoot && (authority.hostname === configuredRoot || authority.hostname.endsWith(`.${configuredRoot}`))) {
    const protocol = isLocalHostname(configuredRoot) ? "http" : "https";
    return `${protocol}://${authority.hostname}${authority.port ? `:${authority.port}` : ""}`;
  }
  return "http://localhost:3000";
}

/** Use the configured app URL only when it is a safe public origin. */
export function publicAppOrigin(): string | null {
  const fallback = process.env.NODE_ENV === "production" ? SITE_URL : null;
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return fallback;
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return fallback;
    const hostname = url.hostname.toLowerCase();
    if (process.env.NODE_ENV === "production") {
      if (url.protocol === "https:" && !url.port && (hostname === siteHost || hostname === `www.${siteHost}`)) return url.origin;
      return SITE_URL;
    }
    if (isLocalHostname(hostname)) return url.origin;
    if (url.protocol === "https:" && isNakloHostname(hostname)) return `https://${hostname}`;
  } catch {
    return fallback;
  }
  return fallback;
}

export function isMainHostname(hostHeader: string | null): boolean {
  const authority = parseAuthority(hostHeader);
  if (!authority) return false;
  if (process.env.NODE_ENV === "production") {
    return authority.hostname === siteHost || authority.hostname === `www.${siteHost}`;
  }
  return authority.hostname === ROOT_NAME ||
    authority.hostname === `www.${ROOT_NAME}` ||
    authority.hostname === siteHost ||
    authority.hostname === `www.${siteHost}` ||
    isLocalHostname(authority.hostname);
}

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
 * "pizza.nakloapp.com" -> "pizza";  "nakloapp.com" -> null;  "a.b.nakloapp.com" -> "a.b" (never a valid slug, so it ends up "not found").
 */
export function subdomainOf(hostHeader: string | null): string | null {
  if (!subdomainsEnabled) return null;
  const authority = parseAuthority(hostHeader);
  if (!authority) return null;
  const host = authority.hostname;
  if (host === ROOT_NAME) return null;
  if (!host.endsWith("." + ROOT_NAME)) return null;
  return host.slice(0, host.length - ROOT_NAME.length - 1);
}

/** The public address of a restaurant: https://pizza.nakloapp.com (http on local development hosts). */
export function restaurantOrigin(slug: string): string | null {
  if (!subdomainsEnabled) return null;
  const dev = process.env.NODE_ENV !== "production" && isLocalHostname(ROOT_NAME);
  return `${dev ? "http" : "https"}://${slug}.${ROOT_HOST}`;
}
