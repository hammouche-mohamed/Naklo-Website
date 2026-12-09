import type { Metadata } from "next";

/** The public address of the site, without a trailing slash. */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://nakloapp.com").replace(/\/+$/, "");

export const HOME_TITLE = "Naklo — Menu QR et caisse pour restaurants";
export const HOME_DESCRIPTION = "Menu QR, écran cuisine et caisse pour restaurants en Algérie. Vos clients scannent la table et commandent depuis leur téléphone.";

/**
 * Title, description, canonical address and share card of one public page.
 * A page that sets its own openGraph replaces the site's, so the preview picture is named again here.
 */
export function pageMetadata(path: string, title: string, description: string): Metadata {
  const full = path === "/" ? title : `${title} | Naklo`;
  const image = { url: "/opengraph-image", width: 1200, height: 630, alt: "Naklo — Menu QR, cuisine et caisse pour restaurants" };
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", url: path, siteName: "Naklo", title: full, description, locale: "fr_DZ", images: [image] },
    twitter: { card: "summary_large_image", title: full, description, images: [image] },
  };
}
