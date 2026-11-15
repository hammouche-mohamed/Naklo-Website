import type { Metadata } from "next";
import RestaurantStatus from "@/components/site/RestaurantStatus";

export const metadata: Metadata = { title: "Restaurant introuvable — Naklo", robots: { index: false, follow: false } };
export default function Page() {
  return <RestaurantStatus kind="missing" />;
}
