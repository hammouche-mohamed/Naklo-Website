"use client";

import { useState, useCallback } from "react";
import Link from "next/link";

const topItems = [
  {
    name: "Couscous Royal",
    orders: "124 orders this week",
    price: "2,400 DZD",
    pct: 100,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuDH6xixZnmzbIRJPTubLAfVPjEI5vriJS7GhMkHVCqncP2hzBwSz7UevwnJtq3WS5evHSBph_YgdLMbNDAsaHnTD2G5-X64AaG0K-wZ3flXkUG8ex9h4mMyW1j4hJQsSbppcg-yHFABRb4_dxJqIlhVx6t_xSVp4bw4pgSstkssREpfP5lakTWnj0yObJ1sBpWsQnIv2Lbp01gWIHjQk7C1kfKc_w5jiVgr3WYsAqb934qTQ03gvkpKOSsnpZYURDBVWJy9xNx9bqRl",
  },
  {
    name: "Tajine Zitoun",
    orders: "98 orders this week",
    price: "1,850 DZD",
    pct: 79,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuA3d2SzScvwUm1TVApjeqQhAhMdTmltZw8xBK_JIeOTDc_FpHVsPkfZOZlKPQx4teSFfItTA86OJ0i8UjBqz8484sJ7WwbPJsWdvDKaJW9Dp-jctmfje8xgoAQzFpD5GKl7-dgQcEw66Hb1nrqZn3PNfhvFzrxKHsv8Hdj39gVqxTSQHSXK3OFmds8YtnLVaNsr_6ybryUd60aTgUF9-tSnSwcTvbamVHvEfKhVkoPgcB05T4R4n9fwYV9VsF33p_78jOdeP2eIS2aR",
  },
  {
    name: "Chorba Frik",
    orders: "86 orders this week",
    price: "650 DZD",
    pct: 69,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuCrOgJ639tQnpJq8SkzVEeif4tArScTaOSuUPY0idb_w1SudD4VQVDAidC-NoTTnT_HpoYzg9KD_WjpEgR7NFznhN86x00UkmwFPqyulmyQUU6HFzOI0rd0DgmgPgd6PRXqW10zrdugRXxNEpmTTAGxuLRshXPpX4EcWr7N1nhqgDOaGCva_Ww22EPBEc0XuT5N_4FfuyQrzjTURXYgjYp3MCnJS63eQ88TkygUn26UIAcTeu9aFoIGxAPlN2EsrOSiANZHiDgt5TFZ",
  },
  {
    name: "Bourak Plate (6pcs)",
    orders: "72 orders this week",
    price: "900 DZD",
    pct: 58,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuA3o-QlE3hZBU8471oOMxvEE44TdVkkXMFwN7P24lu0OfPJpg_qA_BGMSJFfio13ShxVvrGJlXzCcaYlbpO0-xdE5RVIJgRx5IQCfMQYvzTLIZO12sjCTthU44ns2lVrOfNUseHnUzarlPvIgNEjhQSMxJ75SRlIVD9-ejUV9tk7LhpU0kDyN6RvMr7caG1cn5Ck0Dg0vmPI-yQBX_SuiwF7GxYMEW3dmH3fSlGCxib9S3YfCvz8micVfxTTQDfU0PKWiIoEwhXOYcW",
  },
  {
    name: "Assorted Pastries",
    orders: "54 orders this week",
    price: "1,200 DZD",
    pct: 44,
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuC7z92V4QoMITzZeOEtMyoO97b0vJomFLsOSpN5r0hoGfj7-807zb2pTpO_nhyir_taOk1kDxjAVyiJGAZI1lU7eeMcR88sHhxMjPTgFWKeESmpq0_cbRJPNDxAMWobwPs6JKlPl1afjXLlb2uHMh_vGqC8XYJCGJzhFBBjbGSGmjBrRlYd9k7fqQ7-Y89-PqEc9YLZTPvvYnYPk_kllcqWr3ozSnInJq-Ia2LT300hVNnu7JKxG9GGryFe-zyqL_cuF0i_-aHs5Roe",
  },
];

