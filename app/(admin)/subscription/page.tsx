"use client";

import { useState, useEffect } from "react";

interface PlatformPlan {
  id: string;
  name: string;
  priceDzd: number;
  priceSemiAnnual: number;
  priceYearly: number;
  description: string;
  badge?: string | null;
  features: string[];
  highlighted: boolean;
}

export default function SubscriptionPage() {
  const [toast, setToast] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState("PRO");
  const [paymentForm, setPaymentForm] = useState({ number: "", expiry: "", cvv: "", name: "" });

  const [isLoading, setIsLoading] = useState(true);
  const [restaurantPlan, setRestaurantPlan] = useState("FREE");
  const [planExpiresAt, setPlanExpiresAt] = useState<string | null>(null);
  const [activeBillingCycle, setActiveBillingCycle] = useState<"monthly" | "semi" | "yearly">("monthly");
  const [plansList, setPlansList] = useState<PlatformPlan[]>([]);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "semi" | "yearly">("monthly");

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  const loadData = async () => {
    setIsLoading(true);
    try {
      // Load restaurant settings to get current active plan
      const settingsRes = await fetch("/api/admin/settings");
      if (settingsRes.ok) {
        const settingsData = await settingsRes.json();
        if (settingsData.restaurant) {
          setRestaurantPlan(settingsData.restaurant.plan || "FREE");
          setSelectedPlan(settingsData.restaurant.plan || "FREE");
          if (settingsData.restaurant.planExpiresAt) {
            setPlanExpiresAt(settingsData.restaurant.planExpiresAt);
          }
        }
      }

      // Load platform plans
      const plansRes = await fetch("/api/plans");
      if (plansRes.ok) {
        const plansData = await plansRes.json();
        if (plansData.plans) {
          setPlansList(plansData.plans.map((p: any) => {
            let parsedFeatures: string[] = [];
            if (typeof p.features === "string") {
              try {
                const arr = JSON.parse(p.features);
                parsedFeatures = arr.map((f: any) => typeof f === "string" ? f : f.text);
              } catch {
                parsedFeatures = [];
              }
            }
            return {
              id: p.id,
              name: p.name,
              priceDzd: p.priceDzd,
              priceSemiAnnual: p.priceSemiAnnual !== undefined && p.priceSemiAnnual !== null ? p.priceSemiAnnual : Math.round(p.priceDzd * 6 * 0.9),
              priceYearly: p.priceYearly !== undefined && p.priceYearly !== null ? p.priceYearly : Math.round(p.priceDzd * 12 * 0.8),
              description: p.description || "",
              badge: p.badge || null,
              features: parsedFeatures,
              highlighted: p.popular || p.id === "PRO",
            };
          }));
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpgradePlan = async () => {
    try {
      const res = await fetch("/api/admin/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: selectedPlan, billingCycle }),
      });
      const data = await res.json();
      if (res.ok) {
        setRestaurantPlan(selectedPlan);
        setActiveBillingCycle(billingCycle);
        if (data.planExpiresAt) setPlanExpiresAt(data.planExpiresAt);
        const cycleLabel = billingCycle === "monthly" ? "Monthly" : billingCycle === "semi" ? "6-Month" : "Yearly";
        showToast(`✅ Plan upgraded to ${plansList.find((p) => p.id === selectedPlan)?.name} (${cycleLabel})!`);
        setShowUpgradeModal(false);
      } else {
        showToast(`❌ Error: ${data.error || "Failed to update plan"}`);
      }
    } catch {
      showToast("❌ Network error updating subscription.");
    }
  };

  const handleSavePayment = () => {
    if (!paymentForm.number || !paymentForm.expiry || !paymentForm.cvv || !paymentForm.name) return;
    showToast("✅ Payment method updated!");
    setShowPaymentModal(false);
  };

  const handleDownloadInvoice = (date: string) => {
    showToast(`📄 Downloading invoice for ${date}…`);
  };

  const handleCancelPlan = () => {
    showToast("Cancellation request sent. You'll keep access until end of billing period.");
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  // Find active plan details
  const activePlanObj = plansList.find((p) => p.id === restaurantPlan);
  const activePlanName = activePlanObj ? activePlanObj.name : `${restaurantPlan} Tier`;
  const activePlanDesc = activePlanObj ? activePlanObj.description : "Custom tier features enabled.";

  // Price based on active billing cycle
  const activePlanPrice = activePlanObj
    ? activeBillingCycle === "semi"
      ? activePlanObj.priceSemiAnnual
      : activeBillingCycle === "yearly"
      ? activePlanObj.priceYearly
      : activePlanObj.priceDzd
    : 0;
  const activePeriodLabel = activeBillingCycle === "semi" ? "6 months" : activeBillingCycle === "yearly" ? "year" : "month";

  const nextBillingDate = planExpiresAt
    ? new Date(planExpiresAt).toLocaleDateString("en-DZ", { year: "numeric", month: "long", day: "numeric" })
    : "N/A";

  return (
    <div className="h-full flex flex-col max-w-[900px] overflow-y-auto custom-scrollbar pr-sm">
      <div className="mb-xl">
        <h1 className="text-display-sm font-bold text-on-background">Subscription</h1>
        <p className="text-body-md mt-xs text-on-surface-variant">Manage your Naklo billing, plans, and invoices.</p>
      </div>

      {/* Active Plan Card */}
      <div className="rounded-3xl p-xl text-white shadow-xl relative overflow-hidden mb-xl animate-fade-in"
        style={{ background: "linear-gradient(135deg, #091d2e 0%, #1a2f42 100%)" }}>
        <div className="absolute right-[-40px] top-[-40px] w-48 h-48 rounded-full border-4 opacity-10" style={{ borderColor: "var(--color-primary)" }} />
        <div className="relative z-10 flex justify-between items-start mb-lg">
          <div>
            <span className="px-sm py-xs rounded-full text-xs font-bold bg-white/20 backdrop-blur-md mb-md inline-block">Active Plan</span>
            <h2 className="text-display-md font-bold text-primary">{activePlanName}</h2>
            <p className="opacity-70 mt-xs">{activePlanDesc}</p>
          </div>
          <div className="text-right">
            <span className="text-3xl font-price-display font-bold">{activePlanPrice.toLocaleString()} DZD</span>
            <p className="opacity-70 text-sm">/ {activePeriodLabel}</p>
          </div>
        </div>
        <div className="relative z-10 pt-lg border-t border-white/20 flex justify-between items-center flex-wrap gap-md">
          <div>
            <p className="text-sm opacity-80">Next billing date</p>
            <p className="font-bold">{nextBillingDate}</p>
          </div>
          <div className="flex gap-sm">
            <button
              onClick={() => setShowUpgradeModal(true)}
              className="px-lg py-sm rounded-xl font-bold bg-white text-black transition-all hover:opacity-90 active:scale-95 shadow-md">
              Manage Plan
            </button>
            <button
              onClick={handleCancelPlan}
              className="px-lg py-sm rounded-xl font-bold transition-all hover:bg-white/10 border border-white/30 text-white">
              Cancel
            </button>
          </div>
        </div>
      </div>

      {/* Usage stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-md mb-xl">
        {[
          { label: "Tables Used", value: "14", limit: restaurantPlan === "FREE" ? "2 tables max" : "Unlimited", icon: "table_restaurant", color: "var(--color-primary)" },
          { label: "Menu Items", value: "32", limit: "Unlimited", icon: "restaurant_menu", color: "#0891b2" },
          { label: "Staff Accounts", value: "4", limit: restaurantPlan === "FREE" ? "1 account max" : "25 max", icon: "group", color: "#16a34a" },
        ].map((s) => (
          <div key={s.label} className="p-lg rounded-3xl flex flex-col gap-sm"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)" }}>
            <div className="flex items-center gap-sm">
              <span className="material-symbols-outlined" style={{ fontSize: "20px", color: s.color, fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{s.label}</span>
            </div>
            <p className="font-bold text-2xl">{s.value}</p>
            <p className="text-xs text-on-surface-variant">{s.limit}</p>
          </div>
        ))}
      </div>

      {/* Payment Method & Invoices */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
        <div className="p-lg rounded-3xl bg-surface-container-lowest border border-outline-variant shadow-sm">
          <h3 className="font-bold text-lg mb-md">Payment Method</h3>
          <div className="flex items-center gap-md p-md rounded-xl border border-outline-variant mb-md">
            <div className="w-12 h-8 rounded bg-slate-800 flex items-center justify-center text-white font-bold italic text-xs">VISA</div>
            <div className="flex-1">
              <p className="font-bold">Visa ending in 4242</p>
              <p className="text-sm text-on-surface-variant">Expires 12/28</p>
            </div>
            <span className="w-2 h-2 rounded-full bg-green-500" title="Active" />
          </div>
          <button
            onClick={() => setShowPaymentModal(true)}
            className="text-primary font-bold text-sm hover:underline">
            Update Payment Method
          </button>
        </div>

        <div className="p-lg rounded-3xl bg-surface-container-lowest border border-outline-variant shadow-sm">
          <h3 className="font-bold text-lg mb-md">Recent Invoices</h3>
          <div className="space-y-sm">
            {[
              { date: "Jun 15, 2026", amount: `${activePlanPrice.toLocaleString()} DZD`, status: "Paid" },
              { date: "May 15, 2026", amount: `${activePlanPrice.toLocaleString()} DZD`, status: "Paid" },
              { date: "Apr 15, 2026", amount: `${activePlanPrice.toLocaleString()} DZD`, status: "Paid" },
            ].map((inv) => (
              <div key={inv.date} className="flex justify-between items-center p-sm rounded-xl hover:bg-surface-container transition-colors">
                <div>
                  <p className="font-bold text-sm">{inv.date}</p>
                  <p className="text-xs text-on-surface-variant">{inv.amount}</p>
                </div>
                <div className="flex items-center gap-sm">
                  <span className="px-sm py-[2px] rounded-full text-[10px] font-bold bg-green-100 text-green-800 border border-green-200">{inv.status}</span>
                  <button
                    onClick={() => handleDownloadInvoice(inv.date)}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-surface-container hover:bg-surface-container-high transition-colors text-primary">
                    <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>download</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Choose Plan Modal ── */}
      {showUpgradeModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.7)", backdropFilter: "blur(4px)" }}>
          <div className="w-[768px] max-w-[90vw] rounded-3xl p-xl shadow-2xl animate-fade-up max-h-[90vh] overflow-y-auto" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-md mb-xl">
              <div>
                <h2 className="text-headline-md text-2xl font-bold">Choose a Plan</h2>
                <p className="text-sm text-on-surface-variant">Select the tier and billing period that suits your restaurant.</p>
              </div>

              {/* Billing Switcher */}
              <div className="flex gap-xs bg-surface-container-low p-xs rounded-2xl border border-outline-variant shadow-sm self-start sm:self-center">
                {[
                  { key: "monthly", label: "Monthly" },
                  { key: "semi", label: "6 Mo", discount: "10% off" },
                  { key: "yearly", label: "Yearly", discount: "20% off" }
                ].map((b) => (
                  <button key={b.key} onClick={() => setBillingCycle(b.key as any)}
                    className={`px-md py-sm rounded-xl text-xs font-bold transition-all flex items-center gap-xs relative ${
                      billingCycle === b.key
                        ? "bg-primary text-white shadow-md scale-[1.02]"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}>
                    <span>{b.label}</span>
                    {b.discount && (
                      <span className={`text-[8px] px-sm py-[1px] rounded-full font-bold uppercase ${
                        billingCycle === b.key ? "bg-white/20 text-white" : "bg-primary/10 text-primary"
                      }`}>
                        {b.discount}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <button onClick={() => setShowUpgradeModal(false)} className="absolute top-md right-md w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-md mb-xl">
              {plansList.map((p) => {
                const planPrice = billingCycle === "monthly" 
                  ? p.priceDzd 
                  : billingCycle === "semi" 
                  ? p.priceSemiAnnual 
                  : p.priceYearly;

                const periodText = billingCycle === "monthly" 
                  ? "/ mo" 
                  : billingCycle === "semi" 
                  ? "/ 6 mo" 
                  : "/ yr";

                const monthlyRate = billingCycle === "monthly" 
                  ? p.priceDzd 
                  : billingCycle === "semi" 
                  ? Math.round(planPrice / 6) 
                  : Math.round(planPrice / 12);

                const isSelected = selectedPlan === p.id;

                return (
                  <button key={p.id} onClick={() => setSelectedPlan(p.id)}
                    className="flex flex-col p-lg rounded-2xl text-left border-2 transition-all justify-between hover:scale-[1.01]"
                    style={isSelected ? {
                      borderColor: "var(--color-primary)", backgroundColor: "rgba(158,61,0,0.06)",
                    } : { borderColor: "var(--color-outline-variant)", backgroundColor: "var(--color-surface-container)" }}>
                    <div className="w-full">
                      <div className="flex justify-between items-center mb-sm">
                        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: isSelected ? "var(--color-primary)" : "var(--color-on-surface-variant)" }}>{p.name}</span>
                        {p.badge && (
                          <span className="text-[9px] font-bold px-sm py-[2px] rounded bg-amber-500/10 text-amber-600 border border-amber-500/20">{p.badge}</span>
                        )}
                      </div>
                      <div className="mb-md">
                        <span className="text-2xl font-bold">{planPrice.toLocaleString()} DZD</span>
                        <span className="text-xs text-on-surface-variant ml-1">{periodText}</span>
                        {billingCycle !== "monthly" && planPrice > 0 && (
                          <p className="text-[10px] text-on-surface-variant font-medium mt-1">
                            (~{monthlyRate.toLocaleString()} DZD/mo)
                          </p>
                        )}
                      </div>
                      <ul className="space-y-xs">
                        {p.features.slice(0, 5).map((f) => (
                          <li key={f} className="flex items-center gap-xs text-xs">
                            <span className="material-symbols-outlined text-green-500" style={{ fontSize: "14px", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                            <span className="truncate">{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {isSelected && (
                      <div className="w-full mt-lg pt-sm border-t border-primary/20 text-center text-xs font-bold text-primary">
                        Selected Plan
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <button onClick={handleUpgradePlan}
              className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              Confirm Plan Change
            </button>
          </div>
        </div>
      )}

      {/* ── Update Payment Modal ── */}
      {showPaymentModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.7)", backdropFilter: "blur(4px)" }}>
          <div className="w-[448px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative border" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">Update Payment Method</h2>
              <button onClick={() => setShowPaymentModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="space-y-md">
              {[
                { label: "Cardholder Name", key: "name" as const, type: "text", placeholder: "Ahmed Bouazza" },
                { label: "Card Number", key: "number" as const, type: "text", placeholder: "1234 5678 9012 3456" },
              ].map((f) => (
                <div key={f.key}>
                  <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>{f.label}</label>
                  <input type={f.type} placeholder={f.placeholder} value={paymentForm[f.key]}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full rounded-xl text-sm focus:outline-none"
                    style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-md">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Expiry</label>
                  <input type="text" placeholder="MM/YY" value={paymentForm.expiry}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, expiry: e.target.value }))}
                    className="w-full rounded-xl text-sm focus:outline-none"
                    style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>CVV</label>
                  <input type="text" placeholder="123" maxLength={4} value={paymentForm.cvv}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, cvv: e.target.value }))}
                    className="w-full rounded-xl text-sm focus:outline-none"
                    style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
                </div>
              </div>
              <button onClick={handleSavePayment}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Save Payment Method
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
