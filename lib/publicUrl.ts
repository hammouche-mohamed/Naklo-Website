import { publicAppOrigin, publicRequestOrigin, restaurantOrigin } from "@/lib/hosts";

/**
 * The public address that QR codes and share links point to.
 * Restaurants never bring their own domain: every address is under the Naklo domain.
 * Use a validated NEXT_PUBLIC_APP_URL, then the validated browser host during development.
 */
const clean = (u: string) => u.trim().replace(/\/+$/, "").replace(/\/scan$/, "");

export function publicOrigin(_unused?: string | null): string {
  const configured = publicAppOrigin();
  if (configured) return clean(configured);
  if (typeof window === "undefined") return "";
  return publicRequestOrigin(window.location.host);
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
/** The takeaway link: the restaurant's own address (pizza.nakloapp.com) when subdomains are on, else the share-link path. */
export const takeawayUrl = (slug: string, _unused?: string | null) => restaurantOrigin(slug) || `${publicOrigin()}/Rpublicsharelink/${slug}`;
