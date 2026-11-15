import type { MetadataRoute } from "next";

/** Search engines may list the public site and restaurant menus. The platform console is deliberately NOT named here (robots.txt is public): it is covered by the X-Robots-Tag header and its page meta. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/kitchen", "/pos", "/settings", "/subscription", "/logins", "/select-role", "/login"] }],
  };
}
