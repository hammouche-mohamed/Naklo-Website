import type { Metadata } from "next";

/** The public address of the site, without a trailing slash. */
export const SITE_URL = "https://nakloapp.com";

export const HOME_TITLE = "Naklo  -  Gestion de restaurant, menu QR et caisse";
export const HOME_DESCRIPTION = "Naklo réunit le menu QR, la prise de commandes, le suivi en cuisine et la caisse pour simplifier la gestion quotidienne de votre restaurant en Algérie.";

/**
 * Title, description, canonical address and share card of one public page.
 * A page that sets its own openGraph replaces the site's, so the preview picture is named again here.
 */
export function pageMetadata(path: string, title: string, description: string): Metadata {
  const full = path === "/" ? title : `${title} | Naklo`;
  const url = new URL(path, SITE_URL).toString();
  const image = { url: "/opengraph-image", width: 1200, height: 630, alt: "Naklo  -  Menu QR, cuisine et caisse pour restaurants" };
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: "Naklo", title: full, description, locale: "fr_DZ", images: [image] },
    twitter: { card: "summary_large_image", title: full, description, images: [image] },
  };
}
