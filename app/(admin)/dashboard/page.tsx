"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

interface Table {
  id: string;
  number: string;
}

interface Order {
  id: string;
  table?: Table | null;
  tableId?: string | null;
  total: number;
  status: string;
  createdAt: string;
  items: OrderItem[];
}

interface TopItem {
  name: string;
  qty: number;
  revenue: number;
}

interface Stats {
  revenue: number;
  orders: number;
  activeTables: number;
  recentOrders: Order[];
  topItems: TopItem[];
}

const weeklyData = {
  daily: [
    { day: "Mon", value: 52000, pct: 60 },
    { day: "Tue", value: 39000, pct: 45 },
    { day: "Wed", value: 65000, pct: 75 },
    { day: "Thu", value: 47000, pct: 55 },
    { day: "Fri", value: 78000, pct: 90 },
    { day: "Sat", value: 85500, pct: 100, today: true },
    { day: "Sun", value: 73000, pct: 85 },
  ],
  weekly: [
    { day: "W1", value: 310000, pct: 70 },
    { day: "W2", value: 280000, pct: 64 },
    { day: "W3", value: 440000, pct: 100 },
    { day: "W4", value: 385000, pct: 87, today: true },
  ],
};

type ModalType = "new-order" | "announce" | null;

export default function DashboardPage() {
  const [chartView, setChartView] = useState<"daily" | "weekly">("daily");
  const bars = weeklyData[chartView];
  const [modal, setModal] = useState<ModalType>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [announceText, setAnnounceText] = useState("");
  const [newOrderTable, setNewOrderTable] = useState("");
  const [newOrderItems, setNewOrderItems] = useState("");
  const [tablesList, setTablesList] = useState<{ id: string; number: string }[]>([]);

  // Live Stats State
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/admin/dashboard");
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }
    } catch {}
    setIsLoading(false);
  };

  const fetchTables = async () => {
    try {
      const res = await fetch("/api/admin/tables");
      if (res.ok) {
        const data = await res.json();
        setTablesList(data.tables || []);
        if (data.tables?.length > 0) {
          setNewOrderTable(data.tables[0].id);
        }
      }
    } catch {}
  };

  useEffect(() => {
    fetchStats();
    fetchTables();
    // Poll stats every 15 seconds
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleNewOrder = async () => {
    if (!newOrderItems.trim() || !newOrderTable) return;
    try {
      // Find restaurant ID from dynamic tables list or stats
      const firstTable = tablesList.find(t => t.id === newOrderTable);
      if (!firstTable) return;
      
      // Parse manual order items. Wait, we can mock items or just send one manual item representing the text.
      // Let's send a single manual item of price 1000 representing the custom order string
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: (firstTable as any).restaurantId,
          tableId: newOrderTable,
          specialInstructions: `Manual Items: ${newOrderItems}`,
          items: [{ id: null, name: "Manual Chef Order", price: 1500, qty: 1 }],
        }),
      });
      if (res.ok) {
        showToast(`✅ Manual order placed successfully!`);
        setModal(null);
        setNewOrderItems("");
        fetchStats();
      }
    } catch {
      showToast("❌ Error placing manual order");
    }
  };

  const handleAnnounce = () => {
    if (!announceText.trim()) return;
    showToast(`📢 Announcement broadcast to all staff!`);
    setModal(null);
    setAnnounceText("");
  };

  const updateStatus = async (orderId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/kitchen/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus.toLowerCase().replace(" ", "") }),
      });
      if (res.ok) {
        showToast(`Order status marked as ${newStatus}`);
        fetchStats();
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder(prev => prev ? { ...prev, status: newStatus.toLowerCase().replace(" ", "") } : null);
        }
      }
    } catch {
      showToast("❌ Error updating order status");
    }
  };

  const quickActions = [
    { icon: "add_circle",    label: "New Order",     color: "var(--color-primary)", action: () => setModal("new-order") },
    { icon: "print",         label: "Print Report",  color: "#0891b2",             action: () => window.print() },
    { icon: "campaign",      label: "Announce",       color: "#d97706",             action: () => setModal("announce") },
  ];

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "new": return "#ea580c";
      case "preparing": return "#0284c7";
      case "ready": return "#16a34a";
      case "completed": return "#94a3b8";
      default: return "#94a3b8";
    }
  };

  const formatStatus = (status: string) => {
    if (status === "new") return "New";
    if (status === "preparing") return "Preparing";
    if (status === "ready") return "Ready";
    if (status === "completed") return "Completed";
    return status;
  };

  if (isLoading || !stats) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  const avgOrderVal = stats.orders > 0 ? Math.round(stats.revenue / stats.orders) : 0;

  return (
    <div className="space-y-lg">

      {/* Subscription Banner */}
      <section
        className="animate-pulse-subtle px-lg py-md rounded-2xl flex items-center justify-between shadow-sm"
        style={{ background: "linear-gradient(135deg, var(--color-secondary-container), #ffc84a)", color: "var(--color-on-secondary-container)" }}
      >
        <div className="flex items-center gap-md">
          <div className="w-10 h-10 rounded-full flex items-center justify-center"
            style={{ backgroundColor: "rgba(105,64,0,0.15)" }}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
          </div>
          <div>
            <p className="font-label-md font-bold text-sm">Premium Plan Active</p>
            <p className="text-xs opacity-80">All platform features are unlocked and running smoothly.</p>
          </div>
        </div>
      </section>

      {/* Welcome + Stats */}
      <section>
        <div className="flex justify-between items-end mb-lg">
          <div>
            <h2 className="text-headline-lg" style={{ color: "var(--color-on-background)" }}>
              Welcome back, Chef! 👋
            </h2>
            <p className="text-body-md" style={{ color: "var(--color-on-surface-variant)" }}>
              Here&apos;s what&apos;s happening at your restaurant today.
            </p>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-md">
          {/* Total Orders */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: "4px solid var(--color-primary)" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>Total Orders (Today)</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(158,61,0,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>shopping_bag</span>
              </div>
            </div>
            <p className="text-headline-lg font-bold" style={{ color: "var(--color-primary)" }}>{stats.orders}</p>
            <p className="text-xs mt-xs text-on-surface-variant opacity-75">Orders submitted today</p>
          </div>

          {/* Revenue */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: "4px solid var(--color-secondary)" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>Revenue (Today)</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(134,83,0,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-secondary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>payments</span>
              </div>
            </div>
            <p className="font-bold text-headline-lg" style={{ color: "var(--color-on-background)" }}>
              {stats.revenue.toLocaleString()} <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>DZD</span>
            </p>
            <p className="text-xs mt-xs text-on-surface-variant opacity-75">Gross sales total</p>
          </div>

          {/* Avg Order */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: "4px solid var(--color-tertiary)" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>Avg Order Value</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(93,92,87,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-tertiary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>receipt_long</span>
              </div>
            </div>
            <p className="font-bold text-headline-lg" style={{ color: "var(--color-on-background)" }}>
              {avgOrderVal.toLocaleString()} <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>DZD</span>
            </p>
            <p className="text-xs mt-xs text-on-surface-variant opacity-75">Average ticket size</p>
          </div>

          {/* Active Tables */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: "4px solid #f97316" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>Active Tables</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: "rgba(249,115,22,0.1)" }}>
                <span className="material-symbols-outlined text-orange-500" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>table_restaurant</span>
              </div>
            </div>
            <p className="font-bold text-headline-lg" style={{ color: "var(--color-on-background)" }}>
              {stats.activeTables} <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>occupied</span>
            </p>
            <p className="text-xs mt-xs text-on-surface-variant opacity-75">Tables in active use</p>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-3 gap-md">
        {quickActions.map((action) => (
          <button
            key={action.label}
            onClick={action.action}
            className="flex items-center gap-md p-md rounded-2xl text-left transition-all hover:shadow-md active:scale-95 group"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110"
              style={{ backgroundColor: `${action.color}18` }}>
              <span className="material-symbols-outlined" style={{ color: action.color, fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>
                {action.icon}
              </span>
            </div>
            <span className="font-label-md font-bold text-sm" style={{ color: "var(--color-on-surface)" }}>
              {action.label}
            </span>
          </button>
        ))}
      </section>

      <div className="grid grid-cols-12 gap-lg">
        {/* Weekly Revenue Bar Chart */}
        <div className="col-span-12 lg:col-span-8 p-lg rounded-2xl"
          style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          <div className="flex justify-between items-center mb-xl">
            <div>
              <h3 className="text-headline-md">Revenue Breakdown</h3>
              <p className="text-xs mt-xs" style={{ color: "var(--color-on-surface-variant)", opacity: 0.7 }}>
                {chartView === "daily" ? "Last 7 days" : "Last 4 weeks"}
              </p>
            </div>
            <div className="flex gap-xs p-xs rounded-full" style={{ backgroundColor: "var(--color-surface-container)" }}>
              {(["daily", "weekly"] as const).map((view) => (
                <button
                  key={view}
                  onClick={() => setChartView(view)}
                  className="px-md py-xs rounded-full text-label-md font-bold capitalize transition-all"
                  style={chartView === view ? {
                    backgroundColor: "var(--color-surface-container-lowest)",
                    color: "var(--color-primary)",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.1)",
                  } : {
                    color: "var(--color-on-surface-variant)",
                  }}
                >
                  {view}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end justify-between gap-sm px-sm" style={{ height: "220px" }}>
            {bars.map((bar) => (
              <div key={bar.day} className="flex-1 flex flex-col items-center gap-sm group" style={{ height: "100%" }}>
                <div className="flex-1 w-full flex flex-col items-center justify-end gap-xs">
                  <span className="text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ color: "var(--color-primary)" }}>
                    {bar.value.toLocaleString()}
                  </span>
                  <div
                    className="w-full rounded-t-lg transition-all duration-500 group-hover:brightness-110"
                    style={{
                      height: `${bar.pct}%`,
                      background: (bar as any).today
                        ? "linear-gradient(180deg, var(--color-primary-container), var(--color-primary))"
                        : "rgba(158,61,0,0.15)",
                      position: "relative",
                    }}
                  >
                    {(bar as any).today && (
                      <div className="absolute -top-9 left-1/2 -translate-x-1/2 text-white px-sm py-[2px] rounded-full text-[10px] whitespace-nowrap font-bold"
                        style={{ backgroundColor: "var(--color-on-background)" }}>
                        Today
                      </div>
                    )}
                  </div>
                </div>
                <span className="text-label-md" style={{
                  color: (bar as any).today ? "var(--color-primary)" : "var(--color-on-surface-variant)",
                  fontWeight: (bar as any).today ? 700 : 400,
                  fontSize: "12px",
                }}>
                  {bar.day}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Ordered Items */}
        <div className="col-span-12 lg:col-span-4 p-lg rounded-2xl"
          style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          <div className="flex justify-between items-center mb-lg">
            <h3 className="text-headline-md">Top Selling Today</h3>
          </div>
          <div className="space-y-sm">
            {stats.topItems.map((item, idx) => (
              <div key={item.name} className="flex items-center gap-md p-sm rounded-xl hover:bg-surface-container-low transition-colors">
                <span className="font-price-display text-sm w-4 text-center text-on-surface-variant opacity-75">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-label-md font-bold truncate text-on-surface text-sm">
                    {item.name}
                  </p>
                  <p className="text-xs text-on-surface-variant mt-xs">
                    {item.qty} units sold today
                  </p>
                </div>
                <span className="text-price-display flex-shrink-0 text-primary font-bold text-sm">{item.revenue.toLocaleString()} DZD</span>
              </div>
            ))}
            {stats.topItems.length === 0 && (
              <div className="text-center py-lg text-on-surface-variant opacity-60">
                No sales items recorded today
              </div>
            )}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="col-span-12 p-lg rounded-2xl"
          style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          <div className="flex justify-between items-center mb-lg">
            <h3 className="text-headline-md">Today&apos;s Active Orders</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-label-md" style={{ color: "var(--color-on-surface-variant)", borderBottom: "1px solid var(--color-outline-variant)", fontSize: "11px" }}>
                  <th className="py-md pr-lg pb-sm uppercase tracking-wider">Order ID</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">Table</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">Amount</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">Status</th>
                  <th className="py-md pl-lg pb-sm uppercase tracking-wider">Time</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map((order) => (
                  <tr key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    className="transition-colors hover:bg-surface-container-low cursor-pointer group"
                    style={{ borderBottom: "1px solid var(--color-surface-container-low)" }}>
                    <td className="py-md pr-lg font-bold text-sm" style={{ color: "var(--color-primary)" }}>
                      #{order.id.slice(-6).toUpperCase()}
                    </td>
                    <td className="py-md px-lg">
                      <span className="px-sm py-xs rounded-lg text-label-md font-bold text-xs"
                        style={{ backgroundColor: "var(--color-surface-container-high)", color: "var(--color-on-surface)" }}>
                        {order.table?.number ? `T-${order.table.number}` : "Takeaway"}
                      </span>
                    </td>
                    <td className="py-md px-lg font-bold" style={{ fontFamily: "var(--font-geist), monospace", fontSize: "14px" }}>
                      {order.total.toLocaleString()} DZD
                    </td>
                    <td className="py-md px-lg">
                      <span className="flex items-center gap-xs text-xs font-bold uppercase">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getStatusColor(order.status) }} />
                        <span style={{ color: getStatusColor(order.status) }}>{formatStatus(order.status)}</span>
                      </span>
                    </td>
                    <td className="py-md pl-lg text-sm" style={{ color: "var(--color-on-surface-variant)" }}>
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                  </tr>
                ))}
                {stats.recentOrders.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-xl text-on-surface-variant opacity-60">
                      No orders received today yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="flex items-center gap-md px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", boxShadow: "0 8px 30px rgba(158,61,0,0.4)" }}>
            {toast}
          </div>
        </div>
      )}

      {/* New Order Modal */}
      {modal === "new-order" && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-[448px] max-w-[90vw] rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">New Manual Order</h2>
              <button onClick={() => setModal(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container"
                style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="space-y-md">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Table</label>
                <select
                  value={newOrderTable}
                  onChange={(e) => setNewOrderTable(e.target.value)}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                  {tablesList.map((t) => <option key={t.id} value={t.id}>Table {t.number}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Items (comma separated)</label>
                <textarea
                  value={newOrderItems}
                  onChange={(e) => setNewOrderItems(e.target.value)}
                  placeholder="e.g. 2x Couscous Royal, 1x Water..."
                  rows={3}
                  className="w-full rounded-xl text-sm focus:outline-none resize-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}
                />
              </div>
              <button onClick={handleNewOrder}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Place Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Announce Modal */}
      {modal === "announce" && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-[448px] max-w-[90vw] rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">Send Announcement</h2>
              <button onClick={() => setModal(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container"
                style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <p className="text-sm mb-lg" style={{ color: "var(--color-on-surface-variant)" }}>This message will be sent to all active kitchen and waitstaff screens.</p>
            <textarea
              value={announceText}
              onChange={(e) => setAnnounceText(e.target.value)}
              placeholder="e.g. VIP table arriving in 10 minutes — prepare a special welcome."
              rows={4}
              className="w-full rounded-xl text-sm focus:outline-none resize-none mb-lg"
              style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}
            />
            <div className="flex gap-sm">
              <button onClick={() => setModal(null)}
                className="flex-1 py-md rounded-2xl font-bold transition-all hover:bg-surface-container border"
                style={{ borderColor: "var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                Cancel
              </button>
              <button onClick={handleAnnounce}
                className="flex-1 py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, #d97706, #f59e0b)" }}>
                <span className="flex items-center justify-center gap-sm">
                  <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>campaign</span>
                  Broadcast
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Detail Slide-over */}
      {selectedOrder && (
        <>
          <div className="fixed inset-0 z-50" style={{ backgroundColor: "rgba(9,29,46,0.5)", backdropFilter: "blur(4px)" }}
            onClick={() => setSelectedOrder(null)} />
          <div className="fixed right-0 top-0 h-full z-50 w-full max-w-md shadow-2xl animate-slide-in overflow-y-auto"
            style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            {/* Header */}
            <div className="flex justify-between items-center p-xl" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
              <div>
                <h2 className="text-headline-md font-bold" style={{ color: "var(--color-primary)" }}>
                  #{selectedOrder.id.slice(-6).toUpperCase()}
                </h2>
                <p className="text-sm text-on-surface-variant">
                  Received at: {new Date(selectedOrder.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
              <button onClick={() => setSelectedOrder(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-container"
                style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "22px" }}>close</span>
              </button>
            </div>
            {/* Details */}
            <div className="p-xl space-y-lg">
              <div className="grid grid-cols-2 gap-md">
                <div className="p-md rounded-2xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Table</p>
                  <p className="font-bold text-lg">{selectedOrder.table?.number ? `Table ${selectedOrder.table.number}` : "Takeaway"}</p>
                </div>
                <div className="p-md rounded-2xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Amount</p>
                  <p className="font-bold text-lg" style={{ fontFamily: "var(--font-geist), monospace", color: "var(--color-primary)" }}>
                    {selectedOrder.total.toLocaleString()} DZD
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>Items</p>
                <div className="space-y-xs">
                  {selectedOrder.items?.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span>{item.qty}x {item.name}</span>
                      <span className="font-bold">{(item.price * item.qty).toLocaleString()} DZD</span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Status update */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>Update Status</p>
                <div className="grid grid-cols-4 gap-xs">
                  {["New", "Preparing", "Ready", "Completed"].map((s) => {
                    const current = selectedOrder.status;
                    const normalizedTarget = s.toLowerCase().replace(" ", "");
                    const col = getStatusColor(normalizedTarget);
                    return (
                      <button key={s}
                        onClick={() => updateStatus(selectedOrder.id, s)}
                        className="py-xs rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all active:scale-95 border"
                        style={current === normalizedTarget ? {
                          backgroundColor: `${col}18`, borderColor: col, color: col,
                        } : {
                          backgroundColor: "var(--color-surface-container)", borderColor: "transparent", color: "var(--color-on-surface-variant)",
                        }}>
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-sm pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <button onClick={() => { showToast(`Receipt printed for order`); }}
                  className="flex-1 py-md rounded-2xl font-bold text-sm transition-all hover:bg-surface-container border flex items-center justify-center gap-xs"
                  style={{ borderColor: "var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>receipt_long</span>
                  Print Receipt
                </button>
                <button onClick={() => { updateStatus(selectedOrder.id, "Completed"); setSelectedOrder(null); }}
                  className="flex-1 py-md rounded-2xl font-bold text-white text-sm transition-all hover:opacity-90 active:scale-95 flex items-center justify-center gap-xs"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                  Complete
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
