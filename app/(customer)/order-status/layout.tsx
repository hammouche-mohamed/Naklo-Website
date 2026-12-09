import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata(
  "/order-status",
  "Suivi de commande",
  "Suivez l’avancement de votre commande auprès du restaurant, consultez les étapes de préparation et retrouvez le récapitulatif de vos plats commandés.",
);

export default function OrderStatusLayout({ children }: { children: React.ReactNode }) {
  return children;
}
