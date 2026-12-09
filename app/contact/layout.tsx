import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata("/contact", "Demander une démo", "Parlons de votre restaurant. Une démonstration de 20 minutes, sur votre propre menu. Réponse sous 24 h.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