const recentOrders = [
  { id: "#NK-8422", table: "T-04", items: "Couscous, Chorba, Bourak...", amount: "4,250 DZD", status: "In Progress", statusColor: "#ea580c", time: "12 mins ago" },
  { id: "#NK-8421", table: "T-09", items: "Tajine Zitoun, Water", amount: "2,100 DZD", status: "Ready", statusColor: "#16a34a", time: "18 mins ago" },
  { id: "#NK-8420", table: "T-01", items: "Mechoui, Salade Mechouia", amount: "6,800 DZD", status: "Served", statusColor: "#94a3b8", time: "45 mins ago" },
  { id: "#NK-8419", table: "T-07", items: "Chorba Frik, Bourak", amount: "1,100 DZD", status: "In Progress", statusColor: "#ea580c", time: "52 mins ago" },
];

const heatmapData = [
  [5, 10, 20, 30, 10],
  [10, 20, 40, 60, 20],
  [5, 10, 20, 30, 10],
  [30, 50, 80, 100, 60],
  [40, 60, 100, 100, 80],
  [20, 40, 70, 90, 50],
  [10, 20, 40, 50, 20],
  [5, 10, 30, 40, 20],
  [20, 50, 90, 100, 70],
  [50, 80, 100, 100, 90],
  [30, 50, 80, 90, 60],
  [10, 20, 40, 50, 20],
];

const timeLabels = ["12p", "2p", "4p", "6p", "8p", "10p", "12a", "2a", "4a", "6a", "8a", "10a"];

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

type ModalType = "new-order" | "scan-table" | "announce" | null;
type Order = typeof recentOrders[0];

