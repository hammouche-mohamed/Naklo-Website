import type { Metadata } from "next";
import LegalPage from "@/components/site/LegalPage";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata(
  "/terms",
  "Conditions d’utilisation",
  "Consultez les conditions d’utilisation de Naklo : règles d’accès à la plateforme de gestion de restaurant, responsabilités et modalités applicables au service.",
);
export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
