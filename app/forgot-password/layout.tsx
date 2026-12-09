import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata("/forgot-password", "Mot de passe oublié", "Réinitialisez le mot de passe de votre compte Naklo.");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
