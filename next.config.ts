import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Browser-side protections, sent with every page.
 * The CSP only lets the page load code from itself (an injected <script src="evil"> would be blocked),
 * forbids being framed (clickjacking), and limits forms and <base>. Inline scripts stay allowed because
 * Next.js hydration needs them. Dev mode also needs eval for hot reload, so it is added there only.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isProd
    ? [
        { key: "Content-Security-Policy", value: csp },
        // browsers will only use HTTPS for this site (and its subdomains) for the next 2 years
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // do not advertise the framework
  // Keep Proxy's URL aligned with Next's internal origin so rewrites stay internal behind TLS termination.
  skipProxyUrlNormalize: true,
  // the dish photo background tool (lib/subjectModel.ts) loads its engine and model at run time, from a separate thread:
  // they must be shipped with that route on hosts that pack each route on its own
  outputFileTracingIncludes: {
    "/api/admin/photo-background": [
      "./models/u2netp.onnx",
      "./node_modules/onnxruntime-web/package.json",
      "./node_modules/onnxruntime-web/dist/ort.node.min.js",
      "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.{wasm,mjs}",
      "./node_modules/onnxruntime-common/package.json",
      "./node_modules/onnxruntime-common/dist/cjs/**/*",
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Platform console, owner and staff screens, and every API: never listed by search engines
        source: "/:area(admin-panel|api|dashboard|kitchen|pos|settings|subscription|logins|select-role)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      },
      {
        // The service worker must never be served from a stale cache, or updates would never reach devices
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
