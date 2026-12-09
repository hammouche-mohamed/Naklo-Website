import type { Metadata } from "next";
import { headers } from "next/headers";
import RestaurantStatus from "@/components/site/RestaurantStatus";
import UnclaimedRestaurantLanding from "@/components/site/UnclaimedRestaurantLanding";
import { pageMetadata } from "@/lib/site/seo";
import { ROOT_HOST, slugProblem, subdomainOf } from "@/lib/hosts";

export const metadata: Metadata = {
  ...pageMetadata("/restaurant-not-found", "Restaurant introuvable", "Cette adresse ne correspond à aucun restaurant utilisant Naklo. Vérifiez le lien ou scannez à nouveau le code QR fourni par l’équipe du restaurant."),
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ subdomain?: string | string[] }>;
}) {
  const { subdomain } = await searchParams;
  const requestedHostLabel = subdomainOf((await headers()).get("host"));
  const claimableSubdomain =
    typeof subdomain === "string" &&
    subdomain === requestedHostLabel &&
    slugProblem(subdomain) === null
      ? subdomain
      : null;

  if (claimableSubdomain) {
    return <UnclaimedRestaurantLanding subdomain={claimableSubdomain} rootHost={ROOT_HOST} />;
  }

  return <RestaurantStatus kind="missing" />;
}
