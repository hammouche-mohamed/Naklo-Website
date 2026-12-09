import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata("/signup", "Essai gratuit", "Créez votre restaurant en deux minutes. Essai gratuit, sans carte bancaire.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
