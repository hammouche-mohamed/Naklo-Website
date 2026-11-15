import { restaurantOrigin } from "@/lib/hosts";

/**
 * The public address that QR codes and share links point to.
 * Restaurants never bring their own domain: every address is under the Naklo domain.
 * Order: NEXT_PUBLIC_APP_URL from .env (set it once when you deploy), then the address the page is currently opened on (fine while developing).
 */
const clean = (u: string) => u.trim().replace(/\/+$/, "").replace(/\/scan$/, "");

export function publicOrigin(_unused?: string | null): string {
  const env = process.env.NEXT_PUBLIC_APP_URL;
  if (env && env.trim()) return clean(env);
  if (typeof window === "undefined") return "";
  return window.location.origin.replace("0.0.0.0", "localhost");
}

/** True for addresses that only work on this machine or this Wi-Fi (localhost, 192.168.x.x…). */
export function isLocalUrl(url: string): boolean {
  try {
    const h = new URL(url).hostname;
    return /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.endsWith(".local") || h === "[::1]";
  } catch {
    return false;
  }
}

export const tableUrl = (tableId: string, custom?: string | null) => `${publicOrigin(custom)}/scan/${tableId}`;
/** The takeaway link: the restaurant's own address (pizza.naklo.dz) when subdomains are on, else the share-link path. */
export const takeawayUrl = (slug: string, _unused?: string | null) => restaurantOrigin(slug) || `${publicOrigin()}/Rpublicsharelink/${slug}`;
