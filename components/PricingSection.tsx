"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

interface PlanFeature {
  text: string;
  included: boolean;
}

interface PlatformPlan {
  id: string;
  name: string;
  priceDzd: number;
  priceSemiAnnual?: number | null;
  priceYearly?: number | null;
  description: string;
  tags?: string | null; // JSON array of strings
  features: string; // JSON string or array
  popular: boolean;
}

const defaultFallbackPlans: PlatformPlan[] = [
  {
    id: "FREE",
    name: "Free",
    priceDzd: 0,
    priceSemiAnnual: 0,
    priceYearly: 0,
    description: "Perfect for small cafés testing the waters.",
    tags: null,
    popular: false,
    features: JSON.stringify([
      { text: "Up to 2 tables", included: true },
      { text: "Digital NFC menu", included: true },
      { text: "Basic KDS display", included: true },
      { text: "Community support", included: true },
      { text: "Naklo branding", included: true },
      { text: "Advanced analytics", included: false },
      { text: "Custom branding", included: false },
      { text: "Multi-role staff", included: false },
      { text: "Priority support", included: false },
    ]),
  },
  {
    id: "PRO",
    name: "Pro",
    priceDzd: 4900,
    priceSemiAnnual: 26460,
    priceYearly: 47040,
    description: "For growing restaurants that want the full suite.",
    tags: JSON.stringify(["MOST POPULAR"]),
    popular: true,
    features: JSON.stringify([
      { text: "Unlimited tables", included: true },
      { text: "Digital NFC menu", included: true },
      { text: "Full KDS with filters", included: true },
      { text: "Advanced analytics", included: true },
      { text: "Custom branding", included: true },
      { text: "Multi-role staff access", included: true },
      { text: "Priority support", included: true },
      { text: "Printable QR codes", included: true },
    ]),
  },
  {
    id: "ENTERPRISE",
    name: "Enterprise",
    priceDzd: 12000,
    priceSemiAnnual: 64800,
    priceYearly: 115200,
    description: "For chains and hotel groups with complex needs.",
    tags: null,
    popular: false,
    features: JSON.stringify([
      { text: "Everything in Pro", included: true },
      { text: "Multi-branch management", included: true },
      { text: "Dedicated account manager", included: true },
      { text: "Custom integrations (PMS, ERP)", included: true },
      { text: "SLA guarantee (99.9% uptime)", included: true },
      { text: "Staff training & onboarding", included: true },
      { text: "Custom reporting", included: true },
      { text: "White-label option", included: true },
    ]),
  },
];

