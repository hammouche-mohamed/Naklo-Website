import type { MetadataRoute } from "next";

/** Makes Naklo installable ("Add to home screen"): opens full screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Naklo",
    short_name: "Naklo",
    description: "Menu QR, écran cuisine et caisse pour restaurants.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f5f2ec",
    theme_color: "#17130f",
    lang: "fr",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
