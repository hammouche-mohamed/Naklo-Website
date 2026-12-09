import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata(
  "/cart",
  "Votre commande",
  "Vérifiez les plats choisis, ajustez les quantités et confirmez votre commande à table ou à emporter avant de l’envoyer au restaurant via Naklo.",
);

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return children;
}
