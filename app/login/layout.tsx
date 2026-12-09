import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = {
  ...pageMetadata(
  "/login",
  "Connexion à votre espace restaurant",
  "Connectez-vous à votre compte Naklo pour accéder aux espaces de gestion de votre restaurant et retrouver vos outils de commandes, de caisse et d’équipe.",
),
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
