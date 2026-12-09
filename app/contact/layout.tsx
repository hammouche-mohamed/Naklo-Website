import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata(
  "/contact",
  "Contacter Naklo",
  "Contactez Naklo pour demander une démonstration, parler de votre restaurant ou transmettre vos questions sur le service et ses outils de gestion.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
