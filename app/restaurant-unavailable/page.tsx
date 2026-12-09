import type { Metadata } from "next";
import RestaurantStatus from "@/components/site/RestaurantStatus";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = {
  ...pageMetadata("/restaurant-unavailable", "Restaurant temporairement indisponible", "La commande en ligne de ce restaurant est temporairement fermée. Revenez plus tard pour consulter son menu et passer une commande si le service est disponible."),
  robots: { index: false, follow: false },
};
export default function Page() {
  return <RestaurantStatus kind="unavailable" />;
}
