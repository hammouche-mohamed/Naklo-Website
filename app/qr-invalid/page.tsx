import type { Metadata } from "next";
import RestaurantStatus from "@/components/site/RestaurantStatus";

export const metadata: Metadata = { title: "QR code invalide — Naklo", robots: { index: false, follow: false } };
export default function Page() {
  return <RestaurantStatus kind="qr" />;
}
