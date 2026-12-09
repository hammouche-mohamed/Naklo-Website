import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata("/login", "Se connecter", "Connectez-vous à l’espace de votre restaurant sur Naklo.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
