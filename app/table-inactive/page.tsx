import type { Metadata } from "next";
import RestaurantStatus from "@/components/site/RestaurantStatus";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = {
  ...pageMetadata("/table-inactive", "Table indisponible", "Cette table est désactivée pour le moment. Demandez au personnel de vous installer à une autre table pour consulter le menu ou commander dans ce restaurant."),
  robots: { index: false, follow: false },
};
export default function Page() {
  return <RestaurantStatus kind="off" />;
}
