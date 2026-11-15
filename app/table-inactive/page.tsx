import type { Metadata } from "next";
import RestaurantStatus from "@/components/site/RestaurantStatus";

export const metadata: Metadata = { title: "Table indisponible — Naklo", robots: { index: false, follow: false } };
export default function Page() {
  return <RestaurantStatus kind="off" />;
}
