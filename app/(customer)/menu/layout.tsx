import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata(
  "/menu",
  "Menu du restaurant",
  "Parcourez le menu du restaurant depuis votre téléphone, consultez les plats et ajoutez votre sélection à la commande à table ou à emporter sur Naklo.",
);

export default function MenuLayout({ children }: { children: React.ReactNode }) {
  return children;
}
