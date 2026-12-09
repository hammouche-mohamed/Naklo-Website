import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = {
  ...pageMetadata(
  "/signup",
  "Créer un compte restaurant",
  "Créez le compte Naklo de votre restaurant et préparez les accès de votre équipe pour gérer le menu, les commandes, la cuisine et la caisse au même endroit.",
),
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
