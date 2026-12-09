import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = {
  ...pageMetadata(
    "/select-role",
    "Choisir un espace de travail",
    "Sélectionnez le rôle de votre équipe pour accéder à l’espace de travail associé à votre restaurant dans Naklo.",
  ),
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function SelectRoleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
