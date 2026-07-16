"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import BottomNav from "@/components/shared/BottomNav";

interface OrderItem { name: string; qty: number; }
interface RealOrder {
  id: string;
  createdAt: string;
  total: number;
  status: string;
  items: OrderItem[];
  table?: { number: string } | null;
}

export default function ProfilePage() {
  const [toast, setToast] = useState<string | null>(null);
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [reorderModal, setReorderModal] = useState<RealOrder | null>(null);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [orders, setOrders] = useState<RealOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  // Load real orders from the restaurant linked to this session
  useEffect(() => {
    const restaurantId = localStorage.getItem("naklo_restaurant_id");
    if (!restaurantId) { setOrdersLoading(false); return; }

    fetch("/api/orders")
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => setOrders(data.orders ?? []))
      .catch(() => {})
      .finally(() => setOrdersLoading(false));
  }, []);

  const displayedOrders = showAllOrders ? orders : orders.slice(0, 3);

  // Derive stats from real orders
  const completedOrders = orders.filter(o => o.status === "completed");
  const topDish = (() => {
    const counts: Record<string, number> = {};
    orders.forEach(o => o.items?.forEach(i => { counts[i.name] = (counts[i.name] || 0) + i.qty; }));
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
  })();

  // Points: 1 point per 10 DZD spent on completed orders
  const points = Math.floor(completedOrders.reduce((s, o) => s + o.total, 0) / 10);

  const handleReorder = () => {
    if (!reorderModal) return;
    showToast(`✅ Reordering: ${reorderModal.items.map(i => i.name).join(", ")}`);
    setReorderModal(null);
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  };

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
              <h2 className="font-display-md text-2xl font-bold" style={{ color: "#ffc84a" }}>
                {points >= 5000 ? "Platinum" : points >= 2000 ? "Gold" : points >= 500 ? "Silver" : "Bronze"} Member
              </h2>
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
              <span>{points >= 2000 ? "Gold" : points >= 500 ? "Silver" : "Bronze"}</span>
              <span>
                {points < 500 ? `Silver at 500 pts` : points < 2000 ? `Gold at 2,000 pts` : points < 5000 ? `Platinum at 5,000 pts` : "Max Tier 🏆"}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full" style={{ backgroundColor: "rgba(255,255,255,0.15)" }}>
              <div className="h-full rounded-full" style={{
                width: `${Math.min(100, (points / (points < 500 ? 500 : points < 2000 ? 2000 : 5000)) * 100)}%`,
                backgroundColor: "#ffc84a", transition: "width 0.5s"
              }} />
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
            <p className="font-bold text-lg leading-tight">{completedOrders.length}</p>
            <p className="text-xs" style={{ color: "var(--color-on-surface-variant)" }}>Orders</p>
          </div>
        </div>
        <div className="bg-surface-container-lowest rounded-2xl p-md border border-outline-variant flex items-center gap-md">
          <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: "rgba(158,61,0,0.1)", color: "var(--color-primary)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>favorite</span>
          </div>
          <div>
            <p className="font-bold text-lg leading-tight truncate max-w-[80px]">{topDish}</p>
            <p className="text-xs" style={{ color: "var(--color-on-surface-variant)" }}>Top Dish</p>
          </div>
        </div>
      </section>

      {/* Recent Orders */}
      <section>
        <div className="flex justify-between items-center mb-md">
          <h2 className="font-headline-md text-lg">Recent Orders</h2>
          {orders.length > 3 && (
            <button onClick={() => setShowAllOrders(!showAllOrders)}
              className="text-sm font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
              {showAllOrders ? "Show Less" : "View All"}
            </button>
          )}
        </div>
        {ordersLoading ? (
          <div className="flex justify-center py-xl">
            <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "32px" }}>progress_activity</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-xl text-on-surface-variant">
            <span className="material-symbols-outlined mb-md" style={{ fontSize: "48px" }}>receipt_long</span>
            <p className="font-bold">No orders yet</p>
            <p className="text-sm mt-xs">Your order history will appear here</p>
          </div>
        ) : (
          <div className="space-y-md">
            {displayedOrders.map((order) => (
              <div key={order.id} className="bg-surface-container-lowest rounded-2xl p-md border border-outline-variant shadow-sm flex flex-col gap-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold">{formatDate(order.createdAt)}</p>
                    <p className="text-xs mt-1" style={{ color: "var(--color-on-surface-variant)" }}>
                      Order #{order.id.slice(-4).toUpperCase()}
                      {order.table ? ` · Table ${order.table.number}` : " · Takeaway"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-price-display font-bold" style={{ color: "var(--color-primary)" }}>
                      {order.total.toLocaleString()} DZD
                    </p>
                    <span className={`text-xs font-bold px-sm py-[2px] rounded-full ${
                      order.status === "completed" ? "bg-green-100 text-green-800" :
                      order.status === "cancelled" ? "bg-red-100 text-red-800" :
                      "bg-amber-100 text-amber-800"
                    }`}>{order.status}</span>
                  </div>
                </div>
                <p className="text-sm line-clamp-1" style={{ color: "var(--color-on-surface-variant)" }}>
                  {order.items?.map(i => `${i.qty}× ${i.name}`).join(", ")}
                </p>
                <div className="flex justify-between items-center mt-sm pt-sm" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                  <Link href={`/receipt/${order.id}`} className="flex items-center gap-xs text-sm font-bold hover:opacity-80 transition-all"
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
        )}
      </section>

      {/* ── Redeem Modal ── */}
      {showRedeemModal && (
        <div className="fixed inset-0 w-full h-full z-[60] flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-background w-full max-w-[600px] rounded-t-3xl p-xl shadow-2xl">
            <h2 className="font-display-md text-2xl font-bold mb-xs">Redeem Points</h2>
            <p className="text-on-surface-variant mb-xl">You have <strong>{points.toLocaleString()} pts</strong>. Choose a reward to redeem.</p>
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
                  <button disabled={points < r.pts} onClick={() => showToast(`🎉 Redeemed: ${r.label}`) }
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
              {reorderModal.items.map((item) => (
                <div key={item.name} className="flex items-center gap-sm text-sm font-bold">
                  <span className="material-symbols-outlined text-primary" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>restaurant_menu</span>
                  {item.qty}× {item.name}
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
