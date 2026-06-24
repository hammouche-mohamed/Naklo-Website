"use client";

import { useState, useEffect } from "react";

/* ─── Types ─────────────────────────────────────────────── */
type OrderStatus = "new" | "preparing" | "ready" | "delayed" | "completed";
type FilterTab = "all" | OrderStatus;

interface OrderItem {
  qty: number;
  name: string;
  note?: string;
}

interface Order {
  id: string;
  table: string;
  status: OrderStatus;
  items: OrderItem[];
  time: string;
  elapsed: string;
  statusLabel: string;
}

/* ─── Mock Data ──────────────────────────────────────────── */
const initialOrders: Order[] = [
  {
    id: "#8842",
    table: "14",
    status: "new",
    statusLabel: "New",
    items: [
      { qty: 2, name: "Traditional Couscous", note: "Extra spicy harissa, lamb shank" },
      { qty: 1, name: "Mechoui Platter" },
      { qty: 3, name: "Mint Tea Pot" },
    ],
    time: "18:45",
    elapsed: "2 min",
  },
  {
    id: "#8839",
    table: "05",
    status: "preparing",
    statusLabel: "Preparing",
    items: [
      { qty: 1, name: "Chorba Frik" },
      { qty: 1, name: "Borek Sampler" },
    ],
    time: "18:35",
    elapsed: "12 min",
  },
  {
    id: "#8835",
    table: "21",
    status: "ready",
    statusLabel: "Ready",
    items: [{ qty: 4, name: "Classic Burger", note: "Well done, no onions" }],
    time: "18:20",
    elapsed: "27 min",
  },
  {
    id: "#8831",
    table: "08",
    status: "delayed",
    statusLabel: "Delayed",
    items: [
      { qty: 2, name: "Grilled Octopus" },
      { qty: 2, name: "Saffron Rice" },
    ],
    time: "18:05",
    elapsed: "42 min",
  },
  {
    id: "#8829",
    table: "12",
    status: "preparing",
    statusLabel: "Preparing",
    items: [{ qty: 1, name: "Waiting for grill space..." }],
    time: "18:00",
    elapsed: "47 min",
  },
];

/* ─── Status config ──────────────────────────────────────── */
const statusConfig: Record<OrderStatus, {
  cardClass: string;
  badgeBg: string;
  badgeColor: string;
  elapsedColor: string;
  elapsedIcon: string;
  accentColor: string;
  nextAction: { label: string; action: "prepare" | "ready" | "bump" | "recall" } | null;
}> = {
  new: {
    cardClass: "order-new",
    badgeBg: "#fea520",
    badgeColor: "#694000",
    elapsedColor: "#fea520",
    elapsedIcon: "timer",
    accentColor: "#fea520",
    nextAction: { label: "PREPARE", action: "prepare" },
  },
  preparing: {
    cardClass: "order-preparing",
    badgeBg: "#9e3d00",
    badgeColor: "#ffffff",
    elapsedColor: "#ffb595",
    elapsedIcon: "timer",
    accentColor: "#ffb595",
    nextAction: { label: "MARK READY", action: "ready" },
  },
  ready: {
    cardClass: "order-ready",
    badgeBg: "#16a34a",
    badgeColor: "#ffffff",
    elapsedColor: "#4ade80",
    elapsedIcon: "check_circle",
    accentColor: "#4ade80",
    nextAction: { label: "SERVED ✓", action: "bump" },
  },
  delayed: {
    cardClass: "order-delayed",
    badgeBg: "#ba1a1a",
    badgeColor: "#ffffff",
    elapsedColor: "#f87171",
    elapsedIcon: "priority_high",
    accentColor: "#f87171",
    nextAction: { label: "PREPARE", action: "prepare" },
  },
  completed: {
    cardClass: "order-completed",
    badgeBg: "#334155",
    badgeColor: "#cbd5e1",
    elapsedColor: "#94a3b8",
    elapsedIcon: "done_all",
    accentColor: "#94a3b8",
    nextAction: { label: "UNDO / RECALL", action: "recall" },
  },
};

const filterTabs: { id: FilterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready" },
  { id: "delayed", label: "Delayed" },
  { id: "completed", label: "Completed" },
];

