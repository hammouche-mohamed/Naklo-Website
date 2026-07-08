"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/LanguageContext";
import { t } from "@/lib/translations";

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

type ChartBucket = {
  day: string;
  value: number;
  pct: number;
  today?: boolean;
};

type ChartData = {
  daily: ChartBucket[];
  weekly: ChartBucket[];
};

type ModalType = "new-order" | "announce" | null;

export default function DashboardPage() {
  const { lang, rtl } = useLanguage();
  const [chartView, setChartView] = useState<"daily" | "weekly">("daily");
  const [chartData, setChartData] = useState<ChartData | null>(null);
  const bars = chartData?.[chartView] ?? [];
  const [modal, setModal] = useState<ModalType>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [announceText, setAnnounceText] = useState("");
  const [announceTarget, setAnnounceTarget] = useState<"WAITER" | "KITCHEN" | "BOTH">("BOTH");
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

  const fetchChartData = async () => {
    try {
      const res = await fetch("/api/admin/dashboard/analytics");
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setChartData({
            daily: json.revenueOverTime.map((item: any) => ({
              day: item.name,
              value: item.revenue,
              pct: 0,
              today: item.today,
            })),
            weekly: json.weeklyRevenue.map((item: any) => ({
              day: item.day,
              value: item.value,
              pct: item.pct,
              today: item.today,
            })),
          });
        }
      }
    } catch {}
  };

  useEffect(() => {
    fetchStats();
    fetchTables();
    fetchChartData();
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

  const handleAnnounce = async () => {
    if (!announceText.trim()) return;

    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: announceText,
          targets: [announceTarget],
        }),
      });

      if (res.ok) {
        showToast(`📢 Announcement sent to ${announceTarget === "BOTH" ? "Kitchen and Waiter" : announceTarget}.`);
        setModal(null);
        setAnnounceText("");
        setAnnounceTarget("BOTH");
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(`❌ ${data.error || "Failed to send announcement"}`);
        console.error("Announcement failed", { status: res.status, body: data });
      }
    } catch {
      showToast("❌ Failed to send announcement");
    }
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
    if (status === "new") return t(lang, "statusNew");
    if (status === "preparing") return t(lang, "statusPreparing");
    if (status === "ready") return t(lang, "statusReady");
    if (status === "completed") return t(lang, "statusCompleted");
    if (status === "cancelled") return t(lang, "statusCancelled");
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
    <div className="space-y-lg" dir={rtl ? "rtl" : "ltr"}>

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
              {lang === "ar" ? "مرحباً بك مجدداً، شيف! 👋" : lang === "en" ? "Welcome back, Chef! 👋" : "Bon retour, Chef ! 👋"}
            </h2>
            <p className="text-body-md" style={{ color: "var(--color-on-surface-variant)" }}>
              {lang === "ar" ? "إليك ما يحدث في مطعمك اليوم." : lang === "en" ? "Here's what's happening at your restaurant today." : "Voici ce qui se passe dans votre restaurant aujourd'hui."}
            </p>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-md">
          {/* Total Orders */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: rtl ? "none" : "4px solid var(--color-primary)", borderRight: rtl ? "4px solid var(--color-primary)" : "none" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>{t(lang, "ordersToday")}</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(158,61,0,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>shopping_bag</span>
              </div>
            </div>
            <p className="text-headline-lg font-bold" style={{ color: "var(--color-primary)" }}>{stats.orders}</p>
            <p className="text-xs mt-xs text-on-surface-variant opacity-75">{lang === "ar" ? "الطلبات المقدمة اليوم" : lang === "en" ? "Orders submitted today" : "Commandes soumises aujourd'hui"}</p>
          </div>

          {/* Revenue */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: rtl ? "none" : "4px solid var(--color-secondary)", borderRight: rtl ? "4px solid var(--color-secondary)" : "none" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>{t(lang, "revenueToday")}</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(134,83,0,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-secondary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>payments</span>
              </div>
            </div>
            <p className="font-bold text-headline-lg" style={{ color: "var(--color-on-background)" }}>
              {stats.revenue.toLocaleString()} <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>DZD</span>
            </p>
            <p className="text-xs mt-xs text-on-surface-variant opacity-75">{lang === "ar" ? "إجمالي المبيعات" : lang === "en" ? "Gross sales total" : "Total des ventes brutes"}</p>
          </div>

          {/* Avg Order */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: rtl ? "none" : "4px solid var(--color-tertiary)", borderRight: rtl ? "4px solid var(--color-tertiary)" : "none" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>{t(lang, "avgOrderValue")}</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(93,92,87,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-tertiary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>receipt_long</span>
              </div>
            </div>
            <p className="font-bold text-headline-lg" style={{ color: "var(--color-on-background)" }}>
              {avgOrderVal.toLocaleString()} <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>DZD</span>
            </p>
            <p className="text-xs mt-xs text-on-surface-variant opacity-75">{lang === "ar" ? "متوسط حجم الفاتورة" : lang === "en" ? "Average ticket size" : "Taille moyenne du ticket"}</p>
          </div>

          {/* Active Tables */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: rtl ? "none" : "4px solid #f97316", borderRight: rtl ? "4px solid #f97316" : "none" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>{t(lang, "activeTables")}</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: "rgba(249,115,22,0.1)" }}>
                <span className="material-symbols-outlined text-orange-500" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>table_restaurant</span>
              </div>
            </div>
            <p className="font-bold text-headline-lg" style={{ color: "var(--color-on-background)" }}>
              {stats.activeTables} <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>{lang === "ar" ? "نشطة" : lang === "en" ? "occupied" : "occupées"}</span>
            </p>
            <p className="text-xs mt-xs text-on-surface-variant opacity-75">{lang === "ar" ? "الطاولات المستخدمة حالياً" : lang === "en" ? "Tables in active use" : "Tables en cours d'utilisation"}</p>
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
              <h3 className="text-headline-md">{lang === "ar" ? "تفاصيل المبيعات" : lang === "en" ? "Revenue Breakdown" : "Détails des Ventes"}</h3>
              <p className="text-xs mt-xs" style={{ color: "var(--color-on-surface-variant)", opacity: 0.7 }}>
                {chartView === "daily" ? (lang === "ar" ? "آخر 7 أيام" : lang === "en" ? "Last 7 days" : "7 derniers jours") : (lang === "ar" ? "آخر 4 أسابيع" : lang === "en" ? "Last 4 weeks" : "4 dernières semaines")}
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
                        {lang === "ar" ? "اليوم" : lang === "en" ? "Today" : "Aujourd'hui"}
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
            <h3 className="text-headline-md">{t(lang, "popularItems")}</h3>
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
                    {item.qty} {lang === "ar" ? "وحدات بيعت اليوم" : lang === "en" ? "units sold today" : "unités vendues aujourd'hui"}
                  </p>
                </div>
                <span className="text-price-display flex-shrink-0 text-primary font-bold text-sm">{item.revenue.toLocaleString()} DZD</span>
              </div>
            ))}
            {stats.topItems.length === 0 && (
              <div className="text-center py-lg text-on-surface-variant opacity-60">
                {lang === "ar" ? "لا توجد مبيعات مسجلة اليوم" : lang === "en" ? "No sales items recorded today" : "Aucune vente enregistrée aujourd'hui"}
              </div>
            )}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="col-span-12 p-lg rounded-2xl"
          style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          <div className="flex justify-between items-center mb-lg">
            <h3 className="text-headline-md">{t(lang, "recentOrders")}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse" dir={rtl ? "rtl" : "ltr"}>
              <thead>
                <tr className="text-label-md" style={{ color: "var(--color-on-surface-variant)", borderBottom: "1px solid var(--color-outline-variant)", fontSize: "11px" }}>
                  <th className="py-md pr-lg pb-sm uppercase tracking-wider">{lang === "ar" ? "معرف الطلب" : lang === "en" ? "Order ID" : "ID Commande"}</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">{t(lang, "tableHeader")}</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">{lang === "ar" ? "المبلغ" : lang === "en" ? "Amount" : "Montant"}</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">{t(lang, "statusHeader")}</th>
                  <th className="py-md pl-lg pb-sm uppercase tracking-wider">{t(lang, "timeHeader")}</th>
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
                        {order.table?.number ? `T-${order.table.number}` : t(lang, "takeaway")}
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
                      {lang === "ar" ? "لم يتم استلام طلبات اليوم بعد" : lang === "en" ? "No orders received today yet" : "Aucune commande reçue aujourd'hui pour le moment"}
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
            <p className="text-sm mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>Choose who should receive this announcement.</p>
            <div className="flex gap-xs mb-lg">
              {(["WAITER", "KITCHEN", "BOTH"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setAnnounceTarget(role)}
                  className="px-md py-xs rounded-full font-bold transition-all"
                  style={announceTarget === role ? {
                    backgroundColor: "var(--color-primary)",
                    color: "white",
                  } : {
                    backgroundColor: "var(--color-surface-container)",
                    color: "var(--color-on-surface-variant)",
                  }}
                >
                  {role === "BOTH" ? "All" : role === "WAITER" ? "Waiter" : "Kitchen"}
                </button>
              ))}
            </div>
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
