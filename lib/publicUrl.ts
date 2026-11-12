/**
 * The public address that QR codes and share links point to.
 * Order: the restaurant's own domain (Settings › Public address),
 * then NEXT_PUBLIC_APP_URL from .env (set it once when you deploy),
 * then the address the page is currently opened on (fine while developing).
 */
const clean = (u: string) => u.trim().replace(/\/+$/, "").replace(/\/scan$/, "");

export function publicOrigin(custom?: string | null): string {
  if (custom && custom.trim()) return clean(custom);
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
export const takeawayUrl = (slug: string, custom?: string | null) => `${publicOrigin(custom)}/Rpublicsharelink/${slug}`;