/* ─── Component ──────────────────────────────────────────── */
export default function KitchenDisplayPage() {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [clock, setClock] = useState("");
  const [filter, setFilter] = useState<FilterTab>("all");
  
  // New Order Modal State
  const [showNewOrderModal, setShowNewOrderModal] = useState(false);
  const [orderType, setOrderType] = useState<"dine-in" | "takeaway" | "delivery">("dine-in");
  const [tableNum, setTableNum] = useState("");
  const [cart, setCart] = useState<{name: string, qty: number}[]>([]);

  const MENU_CATEGORIES = [
    { name: "Mains", items: ["Traditional Couscous", "Mechoui Platter", "Classic Burger", "Grilled Octopus"] },
    { name: "Starters", items: ["Chorba Frik", "Borek Sampler", "Saffron Rice"] },
    { name: "Drinks", items: ["Mint Tea Pot", "Coca Cola", "Water"] }
  ];

  const handleAction = (orderId: string, action: "prepare" | "ready" | "bump" | "recall") => {
    setOrders((prev) => {
      return prev.map((o) => {
        if (o.id !== orderId) return o;
        if (action === "prepare") return { ...o, status: "preparing" as OrderStatus, statusLabel: "Preparing" };
        if (action === "ready") return { ...o, status: "ready" as OrderStatus, statusLabel: "Ready" };
        if (action === "bump") return { ...o, status: "completed" as OrderStatus, statusLabel: "Served" };
        if (action === "recall") return { ...o, status: "ready" as OrderStatus, statusLabel: "Ready" };
        return o;
      });
    });
  };

  const handleNewOrder = () => {
    setShowNewOrderModal(true);
  };

  const submitOrder = () => {
    if (cart.length === 0) return;
    const newId = `#88${Math.floor(Math.random() * 900 + 100)}`;
    const tableStr = orderType === "dine-in" ? (tableNum || "Walk-in") : orderType === "takeaway" ? "Takeaway" : "Delivery";
    
    const newOrder: Order = {
      id: newId,
      table: tableStr,
      status: "new",
      statusLabel: "New",
      items: cart,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      elapsed: "0 min",
    };
    setOrders((prev) => [newOrder, ...prev]);
    setShowNewOrderModal(false);
    setCart([]);
    setTableNum("");
    setOrderType("dine-in");
  };

  const toggleCartItem = (name: string) => {
    setCart((prev) => {
      const existing = prev.find(item => item.name === name);
      if (existing) {
        return prev.filter(item => item.name !== name);
      } else {
        return [...prev, { name, qty: 1 }];
      }
    });
  };

  const updateCartQty = (name: string, delta: number) => {
    setCart((prev) => prev.map(item => {
      if (item.name === name) {
        return { ...item, qty: Math.max(1, item.qty + delta) };
      }
      return item;
    }));
  };

  const filteredOrders = filter === "all" ? orders.filter(o => o.status !== "completed") : orders.filter((o) => o.status === filter);

  const countByStatus = (s: OrderStatus) => orders.filter((o) => o.status === s).length;

  return (
    <div
      className="font-body-md overflow-hidden h-screen flex flex-col"
      style={{ backgroundColor: "#091d2e", color: "#edf4ff" }}
    >
      {/* ── Header ── */}
      <header
        className="fixed top-0 left-0 w-full z-50 flex justify-between items-center px-lg shadow-lg"
        style={{ backgroundColor: "#203243", height: "72px", borderBottom: "1px solid rgba(140,113,102,0.15)" }}
      >
        <div className="flex items-center gap-lg">
          {/* Brand */}
          <div className="flex flex-col">
            <div className="flex items-center gap-sm">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, #9e3d00, #c64f00)" }}>
                <span className="material-symbols-outlined text-white" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
              </div>
              <h1 className="font-display-lg font-bold" style={{ color: "#ffb595", fontSize: "22px" }}>
                Kitchen Display
              </h1>
            </div>
            <span className="font-label-md" style={{ color: "rgba(255,181,149,0.55)", fontSize: "11px", paddingLeft: "40px" }}>
              Dar Zitoun — Terminal 01
            </span>
          </div>

          {/* Clock */}
          <div
            className="px-md py-xs rounded-xl font-price-display"
            style={{ backgroundColor: "rgba(255,181,149,0.1)", color: "#ffb595", fontSize: "22px", letterSpacing: "0.05em", fontFamily: "var(--font-geist), monospace" }}
          >
            {clock}
          </div>
        </div>

        <div className="flex items-center gap-lg">
          {/* Stats pills */}
          <div className="hidden md:flex items-center gap-sm">
            {(["new", "preparing", "ready", "delayed"] as OrderStatus[]).map((s) => {
              const cfg = statusConfig[s];
              const count = countByStatus(s);
              if (count === 0) return null;
              return (
                <div key={s} className="flex items-center gap-xs px-sm py-xs rounded-lg"
                  style={{ backgroundColor: `${cfg.badgeBg}20` }}>
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cfg.badgeBg }} />
                  <span className="font-label-md font-bold" style={{ color: cfg.badgeBg, fontSize: "12px" }}>
                    {count} {s}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Total active */}
          <div className="flex flex-col items-end">
            <span className="font-label-md uppercase tracking-widest" style={{ color: "rgba(255,181,149,0.5)", fontSize: "10px" }}>
              Active Orders
            </span>
            <span className="font-headline-md font-bold" style={{ color: "#fea520", fontSize: "28px", fontFamily: "var(--font-be-vietnam), sans-serif" }}>
              {orders.filter(o => o.status !== "completed").length}
            </span>
          </div>

          <button
            onClick={handleNewOrder}
            className="font-bold px-lg py-sm rounded-xl flex items-center gap-sm transition-all active:scale-95 shadow-lg"
            style={{ background: "linear-gradient(135deg, #9e3d00, #c64f00)", color: "white", fontSize: "14px" }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>add_circle</span>
            New Order
          </button>
        </div>
      </header>

      {/* ── Filter Bar ── */}
      <div
        className="fixed z-40 flex items-center gap-xs px-lg overflow-x-auto hide-scrollbar"
        style={{
          top: "72px",
          left: 0,
          right: 0,
          height: "52px",
          backgroundColor: "#152636",
          borderBottom: "1px solid rgba(140,113,102,0.1)",
        }}
      >
        {filterTabs.map((tab) => {
          const isActive = filter === tab.id;
          const count = tab.id === "all" ? orders.filter(o => o.status !== "completed").length : countByStatus(tab.id as OrderStatus);
          return (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className="flex items-center gap-xs px-md py-xs rounded-full font-label-md font-bold whitespace-nowrap transition-all flex-shrink-0"
              style={isActive ? {
                backgroundColor: "#9e3d00",
                color: "white",
                fontSize: "13px",
              } : {
                backgroundColor: "rgba(255,181,149,0.08)",
                color: "rgba(237,244,255,0.55)",
                fontSize: "13px",
              }}
            >
              {tab.label}
              {count > 0 && (
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center font-bold"
                  style={{
                    backgroundColor: isActive ? "rgba(255,255,255,0.2)" : "rgba(255,181,149,0.15)",
                    fontSize: "10px",
                    color: isActive ? "white" : "#ffb595",
                  }}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Order Grid ── */}
      <main
        className="flex-1 overflow-y-auto custom-scrollbar"
        style={{ paddingTop: "124px", paddingBottom: "56px", paddingLeft: "24px", paddingRight: "24px" }}
      >
        {filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[300px] gap-md"
            style={{ color: "rgba(237,244,255,0.3)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "64px", fontVariationSettings: "'FILL' 1" }}>
              check_circle
            </span>
            <p className="font-headline-md" style={{ fontSize: "20px" }}>
              {filter === "all" ? "No active orders" : `No ${filter} orders`}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-lg">
            {filteredOrders.map((order, idx) => {
              const cfg = statusConfig[order.status];
              return (
                <div
                  key={order.id}
                  className={`rounded-2xl flex flex-col transition-all hover:scale-[1.01] animate-slide-in ${cfg.cardClass}`}
                  style={{
                    backgroundColor: "#1a2f42",
                    minHeight: "380px",
                    animationDelay: `${idx * 60}ms`,
                  }}
                >
                  {/* Card Header */}
                  <div className="flex justify-between items-start p-lg pb-md">
                    <div>
                      <span className="font-label-md uppercase tracking-widest"
                        style={{ color: "rgba(237,244,255,0.4)", fontSize: "10px" }}>
                        Table
                      </span>
                      <h2
                        className="font-display-lg leading-none mt-xs"
                        style={{ fontSize: "52px", color: "#ffb595", fontFamily: "var(--font-be-vietnam), sans-serif", fontWeight: 800 }}
                      >
                        {order.table}
                      </h2>
                    </div>
                    <div className="text-right">
                      <span
                        className="inline-block px-sm py-xs rounded-full text-xs font-bold uppercase mb-xs"
                        style={{ backgroundColor: cfg.badgeBg, color: cfg.badgeColor, letterSpacing: "0.05em" }}
                      >
                        {order.statusLabel}
                      </span>
                      <p className="font-label-md" style={{ color: "rgba(237,244,255,0.4)", fontSize: "11px" }}>
                        {order.id}
                      </p>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="mx-lg" style={{ height: "1px", backgroundColor: "rgba(140,113,102,0.2)" }} />

                  {/* Items */}
                  <div className="flex-1 p-lg space-y-sm overflow-y-auto custom-scrollbar">
                    {order.items.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-md pb-sm"
                        style={{ borderBottom: i < order.items.length - 1 ? "1px solid rgba(140,113,102,0.15)" : "none" }}
                      >
                        <span
                          className="font-price-display flex-shrink-0 w-8 text-right"
                          style={{ color: cfg.accentColor, fontSize: "20px", fontFamily: "var(--font-geist), monospace", fontWeight: 700 }}
                        >
                          {item.qty}×
                        </span>
                        <div className="flex-1">
                          <p className="font-bold" style={{ color: "#edf4ff", fontSize: "15px" }}>
                            {item.name}
                          </p>
                          {item.note && (
                            <p className="mt-xs italic" style={{ color: "rgba(237,244,255,0.45)", fontSize: "12px" }}>
                              {item.note}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Card Footer */}
                  <div className="p-lg pt-md" style={{ borderTop: "1px solid rgba(140,113,102,0.2)" }}>
                    {/* Time info */}
                    <div className="flex justify-between items-center mb-md">
                      <div className="flex items-center gap-xs" style={{ color: "rgba(237,244,255,0.4)" }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>schedule</span>
                        <span className="font-label-md" style={{ fontSize: "12px" }}>{order.time}</span>
                      </div>
                      <div className="flex items-center gap-xs font-bold"
                        style={{ color: cfg.elapsedColor, fontSize: "13px", fontFamily: "var(--font-geist), monospace" }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                          {cfg.elapsedIcon}
                        </span>
                        {order.elapsed}
                      </div>
                    </div>

                    {/* Action button */}
                    {cfg.nextAction && (
                      <button
                        onClick={() => handleAction(order.id, cfg.nextAction!.action)}
                        className="w-full py-sm rounded-xl font-bold transition-all active:scale-95 hover:opacity-90 flex items-center justify-center gap-sm"
                        style={{
                          background: order.status === "completed"
                            ? "linear-gradient(135deg, #475569, #334155)"
                            : order.status === "ready"
                            ? "linear-gradient(135deg, #16a34a, #15803d)"
                            : "linear-gradient(135deg, #9e3d00, #c64f00)",
                          color: "white",
                          fontSize: "13px",
                          letterSpacing: "0.05em",
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                          {order.status === "completed" ? "undo" : order.status === "ready" ? "check_circle" : order.status === "preparing" ? "done_all" : "play_arrow"}
                        </span>
                        {cfg.nextAction.label}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ── New Order Modal ── */}
      {showNewOrderModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.8)", backdropFilter: "blur(8px)" }}>
          <div className="w-[500px] max-w-full rounded-3xl p-xl shadow-2xl animate-fade-up flex flex-col" style={{ backgroundColor: "#152636", maxHeight: "90vh" }}>
            <div className="flex justify-between items-center mb-lg flex-shrink-0">
              <h2 className="text-headline-md font-bold" style={{ color: "#ffb595" }}>Create New Order</h2>
              <button onClick={() => setShowNewOrderModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10" style={{ color: "rgba(237,244,255,0.6)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            
            <div className="space-y-lg overflow-y-auto custom-scrollbar pr-sm pb-sm flex-1">
              
              {/* Order Type */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-sm" style={{ color: "rgba(237,244,255,0.6)" }}>Order Type</label>
                <div className="grid grid-cols-3 gap-sm">
                  {[
                    { id: "dine-in", label: "Table (Dine-in)", icon: "table_restaurant" },
                    { id: "takeaway", label: "À Emporter", icon: "takeout_dining" },
                    { id: "delivery", label: "Delivery", icon: "moped" },
                  ].map((t) => (
                    <button key={t.id} onClick={() => setOrderType(t.id as any)}
                      className="flex flex-col items-center justify-center p-sm rounded-xl border-2 transition-all"
                      style={orderType === t.id ? {
                        borderColor: "#fea520", backgroundColor: "rgba(254,165,32,0.1)", color: "#fea520"
                      } : {
                        borderColor: "rgba(140,113,102,0.2)", backgroundColor: "transparent", color: "rgba(237,244,255,0.6)"
                      }}>
                      <span className="material-symbols-outlined mb-xs" style={{ fontSize: "24px" }}>{t.icon}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Table Number (Only for Dine-in) */}
              {orderType === "dine-in" && (
                <div className="animate-fade-up">
                  <label className="text-xs font-bold uppercase tracking-wider block mb-sm" style={{ color: "rgba(237,244,255,0.6)" }}>Table Number</label>
                  <input type="text" placeholder="e.g. 14" value={tableNum} onChange={(e) => setTableNum(e.target.value)}
                    className="w-full rounded-xl text-sm focus:outline-none"
                    style={{ padding: "12px 16px", backgroundColor: "rgba(0,0,0,0.2)", border: "1px solid rgba(140,113,102,0.2)", color: "#edf4ff" }} />
                </div>
              )}

              {/* Items by Category */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-sm" style={{ color: "rgba(237,244,255,0.6)" }}>Select Items</label>
                
                <div className="space-y-md mb-md">
                  {MENU_CATEGORIES.map((cat) => (
                    <div key={cat.name}>
                      <h3 className="text-xs font-bold mb-xs" style={{ color: "#ffb595" }}>{cat.name}</h3>
                      <div className="grid grid-cols-2 gap-sm">
                        {cat.items.map((item) => {
                          const inCart = cart.find(c => c.name === item);
                          return (
                            <button key={item} onClick={() => toggleCartItem(item)}
                              className="p-sm rounded-xl text-left border transition-all flex items-center justify-between"
                              style={inCart ? {
                                borderColor: "#16a34a", backgroundColor: "rgba(22,163,74,0.1)", color: "#4ade80"
                              } : {
                                borderColor: "rgba(140,113,102,0.2)", backgroundColor: "rgba(0,0,0,0.2)", color: "rgba(237,244,255,0.8)"
                              }}>
                              <span className="text-xs font-bold truncate pr-2">{item}</span>
                              {inCart && <span className="material-symbols-outlined flex-shrink-0" style={{ fontSize: "16px" }}>check_circle</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Selected Items List */}
                {cart.length > 0 && (
                  <div className="p-md rounded-xl bg-black/20 border border-white/10 space-y-sm">
                    {cart.map((c) => (
                      <div key={c.name} className="flex justify-between items-center text-sm" style={{ color: "#edf4ff" }}>
                        <span className="font-bold">{c.name}</span>
                        <div className="flex items-center gap-xs">
                          <button onClick={() => updateCartQty(c.name, -1)} className="w-6 h-6 rounded flex items-center justify-center bg-white/10 hover:bg-white/20">-</button>
                          <span className="w-6 text-center font-bold">{c.qty}</span>
                          <button onClick={() => updateCartQty(c.name, 1)} className="w-6 h-6 rounded flex items-center justify-center bg-white/10 hover:bg-white/20">+</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
            
            <div className="pt-lg flex-shrink-0" style={{ borderTop: "1px solid rgba(140,113,102,0.2)" }}>
              <button onClick={submitOrder} disabled={cart.length === 0}
                className="w-full py-md rounded-2xl font-bold text-white transition-all active:scale-95 disabled:opacity-40"
                style={{ background: "linear-gradient(135deg, #9e3d00, #c64f00)" }}>
                Send to Kitchen ({cart.reduce((a, b) => a + b.qty, 0)} items)
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ── Status Footer ── */}
      <footer
        className="fixed bottom-0 left-0 w-full z-50 flex justify-between items-center px-lg"
        style={{
          height: "44px",
          backgroundColor: "#152636",
          borderTop: "1px solid rgba(140,113,102,0.1)",
        }}
      >
        <div className="flex gap-lg">
          <span className="flex items-center gap-xs font-label-md" style={{ fontSize: "11px", color: "rgba(237,244,255,0.4)" }}>
            <span className="w-2 h-2 rounded-full bg-green-500" />
            System Online
          </span>
          <span className="flex items-center gap-xs font-label-md" style={{ fontSize: "11px", color: "rgba(237,244,255,0.4)" }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#9e3d00" }} />
            Printer Ready
          </span>
        </div>
        <div className="font-label-md" style={{ fontSize: "11px", color: "rgba(237,244,255,0.3)" }}>
          Naklo KDS v2.4.1
        </div>
      </footer>
    </div>
  );
}
