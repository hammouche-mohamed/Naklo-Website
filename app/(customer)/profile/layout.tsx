import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata(
  "/profile",
  "Historique de vos commandes",
  "Retrouvez l’historique des commandes enregistrées sur cet appareil, relancez une commande précédente et réglez la langue ou l’apparence de votre espace.",
);

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
