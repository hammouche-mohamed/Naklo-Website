import type { Metadata } from "next";
import Landing from "@/components/site/Landing";
import { prisma } from "@/lib/db";
import { publicPlan, trialPlan } from "@/lib/plans";
import { getPlatformSettings } from "@/lib/platform";
import { FAQ_FR } from "@/lib/site/landing-faq";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_URL, pageMetadata } from "@/lib/site/seo";

export const metadata: Metadata = pageMetadata("/", HOME_TITLE, HOME_DESCRIPTION);

// rebuilt at most once an hour, so the prices described to search engines follow the platform console
export const revalidate = 3600;

async function pricing() {
  try {
    const plans = (await prisma.platformPlan.findMany({ orderBy: { priceDzd: "asc" } })).map(publicPlan);
    const [settings, basic] = await Promise.all([getPlatformSettings(), trialPlan()]);
    return { plans, trial: { days: settings.defaultTrialDays, plan: basic ? { id: basic.id, name: basic.name } : null } };
  } catch {
    return { plans: [], trial: null }; // no database (for example while building elsewhere): the page fetches them itself
  }
}

function offersOf(plans: ReturnType<typeof publicPlan>[]) {
  return plans
      .filter((p) => p.priceDzd > 0)
      .map((p) => ({
        "@type": "Offer",
        name: p.name,
        ...(p.description ? { description: p.description } : {}),
        price: p.priceDzd,
        priceCurrency: "DZD",
        priceSpecification: { "@type": "UnitPriceSpecification", price: p.priceDzd, priceCurrency: "DZD", unitCode: "MON" },
        url: `${SITE_URL}/#prices`,
      }));
}

export default async function HomePage() {
  // only real contact details: the placeholders shown when these are not set must not be published as fact
  const email = process.env.NEXT_PUBLIC_NAKLO_EMAIL;
  const telephone = process.env.NEXT_PUBLIC_NAKLO_PHONE;
  const { plans, trial } = await pricing();
  const list = offersOf(plans);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "Naklo",
        url: SITE_URL,
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Naklo",
        url: SITE_URL,
        logo: `${SITE_URL}/brand/naklo-icon.png`,
        ...(email || telephone
          ? { contactPoint: { "@type": "ContactPoint", contactType: "customer support", ...(email ? { email } : {}), ...(telephone ? { telephone } : {}), areaServed: "DZ", availableLanguage: ["fr", "ar", "en"] } }
          : {}),
      },
      {
        "@type": "SoftwareApplication",
        name: "Naklo",
        url: SITE_URL,
        description: HOME_DESCRIPTION,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        publisher: { "@id": `${SITE_URL}/#organization` },
        ...(list.length ? { offers: list } : {}),
      },
      {
        "@type": "FAQPage",
        inLanguage: "fr",
        mainEntity: ([1, 2, 3, 4, 5] as const).map((n) => ({
          "@type": "Question",
          name: FAQ_FR[`q${n}`],
          acceptedAnswer: { "@type": "Answer", text: FAQ_FR[`a${n}`] },
        })),
      },
    ],
  };
  return (
    <>
      {/* "<" is escaped so text typed in the console can never close the script tag */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <Landing initialPlans={plans} initialTrial={trial} />
    </>
  );
}
