import type { Metadata, Viewport } from "next";
import { Cormorant, Jost, IBM_Plex_Sans_Arabic, Noto_Naskh_Arabic } from "next/font/google";
import "./globals.css";
import ErrorCodes from "@/components/shared/ErrorCodes";
import { LanguageProvider } from "@/lib/LanguageContext";
import { ConfirmProvider } from "@/lib/confirm";
import PwaRegister from "@/components/shared/PwaRegister";
import ErrorReporter from "@/components/shared/ErrorReporter";

// Typography: editorial serif (dishes, headings) + quiet sans, each with an Arabic partner
const cormorant = Cormorant({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jost = Jost({
  subsets: ["latin"],
  variable: "--font-jost",
  display: "swap",
});

const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-naskh",
  display: "swap",
});

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-arabic",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f2ec" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0e0c" },
  ],
};

const TITLE = "Naklo — Menu QR et caisse pour restaurants";
const DESCRIPTION = "Menu QR, écran cuisine et caisse pour restaurants en Algérie. Vos clients scannent la table et commandent depuis leur téléphone.";

export const metadata: Metadata = {
  // shared links need full addresses for the preview picture (app/opengraph-image.tsx)
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://nakloapp.com"),
  applicationName: "Naklo",
  appleWebApp: { capable: true, title: "Naklo", statusBarStyle: "default" },
  title: {
    template: "%s | Naklo",
    default: TITLE,
  },
  description: DESCRIPTION,
  openGraph: { type: "website", url: "/", siteName: "Naklo", title: TITLE, description: DESCRIPTION, locale: "fr_DZ" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Blocking inline script — prevents flash-of-light-theme on dark mode */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light"}catch(e){}})();`,
          }}
        />
        <link rel="preload" href="/fonts/material-symbols.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body
        className={`${cormorant.variable} ${jost.variable} ${naskh.variable} ${plexArabic.variable} antialiased`}
      >
        <LanguageProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </LanguageProvider>
        <PwaRegister />
        <ErrorReporter />
        <ErrorCodes />
      </body>
    </html>
  );
}
