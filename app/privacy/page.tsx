import type { Metadata } from "next";
import LegalPage from "@/components/site/LegalPage";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata(
  "/privacy",
  "Politique de confidentialité",
  "Lisez la politique de confidentialité de Naklo pour comprendre comment les données des restaurants, de leur équipe et de leurs clients sont traitées.",
);
export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
