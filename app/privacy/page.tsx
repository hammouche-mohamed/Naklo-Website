import type { Metadata } from "next";
import LegalPage from "@/components/site/LegalPage";

export const metadata: Metadata = { title: "Politique de confidentialité — Naklo" };
export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
