"use client";

import { useState, useEffect } from "react";

/* ─── Types ─────────────────────────────────────────────── */
type OrderStatus = "new" | "preparing" | "ready" | "delayed" | "completed";
type FilterTab = "all" | OrderStatus;

interface OrderItem {
  qty: number;
  name: string;
  notes?: string;
}

interface Order {
  id: string;
  tableId: string | null;
  table?: { number: string };
  status: OrderStatus;
  items: OrderItem[];
  createdAt: string;
}

/* ─── Status config ──────────────────────────────────────── */
const statusConfig: Record<OrderStatus, {
  cardClass: string;
  badgeBg: string;
  badgeColor: string;
  elapsedColor: string;
  elapsedIcon: string;
  accentColor: string;
  statusLabel: string;
  nextAction: { label: string; action: "prepare" | "ready" | "bump" | "recall" } | null;
}> = {
  new: {
    cardClass: "order-new",
    badgeBg: "#fea520",
    badgeColor: "#694000",
    elapsedColor: "#fea520",
    elapsedIcon: "timer",
    accentColor: "#fea520",
    statusLabel: "New",
    nextAction: { label: "PREPARE", action: "prepare" },
  },
  preparing: {
    cardClass: "order-preparing",
    badgeBg: "#9e3d00",
    badgeColor: "#ffffff",
    elapsedColor: "#ffb595",
    elapsedIcon: "timer",
    accentColor: "#ffb595",
    statusLabel: "Preparing",
    nextAction: { label: "MARK READY", action: "ready" },
  },
  ready: {
    cardClass: "order-ready",
    badgeBg: "#16a34a",
    badgeColor: "#ffffff",
    elapsedColor: "#4ade80",
    elapsedIcon: "check_circle",
    accentColor: "#4ade80",
    statusLabel: "Ready",
    nextAction: { label: "SERVED ✓", action: "bump" },
  },
  delayed: {
    cardClass: "order-delayed",
    badgeBg: "#ba1a1a",
    badgeColor: "#ffffff",
    elapsedColor: "#f87171",
    elapsedIcon: "priority_high",
    accentColor: "#f87171",
    statusLabel: "Delayed",
    nextAction: { label: "PREPARE", action: "prepare" },
  },
  completed: {
    cardClass: "order-completed",
    badgeBg: "#334155",
    badgeColor: "#cbd5e1",
    elapsedColor: "#94a3b8",
    elapsedIcon: "done_all",
    accentColor: "#94a3b8",
    statusLabel: "Completed",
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
  const [orders, setOrders] = useState<Order[]>([]);
  const [clock, setClock] = useState("");
  const [filter, setFilter] = useState<FilterTab>("all");
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(new Date());

  const fetchOrders = async () => {
    try {
      const res = await fetch("/api/kitchen/orders");
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 5000); // poll every 5s
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setClock(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setNow(d);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleAction = async (orderId: string, action: "prepare" | "ready" | "bump" | "recall") => {
    let newStatus: OrderStatus = "new";
    if (action === "prepare") newStatus = "preparing";
    if (action === "ready") newStatus = "ready";
    if (action === "bump") newStatus = "completed";
    if (action === "recall") newStatus = "ready";

    // Optimistic update
    setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, status: newStatus } : o));

    try {
      await fetch(`/api/kitchen/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch (e) {
      console.error("Failed to update status", e);
      // Revert on error
      fetchOrders();
    }
  };

  const filteredOrders = filter === "all" ? orders.filter(o => o.status !== "completed") : orders.filter((o) => o.status === filter);
  const countByStatus = (s: OrderStatus) => orders.filter((o) => o.status === s).length;

  const getElapsedStr = (createdAtStr: string) => {
    const created = new Date(createdAtStr);
    const diffMins = Math.floor((now.getTime() - created.getTime()) / 60000);
    return diffMins < 1 ? "< 1 min" : `${diffMins} min`;
  };

  if (loading) {
    return <div className="min-h-screen bg-[#091d2e] flex items-center justify-center font-display-lg text-[#ffb595] text-xl">Loading Orders...</div>;
  }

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
          </div>

          {/* Clock */}
          <div
            className="px-md py-xs rounded-xl font-price-display"
            style={{ backgroundColor: "rgba(255,181,149,0.1)", color: "#ffb595", fontSize: "22px", letterSpacing: "0.05em", fontFamily: "var(--font-geist), monospace" }}
          >
            {clock || "--:--"}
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
              const timeStr = new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              return (
                <div
                  key={order.id}
                  className={`rounded-2xl flex flex-col transition-all hover:scale-[1.01] animate-slide-in ${cfg.cardClass}`}
                  style={{
                    backgroundColor: "#1a2f42",
                    minHeight: "380px",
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
                        {order.table?.number || "TA"}
                      </h2>
                    </div>
                    <div className="text-right">
                      <span
                        className="inline-block px-sm py-xs rounded-full text-xs font-bold uppercase mb-xs"
                        style={{ backgroundColor: cfg.badgeBg, color: cfg.badgeColor, letterSpacing: "0.05em" }}
                      >
                        {cfg.statusLabel}
                      </span>
                      <p className="font-label-md" style={{ color: "rgba(237,244,255,0.4)", fontSize: "11px" }}>
                        #{order.id.slice(-4)}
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
                          {item.notes && (
                            <p className="mt-xs italic" style={{ color: "rgba(237,244,255,0.45)", fontSize: "12px" }}>
                              {item.notes}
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
                        <span className="font-label-md" style={{ fontSize: "12px" }}>{timeStr}</span>
                      </div>
                      <div className="flex items-center gap-xs font-bold"
                        style={{ color: cfg.elapsedColor, fontSize: "13px", fontFamily: "var(--font-geist), monospace" }}>
                        <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                          {cfg.elapsedIcon}
                        </span>
                        {getElapsedStr(order.createdAt)}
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
            Polling Active
          </span>
        </div>
        <div className="font-label-md" style={{ fontSize: "11px", color: "rgba(237,244,255,0.3)" }}>
          Naklo KDS Live
        </div>
      </footer>
    </div>
  );
}
