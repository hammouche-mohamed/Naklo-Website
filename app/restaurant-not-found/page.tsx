import type { Metadata } from "next";
import RestaurantStatus from "@/components/site/RestaurantStatus";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = {
  ...pageMetadata("/restaurant-not-found", "Restaurant introuvable", "Cette adresse ne correspond à aucun restaurant utilisant Naklo. Vérifiez le lien ou scannez à nouveau le code QR fourni par l’équipe du restaurant."),
  robots: { index: false, follow: false },
};
export default function Page() {
  return <RestaurantStatus kind="missing" />;
}
