import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site/seo";

/** The public pages of the main site. App screens, the API and restaurants' own addresses are never listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/signup", "/contact", "/login", "/terms", "/privacy"].map((path) => ({
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
  }));
}
