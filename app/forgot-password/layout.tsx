import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = {
  ...pageMetadata(
    "/forgot-password",
    "Réinitialiser votre mot de passe",
    "Demandez un code par e-mail pour réinitialiser le mot de passe associé à votre compte Naklo et retrouver l’accès à votre espace restaurant en ligne.",
  ),
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