export default function DashboardPage() {
  const [chartView, setChartView] = useState<"daily" | "weekly">("daily");
  const bars = weeklyData[chartView];
  const [modal, setModal] = useState<ModalType>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [announceText, setAnnounceText] = useState("");
  const [newOrderTable, setNewOrderTable] = useState("T-01");
  const [newOrderItems, setNewOrderItems] = useState("");
  const [orderStatuses, setOrderStatuses] = useState<Record<string, string>>(
    Object.fromEntries(recentOrders.map((o) => [o.id, o.status]))
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleNewOrder = () => {
    if (!newOrderItems.trim()) return;
    showToast(`✅ Order for ${newOrderTable} placed successfully!`);
    setModal(null);
    setNewOrderItems("");
  };

  const handleAnnounce = () => {
    if (!announceText.trim()) return;
    showToast(`📢 Announcement sent to all staff!`);
    setModal(null);
    setAnnounceText("");
  };

  const updateStatus = (orderId: string, status: string) => {
    setOrderStatuses((p) => ({ ...p, [orderId]: status }));
    showToast(`Order ${orderId} marked as ${status}`);
  };

  const quickActions = [
    { icon: "add_circle",    label: "New Order",     color: "var(--color-primary)", action: () => setModal("new-order") },
    { icon: "qr_code_scanner", label: "Scan Table",  color: "#7c3aed",             action: () => setModal("scan-table") },
    { icon: "print",         label: "Print Report",  color: "#0891b2",             action: () => window.print() },
    { icon: "campaign",      label: "Announce",       color: "#d97706",             action: () => setModal("announce") },
  ];

  const statusColors: Record<string, string> = {
    "In Progress": "#ea580c", "Ready": "#16a34a", "Served": "#94a3b8",
  };

  return (
    <div className="space-y-lg">

      {/* ── Subscription Banner ── */}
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
            <p className="font-label-md font-bold text-sm">Premium Plan — Dar Zitoun</p>
            <p className="text-xs opacity-80">Subscription expires in <b>18 days</b>. Renew to keep uninterrupted service.</p>
          </div>
        </div>
        <button
          className="px-lg py-sm rounded-full text-label-md font-bold hover:opacity-90 active:scale-95 transition-all whitespace-nowrap shadow-sm"
          style={{ backgroundColor: "var(--color-on-secondary-container)", color: "var(--color-secondary-container)" }}
        >
          Renew Now
        </button>
      </section>

      {/* ── Welcome + Stats ── */}
      <section>
        <div className="flex justify-between items-end mb-lg">
          <div>
            <h2 className="text-headline-lg" style={{ color: "var(--color-on-background)" }}>
              Welcome back, Chef! 👋
            </h2>
            <p className="text-body-md" style={{ color: "var(--color-on-surface-variant)" }}>
              Here&apos;s what&apos;s happening at Dar Zitoun today.
            </p>
          </div>
          <p className="text-label-md hidden md:block" style={{ color: "var(--color-on-surface-variant)", opacity: 0.6 }}>
            Sat, 14 June 2025
          </p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-md">

          {/* Total Orders */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: "4px solid var(--color-primary)" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>Total Orders</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(158,61,0,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>shopping_bag</span>
              </div>
            </div>
            <p className="text-headline-lg font-bold" style={{ color: "var(--color-primary)" }}>47</p>
            <p className="text-xs flex items-center gap-xs mt-xs" style={{ color: "#16a34a" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>trending_up</span>
              +12% from yesterday
            </p>
          </div>

          {/* Revenue */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: "4px solid var(--color-secondary)" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>Revenue</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(134,83,0,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-secondary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>payments</span>
              </div>
            </div>
            <p className="font-bold" style={{ fontFamily: "var(--font-geist), monospace", fontSize: "22px", color: "var(--color-on-background)" }}>
              85,500 <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>DZD</span>
            </p>
            <p className="text-xs flex items-center gap-xs mt-xs" style={{ color: "#16a34a" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>trending_up</span>
              +8.4% this week
            </p>
          </div>

          {/* Avg Order */}
          <div className="p-lg rounded-2xl transition-shadow hover:shadow-md"
            style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: "4px solid var(--color-tertiary)" }}>
            <div className="flex justify-between items-start mb-sm">
              <span className="text-label-md uppercase tracking-tight" style={{ color: "var(--color-on-surface-variant)", fontSize: "11px" }}>Avg Order</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "rgba(93,92,87,0.1)" }}>
                <span className="material-symbols-outlined" style={{ color: "var(--color-tertiary)", fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>receipt_long</span>
              </div>
            </div>
            <p className="font-bold" style={{ fontFamily: "var(--font-geist), monospace", fontSize: "22px", color: "var(--color-on-background)" }}>
              1,819 <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>DZD</span>
            </p>
            <p className="text-xs mt-xs" style={{ color: "var(--color-on-surface-variant)", opacity: 0.7 }}>Stable vs last month</p>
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
            <p className="font-bold" style={{ fontFamily: "var(--font-geist), monospace", fontSize: "22px", color: "var(--color-on-background)" }}>
              06 <span className="text-body-md font-normal" style={{ color: "var(--color-on-surface-variant)" }}>/ 14</span>
            </p>
            <div className="w-full mt-sm h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "var(--color-surface-container)" }}>
              <div className="bg-orange-500 h-full rounded-full transition-all" style={{ width: "42%" }} />
            </div>
          </div>
        </div>
      </section>

      {/* ── Quick Actions ── */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-md">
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

      {/* ── Bento Grid ── */}
      <div className="bento-grid">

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
                  {/* Value label */}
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

        {/* Customer Rating */}
        <div className="col-span-12 lg:col-span-4 p-lg rounded-2xl flex flex-col justify-between"
          style={{ background: "linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-container) 100%)", color: "var(--color-on-primary)" }}>
          <div>
            <div className="flex items-center gap-sm mb-xs">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1", fontSize: "20px" }}>star</span>
              <h3 className="text-headline-md">Customer Rating</h3>
            </div>
            <p className="text-body-md" style={{ opacity: 0.75 }}>Based on 248 recent reviews</p>
          </div>
          <div className="flex items-baseline gap-md my-lg">
            <span style={{ fontSize: "72px", fontWeight: 800, lineHeight: 1, fontFamily: "var(--font-be-vietnam)" }}>4.3</span>
            <div className="flex flex-col gap-xs">
              <div className="flex" style={{ color: "var(--color-secondary-fixed)" }}>
                {[1,2,3,4].map((s) => (
                  <span key={s} className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1", fontSize: "20px" }}>star</span>
                ))}
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>star</span>
              </div>
              <p className="text-label-md font-bold text-xs" style={{ opacity: 0.9 }}>+0.2 from last month</p>
            </div>
          </div>
          <div className="pt-md" style={{ borderTop: "1px solid rgba(255,255,255,0.2)" }}>
            <span className="material-symbols-outlined text-xs mb-xs" style={{ opacity: 0.7, fontSize: "14px" }}>format_quote</span>
            <p className="italic text-label-md" style={{ opacity: 0.9, fontSize: "13px" }}>
              &quot;The Couscous Royal was magnificent, perfectly spiced!&quot;
            </p>
            <p className="mt-sm" style={{ fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.1em", opacity: 0.6 }}>
              — Sarah K., 2 hours ago
            </p>
          </div>
        </div>

        {/* Top Ordered Items */}
        <div className="col-span-12 lg:col-span-5 p-lg rounded-2xl"
          style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          <div className="flex justify-between items-center mb-lg">
            <h3 className="text-headline-md">Most Ordered</h3>
            <span className="text-label-md px-sm py-xs rounded-full" style={{ backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface-variant)", fontSize: "11px" }}>
              This week
            </span>
          </div>
          <div className="space-y-sm">
            {topItems.map((item, idx) => (
              <div key={item.name} className="flex items-center gap-md group cursor-pointer p-sm rounded-xl transition-colors hover:bg-surface-container-low">
                <span className="font-price-display text-sm w-4 text-center flex-shrink-0"
                  style={{ color: idx === 0 ? "var(--color-primary)" : "var(--color-on-surface-variant)", opacity: idx === 0 ? 1 : 0.5 }}>
                  {idx + 1}
                </span>
                <img src={item.img} alt={item.name} className="rounded-lg object-cover flex-shrink-0" style={{ width: "44px", height: "44px" }} />
                <div className="flex-1 min-w-0">
                  <p className="font-label-md font-bold group-hover:text-primary transition-colors truncate" style={{ color: "var(--color-on-surface)", fontSize: "13px" }}>
                    {item.name}
                  </p>
                  <div className="flex items-center gap-sm mt-xs">
                    <div className="h-1 rounded-full flex-1 overflow-hidden" style={{ backgroundColor: "var(--color-surface-container)" }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${item.pct}%`, backgroundColor: "var(--color-primary)", opacity: 0.4 + idx * 0.1 }} />
                    </div>
                    <span style={{ fontSize: "11px", color: "var(--color-on-surface-variant)" }}>{item.orders.split(" ")[0]}</span>
                  </div>
                </div>
                <span className="text-price-display flex-shrink-0" style={{ color: "var(--color-primary)", fontSize: "14px" }}>{item.price}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Peak Hours Heatmap */}
        <div className="col-span-12 lg:col-span-7 p-lg rounded-2xl"
          style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          <div className="flex justify-between items-center mb-lg">
            <div>
              <h3 className="text-headline-md">Peak Hours</h3>
              <p style={{ fontSize: "12px", color: "var(--color-on-surface-variant)", opacity: 0.7 }}>Hourly traffic intensity</p>
            </div>
            <div className="flex items-center gap-xs text-xs" style={{ color: "var(--color-on-surface-variant)" }}>
              <div className="flex gap-xs items-center">
                <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: "rgba(158,61,0,0.1)" }} />
                <span>Low</span>
              </div>
              <div className="flex gap-xs items-center">
                <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: "rgba(158,61,0,0.6)" }} />
                <span>High</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-12 gap-1" style={{ height: "160px" }}>
            {heatmapData.map((col, ci) => (
              <div key={ci} className="col-span-1 flex flex-col gap-1 group">
                {col.map((opacity, ri) => (
                  <div key={ri} className="flex-1 rounded-sm transition-all group-hover:brightness-110 cursor-pointer hover:ring-1"
                    style={{
                      backgroundColor: `rgba(158,61,0,${opacity / 100})`,
                      "--tw-ring-color": "var(--color-primary)",
                    } as React.CSSProperties} />
                ))}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-sm">
            {timeLabels.map((t) => (
              <span key={t} style={{ fontSize: "9px", color: "var(--color-on-surface-variant)", opacity: 0.6, fontWeight: 600 }}>{t}</span>
            ))}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="col-span-12 p-lg rounded-2xl"
          style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          <div className="flex justify-between items-center mb-lg">
            <h3 className="text-headline-md">Recent Orders</h3>
            <Link href="/orders" className="text-label-md font-bold px-md py-xs rounded-full transition-all hover:bg-surface-container-low"
              style={{ color: "var(--color-primary)" }}>
              View All →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-label-md" style={{ color: "var(--color-on-surface-variant)", borderBottom: "1px solid var(--color-outline-variant)", fontSize: "11px" }}>
                  <th className="py-md pr-lg pb-sm uppercase tracking-wider">Order ID</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">Table</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">Items</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">Amount</th>
                  <th className="py-md px-lg pb-sm uppercase tracking-wider">Status</th>
                  <th className="py-md pl-lg pb-sm uppercase tracking-wider">Time</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((order) => (
                  <tr key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    className="transition-colors hover:bg-surface-container-low cursor-pointer group"
                    style={{ borderBottom: "1px solid var(--color-surface-container-low)" }}>
                    <td className="py-md pr-lg font-bold text-sm" style={{ color: "var(--color-primary)" }}>{order.id}</td>
                    <td className="py-md px-lg">
                      <span className="px-sm py-xs rounded-lg text-label-md font-bold text-xs"
                        style={{ backgroundColor: "var(--color-surface-container-high)", color: "var(--color-on-surface)" }}>
                        {order.table}
                      </span>
                    </td>
                    <td className="py-md px-lg text-sm" style={{ color: "var(--color-on-surface-variant)" }}>{order.items}</td>
                    <td className="py-md px-lg font-bold" style={{ fontFamily: "var(--font-geist), monospace", fontSize: "14px" }}>{order.amount}</td>
                    <td className="py-md px-lg">
                      <span className="flex items-center gap-xs text-xs font-bold uppercase">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: statusColors[orderStatuses[order.id]] ?? order.statusColor }} />
                        <span style={{ color: statusColors[orderStatuses[order.id]] ?? order.statusColor }}>{orderStatuses[order.id]}</span>
                      </span>
                    </td>
                    <td className="py-md pl-lg text-sm" style={{ color: "var(--color-on-surface-variant)" }}>{order.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* ── Toast Notification ── */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="flex items-center gap-md px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", boxShadow: "0 8px 30px rgba(158,61,0,0.4)" }}>
            {toast}
          </div>
        </div>
      )}

      {/* ── New Order Modal ── */}
      {modal === "new-order" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-md rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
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
                  {["T-01","T-02","T-03","T-04","T-05","T-06","T-07","VIP"].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Items (comma separated)</label>
                <textarea
                  value={newOrderItems}
                  onChange={(e) => setNewOrderItems(e.target.value)}
                  placeholder="Couscous Royal, Chorba, Water..."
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

      {/* ── Scan Table Modal ── */}
      {modal === "scan-table" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-sm rounded-3xl p-xl shadow-2xl text-center animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <button onClick={() => setModal(null)} className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container"
              style={{ color: "var(--color-on-surface-variant)", position: "absolute" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
            </button>
            <div className="w-20 h-20 rounded-2xl mx-auto mb-lg flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, #7c3aed, #a855f7)" }}>
              <span className="material-symbols-outlined text-white" style={{ fontSize: "40px", fontVariationSettings: "'FILL' 1" }}>qr_code_scanner</span>
            </div>
            <h2 className="text-headline-md mb-sm">Scan Table QR</h2>
            <p className="text-sm mb-xl" style={{ color: "var(--color-on-surface-variant)" }}>
              Point the camera at a table&apos;s QR code to open its session, or choose a table manually.
            </p>
            <div className="grid grid-cols-4 gap-sm mb-lg">
              {["T-01","T-02","T-03","T-04","T-05","T-06","T-07","VIP"].map((t) => (
                <button key={t} onClick={() => { showToast(`Opened session for ${t}`); setModal(null); }}
                  className="py-sm rounded-xl text-sm font-bold transition-all hover:scale-105 active:scale-95"
                  style={{ backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface)" }}>
                  {t}
                </button>
              ))}
            </div>
            <button
              onClick={() => { showToast("Camera scanner opening…"); setModal(null); }}
              className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90"
              style={{ background: "linear-gradient(135deg, #7c3aed, #a855f7)" }}>
              Open Camera Scanner
            </button>
          </div>
        </div>
      )}

      {/* ── Announce Modal ── */}
      {modal === "announce" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-md rounded-3xl p-xl shadow-2xl animate-fade-up" style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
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

      {/* ── Order Detail Slide-over ── */}
      {selectedOrder && (
        <>
          <div className="fixed inset-0 z-50" style={{ backgroundColor: "rgba(9,29,46,0.5)", backdropFilter: "blur(4px)" }}
            onClick={() => setSelectedOrder(null)} />
          <div className="fixed right-0 top-0 h-full z-50 w-full max-w-md shadow-2xl animate-slide-in overflow-y-auto"
            style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            {/* Header */}
            <div className="flex justify-between items-center p-xl" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
              <div>
                <h2 className="text-headline-md font-bold" style={{ color: "var(--color-primary)" }}>{selectedOrder.id}</h2>
                <p className="text-sm" style={{ color: "var(--color-on-surface-variant)" }}>{selectedOrder.time}</p>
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
                  <p className="font-bold text-lg">{selectedOrder.table}</p>
                </div>
                <div className="p-md rounded-2xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Amount</p>
                  <p className="font-bold text-lg" style={{ fontFamily: "var(--font-geist), monospace", color: "var(--color-primary)" }}>{selectedOrder.amount}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>Items</p>
                <p className="text-sm leading-relaxed" style={{ color: "var(--color-on-surface)" }}>{selectedOrder.items}</p>
              </div>
              {/* Status update */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>Update Status</p>
                <div className="grid grid-cols-3 gap-sm">
                  {["In Progress", "Ready", "Served"].map((s) => {
                    const current = orderStatuses[selectedOrder.id];
                    const col = statusColors[s];
                    return (
                      <button key={s}
                        onClick={() => updateStatus(selectedOrder.id, s)}
                        className="py-sm rounded-xl text-xs font-bold uppercase tracking-wider transition-all active:scale-95 border-2"
                        style={current === s ? {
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
                <button onClick={() => { showToast(`Receipt printed for ${selectedOrder.id}`); }}
                  className="flex-1 py-md rounded-2xl font-bold text-sm transition-all hover:bg-surface-container border flex items-center justify-center gap-xs"
                  style={{ borderColor: "var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>receipt_long</span>
                  Print Receipt
                </button>
                <button onClick={() => { updateStatus(selectedOrder.id, "Served"); setSelectedOrder(null); }}
                  className="flex-1 py-md rounded-2xl font-bold text-white text-sm transition-all hover:opacity-90 active:scale-95 flex items-center justify-center gap-xs"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                  Mark Served
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
