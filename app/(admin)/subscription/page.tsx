"use client";

import { useState } from "react";

const plans = [
  { id: "free",    name: "Free",       price: "0",      period: "/ mo", features: ["2 tables", "Basic NFC menu", "Community support"] },
  { id: "pro",     name: "Pro",        price: "4,900",  period: "DZD / mo", features: ["Unlimited tables", "Full KDS", "Analytics", "Priority support"], highlighted: true },
  { id: "enterprise", name: "Enterprise", price: "Custom", period: "",   features: ["Multi-branch", "SLA 99.9%", "Custom integrations", "Dedicated AM"] },
];

export default function SubscriptionPage() {
  const [toast, setToast] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState("pro");
  const [paymentForm, setPaymentForm] = useState({ number: "", expiry: "", cvv: "", name: "" });

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  const handleUpgradePlan = () => {
    showToast(`✅ Plan changed to ${plans.find((p) => p.id === selectedPlan)?.name}!`);
    setShowUpgradeModal(false);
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

  return (
    <div className="h-full flex flex-col max-w-[900px] overflow-y-auto custom-scrollbar pr-sm">
      <div className="mb-xl">
        <h1 className="text-display-sm font-bold text-on-background">Subscription</h1>
        <p className="text-body-md mt-xs text-on-surface-variant">Manage your Naklo billing, plans, and invoices.</p>
      </div>

      {/* Active Plan Card */}
      <div className="rounded-3xl p-xl text-white shadow-xl relative overflow-hidden mb-xl"
        style={{ background: "linear-gradient(135deg, #091d2e 0%, #1a2f42 100%)" }}>
        <div className="absolute right-[-40px] top-[-40px] w-48 h-48 rounded-full border-4 opacity-10" style={{ borderColor: "#fea520" }} />
        <div className="relative z-10 flex justify-between items-start mb-lg">
          <div>
            <span className="px-sm py-xs rounded-full text-xs font-bold bg-white/20 backdrop-blur-md mb-md inline-block">Active Plan</span>
            <h2 className="text-display-md font-bold text-primary">Naklo Pro</h2>
            <p className="opacity-70 mt-xs">Unlimited tables, advanced analytics, custom branding.</p>
          </div>
          <div className="text-right">
            <span className="text-3xl font-price-display font-bold">4,900 DZD</span>
            <p className="opacity-70 text-sm">/ month</p>
          </div>
        </div>
        <div className="relative z-10 pt-lg border-t border-white/20 flex justify-between items-center flex-wrap gap-md">
          <div>
            <p className="text-sm opacity-80">Next billing date</p>
            <p className="font-bold">July 15, 2026</p>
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
      <div className="grid grid-cols-3 gap-md mb-xl">
        {[
          { label: "Tables Used", value: "14", limit: "Unlimited", icon: "table_restaurant", color: "var(--color-primary)" },
          { label: "Menu Items", value: "32", limit: "Unlimited", icon: "restaurant_menu", color: "#0891b2" },
          { label: "Staff Accounts", value: "4", limit: "25 max", icon: "group", color: "#16a34a" },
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
              { date: "Jun 15, 2026", amount: "4,900 DZD", status: "Paid" },
              { date: "May 15, 2026", amount: "4,900 DZD", status: "Paid" },
              { date: "Apr 15, 2026", amount: "4,900 DZD", status: "Paid" },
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

      {/* ── Manage Plan Modal ── */}
      {showUpgradeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.7)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-2xl rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-xl">
              <h2 className="text-headline-md text-2xl font-bold">Choose a Plan</h2>
              <button onClick={() => setShowUpgradeModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-md mb-xl">
              {plans.map((p) => (
                <button key={p.id} onClick={() => setSelectedPlan(p.id)}
                  className="flex flex-col p-lg rounded-2xl text-left border-2 transition-all"
                  style={selectedPlan === p.id ? {
                    borderColor: "var(--color-primary)", backgroundColor: "rgba(158,61,0,0.06)",
                  } : { borderColor: "var(--color-outline-variant)", backgroundColor: "var(--color-surface-container)" }}>
                  <span className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: selectedPlan === p.id ? "var(--color-primary)" : "var(--color-on-surface-variant)" }}>{p.name}</span>
                  <div className="mb-md">
                    <span className="text-2xl font-bold">{p.price}</span>
                    <span className="text-xs text-on-surface-variant ml-1">{p.period}</span>
                  </div>
                  <ul className="space-y-xs">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-center gap-xs text-xs">
                        <span className="material-symbols-outlined text-green-500" style={{ fontSize: "14px", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                        {f}
                      </li>
                    ))}
                  </ul>
                </button>
              ))}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.7)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-md rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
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
