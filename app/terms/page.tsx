import type { Metadata } from "next";
import LegalPage from "@/components/site/LegalPage";

export const metadata: Metadata = { title: "Conditions d'utilisation — Naklo" };
export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
