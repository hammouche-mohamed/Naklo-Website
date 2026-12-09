import type { Metadata } from "next";
import RestaurantStatus from "@/components/site/RestaurantStatus";
import { pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = {
  ...pageMetadata("/qr-invalid", "QR code de table invalide", "Ce code QR de table n’est plus valide. Demandez à l’équipe du restaurant le code actuel pour accéder au menu et commander depuis votre téléphone."),
  robots: { index: false, follow: false },
};
export default function Page() {
  return <RestaurantStatus kind="qr" />;
}
