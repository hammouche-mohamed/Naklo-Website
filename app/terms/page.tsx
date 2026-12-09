import type { Metadata } from "next";
import LegalPage from "@/components/site/LegalPage";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata("/terms", "Conditions d'utilisation", "Les conditions d'utilisation du service Naklo pour les restaurants.");
export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