export default function PricingSection() {
  const [plans, setPlans] = useState<PlatformPlan[]>(defaultFallbackPlans);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "semi" | "yearly">("monthly");

  useEffect(() => {
    const controller = new AbortController();
    async function loadPlans() {
      try {
        const res = await fetch("/api/plans", { signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          if (data.plans && data.plans.length > 0) {
            setPlans(data.plans);
          }
        }
      } catch (err: any) {
        // Silently ignore aborted fetches (component unmounted) and network errors
        // (e.g. database not running). The fallback plans will be used instead.
        if (err?.name !== "AbortError") {
          console.warn("Plans API unavailable, using defaults.");
        }
      }
    }
    loadPlans();
    return () => controller.abort();
  }, []);

  return (
    <div className="space-y-12 w-full">
      {/* Billing Switcher */}
      <div className="flex justify-center">
        <div className="flex gap-xs bg-surface-container-low p-xs rounded-2xl border border-outline-variant shadow-sm">
          {[
            { key: "monthly", label: "Monthly" },
            { key: "semi", label: "6 Months", discount: "10% Off" },
            { key: "yearly", label: "Yearly", discount: "20% Off" }
          ].map((b) => (
            <button key={b.key} onClick={() => setBillingCycle(b.key as any)}
              className={`px-lg py-sm rounded-xl text-xs font-bold transition-all flex items-center gap-xs relative ${
                billingCycle === b.key
                  ? "bg-primary text-white shadow-md scale-[1.02]"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}>
              <span>{b.label}</span>
              {b.discount && (
                <span className={`text-[9px] px-sm py-[2px] rounded-full font-bold uppercase ${
                  billingCycle === b.key ? "bg-white/20 text-white" : "bg-primary/10 text-primary"
                }`}>
                  {b.discount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-lg items-stretch">
      {plans.map((plan) => {
        const parsedFeatures: PlanFeature[] = typeof plan.features === "string" 
          ? JSON.parse(plan.features) 
          : plan.features;

        const parsedTags: string[] = typeof plan.tags === "string" 
          ? JSON.parse(plan.tags) 
          : plan.tags || [];

        const isPro = plan.id === "PRO" || plan.popular;
        const isEnterprise = plan.id === "ENTERPRISE";

        const planPrice = billingCycle === "monthly" 
          ? plan.priceDzd 
          : billingCycle === "semi" 
          ? (plan.priceSemiAnnual ?? Math.round(plan.priceDzd * 6 * 0.9)) 
          : (plan.priceYearly ?? Math.round(plan.priceDzd * 12 * 0.8));

        const periodText = billingCycle === "monthly" 
          ? "mo" 
          : billingCycle === "semi" 
          ? "6 mo" 
          : "yr";

        const monthlyRate = billingCycle === "monthly" 
          ? plan.priceDzd 
          : billingCycle === "semi" 
          ? Math.round(planPrice / 6) 
          : Math.round(planPrice / 12);

        if (isPro) {
          return (
            <div key={plan.id} className="flex flex-col p-xl rounded-[32px] relative overflow-hidden text-white hover:shadow-2xl transition-all"
              style={{ background: "linear-gradient(160deg, var(--color-primary) 0%, #7c2e00 60%, var(--color-secondary) 100%)", boxShadow: "0 20px 60px rgba(158,61,0,0.35)" }}>
              {parsedTags.length > 0 && (
                <div className="absolute top-lg right-lg flex gap-xs">
                  {parsedTags.map((tag, idx) => (
                    <span key={idx} className="px-sm py-[3px] rounded-full text-xs font-bold uppercase tracking-widest"
                      style={{ backgroundColor: "var(--color-secondary-container)", color: "var(--color-on-secondary-container)" }}>
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full opacity-20 blur-3xl" style={{ backgroundColor: "var(--color-secondary-container)" }} />
              <div className="mb-lg relative z-10">
                <span className="text-xs font-bold uppercase tracking-widest opacity-80">{plan.name}</span>
                <div className="mt-sm flex items-baseline gap-xs">
                  <span className="font-display-lg text-5xl font-black">{planPrice.toLocaleString()}</span>
                  <span className="opacity-80 font-bold">DZD / {periodText}</span>
                </div>
                {billingCycle !== "monthly" && planPrice > 0 && (
                  <p className="text-[11px] opacity-75 mt-xs font-medium bg-white/10 px-sm py-[2px] rounded-md inline-block">
                    Equivalent to {monthlyRate.toLocaleString()} DZD/mo
                  </p>
                )}
                <p className="text-sm opacity-80 mt-sm">{plan.description}</p>
              </div>
              <div className="space-y-sm flex-1 mb-xl relative z-10">
                {parsedFeatures.map((f) => (
                  <div key={f.text} className={`flex items-center gap-sm text-sm ${f.included ? "" : "opacity-40"}`}>
                    <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1", color: f.included ? "var(--color-secondary-container)" : "inherit" }}>
                      {f.included ? "check_circle" : "remove"}
                    </span>
                    <span>{f.text}</span>
                  </div>
                ))}
              </div>
              <Link href={`/signup?plan=${plan.id.toLowerCase()}&billing=${billingCycle}`}
                className="w-full text-center py-md rounded-2xl font-bold transition-all hover:opacity-90 active:scale-95 relative z-10"
                style={{ backgroundColor: "white", color: "var(--color-primary)" }}>
                Start Pro Trial
              </Link>
            </div>
          );
        }

        return (
          <div key={plan.id} className="flex flex-col p-xl rounded-[32px] border border-outline-variant bg-surface-container-lowest hover:shadow-lg transition-all"
            style={{ boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}>
            <div className="mb-lg">
              <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">{plan.name}</span>
              <div className="mt-sm flex items-baseline gap-xs">
                {isEnterprise && planPrice === 0 ? (
                  <span className="font-display-lg text-5xl font-black">Custom</span>
                ) : (
                  <>
                    <span className="font-display-lg text-5xl font-black">{planPrice.toLocaleString()}</span>
                    <span className="text-on-surface-variant font-bold">DZD / {periodText}</span>
                  </>
                )}
              </div>
              {billingCycle !== "monthly" && planPrice > 0 && (
                <p className="text-[11px] text-on-surface-variant mt-xs font-medium bg-surface-container px-sm py-[2px] rounded-md inline-block">
                  Equivalent to {monthlyRate.toLocaleString()} DZD/mo
                </p>
              )}
              <p className="text-sm text-on-surface-variant mt-sm">{plan.description}</p>
            </div>
            <div className="space-y-sm flex-1 mb-xl">
              {parsedFeatures.map((f) => (
                <div key={f.text} className={`flex items-center gap-sm text-sm ${f.included ? "" : "opacity-40"}`}>
                  <span className="material-symbols-outlined text-green-500" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                    {f.included ? "check_circle" : "remove"}
                  </span>
                  <span>{f.text}</span>
                </div>
              ))}
            </div>
            {isEnterprise ? (
              <a href="mailto:sales@naklo.dz"
                className="w-full text-center py-md rounded-2xl font-bold border-2 border-outline-variant hover:border-primary hover:text-primary transition-all">
                Contact Sales
              </a>
            ) : (
              <Link href="/login"
                className="w-full text-center py-md rounded-2xl font-bold border-2 border-outline-variant hover:border-primary hover:text-primary transition-all">
                Sign in
              </Link>
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
}
