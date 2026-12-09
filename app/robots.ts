import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site/seo";

// search engines and AI assistants, all welcome on the public pages
const CRAWLERS = ["*", "Googlebot", "Bingbot", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "ClaudeBot", "Google-Extended"];

// app screens (a rule matches every address that starts with it). robots.txt is public, so the platform console
// is deliberately NOT named here: it is covered by the X-Robots-Tag header and its page meta.
const PRIVATE = [
  "/api/",
  "/dashboard", "/menu-manager", "/ingredients", "/audit", "/logins", "/table-manager", "/settings", "/orders", "/history", "/analytics", "/staff",
  "/subscription", "/stock", "/reservations", "/customers", "/reviews", "/promotions", "/packs", "/cash", "/support", "/branches",
  "/kitchen", "/pos", "/caisse", "/select-role", "/receipt", "/cart", "/order-status", "/profile", "/scan",
];

export default function robots(): MetadataRoute.Robots {
  return {
    // one shared group: a crawler named in robots.txt ignores the "*" group, so each must see the same rules
    rules: [{ userAgent: CRAWLERS, allow: "/", disallow: PRIVATE }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
