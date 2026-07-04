"use client";

import Link from "next/link";
import { useState } from "react";
import BottomNav from "@/components/shared/BottomNav";

const pastOrders = [
  { id: "#8842", date: "Today",        items: "Couscous Royal, Mint Tea Pot", total: "1,800 DZD", itemList: ["Couscous Royal", "Mint Tea Pot"] },
  { id: "#8210", date: "Oct 12, 2025", items: "Tajine Zitoune, Bourak Plate",  total: "2,100 DZD", itemList: ["Tajine Zitoune", "Bourak Plate"] },
  { id: "#7745", date: "Sep 28, 2025", items: "Merguez Platter, Coca Cola",    total: "950 DZD",   itemList: ["Merguez Platter", "Coca Cola"] },
];

export default function ProfilePage() {
  const [toast, setToast] = useState<string | null>(null);
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [reorderModal, setReorderModal] = useState<typeof pastOrders[0] | null>(null);
  const [points, setPoints] = useState(2450);
  const [showRedeemModal, setShowRedeemModal] = useState(false);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const handleRedeem = () => {
    if (points < 500) { showToast("You need at least 500 points to redeem."); return; }
    setPoints((p) => p - 500);
    showToast("🎉 500 points redeemed for a 10% discount on your next order!");
    setShowRedeemModal(false);
  };

  const handleReorder = () => {
    if (!reorderModal) return;
    showToast(`✅ Reordering: ${reorderModal.items}`);
    setReorderModal(null);
  };

  const displayedOrders = showAllOrders ? pastOrders : pastOrders.slice(0, 2);

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen pt-16 pb-32 px-lg max-w-[600px] mx-auto">
      {/* Header */}
      <header className="flex justify-between items-center py-md mb-lg">
        <h1 className="font-headline-lg font-bold text-2xl">Profile</h1>
        <button onClick={() => showToast("Settings coming soon")}
          className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high">
          <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>settings</span>
        </button>
      </header>

      {/* Naklo Rewards Card */}
      <section className="mb-2xl">
        <div className="rounded-3xl p-xl text-white shadow-xl relative overflow-hidden"
          style={{ background: "linear-gradient(135deg, #091d2e 0%, #1a2f42 100%)" }}>
          <div className="absolute right-[-40px] top-[-40px] w-48 h-48 rounded-full border-4 opacity-10" style={{ borderColor: "#fea520" }} />
          <div className="absolute right-[20px] top-[-10px] w-24 h-24 rounded-full border-2 opacity-10" style={{ borderColor: "#ffc84a" }} />
          <div className="flex justify-between items-start mb-xl relative z-10">
            <div>
              <p className="font-label-md uppercase tracking-widest opacity-70 text-[10px]">Loyalty Tier</p>
              <h2 className="font-display-md text-2xl font-bold" style={{ color: "#ffc84a" }}>Gold Member</h2>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: "rgba(255,255,255,0.1)", backdropFilter: "blur(10px)" }}>
              <span className="material-symbols-outlined text-white" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
            </div>
          </div>
          <div className="flex items-end justify-between relative z-10">
            <div>
              <p className="font-price-display font-bold text-3xl mb-1">{points.toLocaleString()}</p>
              <p className="font-label-md opacity-70">Naklo Points</p>
            </div>
            <button
              onClick={() => setShowRedeemModal(true)}
              className="px-md py-xs rounded-full font-bold text-xs bg-white text-black hover:opacity-90 active:scale-95 transition-all">
              Redeem
            </button>
          </div>
          {/* Progress bar to next tier */}
          <div className="mt-lg relative z-10">
            <div className="flex justify-between text-[10px] opacity-60 mb-1">
              <span>Gold</span>
              <span>Platinum at 5,000 pts</span>
            </div>
            <div className="w-full h-1.5 rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.15)" }}>
              <div className="h-full rounded-full" style={{ width: `${(points / 5000) * 100}%`, backgroundColor: "#ffc84a", transition: "width 0.5s" }} />
            </div>
          </div>
        </div>
      </section>

      {/* Quick Stats */}
      <section className="grid grid-cols-2 gap-md mb-2xl">
        <div className="bg-surface-container-lowest rounded-2xl p-md border border-outline-variant flex items-center gap-md">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(22,163,74,0.1)", color: "#16a34a" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>restaurant</span>
          </div>
          <div>
            <p className="font-bold text-lg leading-tight">12</p>
            <p className="text-xs" style={{ color: "var(--color-on-surface-variant)" }}>Visits</p>
          </div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-md border border-outline-variant flex items-center gap-md">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(158,61,0,0.1)", color: "var(--color-primary)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>favorite</span>
          </div>
          <div>
            <p className="font-bold text-lg leading-tight">Couscous</p>
            <p className="text-xs" style={{ color: "var(--color-on-surface-variant)" }}>Top Dish</p>
          </div>
        </div>
      </section>

      {/* Recent Orders */}
      <section>
        <div className="flex justify-between items-center mb-md">
          <h2 className="font-headline-md text-lg">Recent Orders</h2>
          <button onClick={() => setShowAllOrders(!showAllOrders)}
            className="text-sm font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
            {showAllOrders ? "Show Less" : "View All"}
          </button>
        </div>
        <div className="space-y-md">
          {displayedOrders.map((order) => (
            <div key={order.id} className="bg-surface-container-lowest rounded-2xl p-md border border-outline-variant shadow-sm flex flex-col gap-sm">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-bold">{order.date}</p>
                  <p className="text-xs mt-1" style={{ color: "var(--color-on-surface-variant)" }}>Order {order.id}</p>
                </div>
                <p className="font-price-display font-bold" style={{ color: "var(--color-primary)" }}>{order.total}</p>
              </div>
              <p className="text-sm line-clamp-1" style={{ color: "var(--color-on-surface-variant)" }}>{order.items}</p>
              <div className="flex justify-between items-center mt-sm pt-sm" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <Link href={`/receipt/${order.id.replace("#", "")}`} className="flex items-center gap-xs text-sm font-bold hover:opacity-80 transition-all"
                  style={{ color: "var(--color-on-surface-variant)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>receipt_long</span>
                  Receipt
                </Link>
                <button
                  onClick={() => setReorderModal(order)}
                  className="flex items-center gap-xs font-bold text-sm hover:opacity-80 transition-all"
                  style={{ color: "var(--color-primary)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>replay</span>
                  Reorder
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Redeem Modal ── */}
      {showRedeemModal && (
        <div className="fixed inset-0 w-full h-full z-[60] flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-background w-full max-w-[600px] rounded-t-3xl p-xl shadow-2xl">
            <h2 className="font-display-md text-2xl font-bold mb-xs">Redeem Points</h2>
            <p className="text-on-surface-variant mb-xl">You have <strong>{points.toLocaleString()} pts</strong>. Redeem 500 points for a 10% discount.</p>
            <div className="space-y-sm mb-xl">
              {[
                { pts: 500, label: "10% off your next order" },
                { pts: 1000, label: "Free delivery or dessert" },
                { pts: 2000, label: "Free starter for the table" },
              ].map((r) => (
                <div key={r.pts} className="flex justify-between items-center p-md rounded-2xl border border-outline-variant"
                  style={{ backgroundColor: points >= r.pts ? "var(--color-surface-container-lowest)" : "var(--color-surface-container)", opacity: points >= r.pts ? 1 : 0.4 }}>
                  <div>
                    <p className="font-bold">{r.label}</p>
                    <p className="text-xs text-on-surface-variant">{r.pts} points</p>
                  </div>
                  <button disabled={points < r.pts} onClick={() => { setPoints((p) => p - r.pts); showToast(`🎉 Redeemed: ${r.label}`); setShowRedeemModal(false); }}
                    className="px-md py-xs rounded-full text-xs font-bold text-white transition-all hover:opacity-90 disabled:opacity-40"
                    style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                    Redeem
                  </button>
                </div>
              ))}
            </div>
            <button onClick={() => setShowRedeemModal(false)}
              className="w-full py-md rounded-2xl font-bold border border-outline-variant hover:bg-surface-container transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ── Reorder Modal ── */}
      {reorderModal && (
        <div className="fixed inset-0 w-full h-full z-[60] flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-background w-full max-w-[600px] rounded-t-3xl p-xl shadow-2xl">
            <h2 className="font-display-md text-2xl font-bold mb-xs">Reorder</h2>
            <p className="text-on-surface-variant mb-lg">Add the following items to your cart?</p>
            <div className="space-y-xs mb-xl">
              {reorderModal.itemList.map((item) => (
                <div key={item} className="flex items-center gap-sm text-sm font-bold">
                  <span className="material-symbols-outlined text-primary" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>restaurant_menu</span>
                  {item}
                </div>
              ))}
            </div>
            <div className="flex gap-sm">
              <button onClick={() => setReorderModal(null)} className="flex-1 py-md rounded-2xl font-bold border border-outline-variant hover:bg-surface-container transition-colors">Cancel</button>
              <button onClick={handleReorder}
                className="flex-[2] py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            {toast}
          </div>
        </div>
      )}

      <BottomNav cartCount={0} />
    </div>
  );
}
