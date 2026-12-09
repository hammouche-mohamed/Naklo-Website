import type { Metadata } from "next";
import LegalPage from "@/components/site/LegalPage";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata("/privacy", "Politique de confidentialité", "Comment Naklo traite les données des restaurants et de leurs clients.");
export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
