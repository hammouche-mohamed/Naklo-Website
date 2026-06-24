"use client";

import Link from "next/link";
import { useState } from "react";

const restaurants = [
  { id: "r1", name: "Dar Zitoun",       city: "Algiers", plan: "Pro",        status: "active",   revenue: "124,500", since: "Jan 2025", tables: 14 },
  { id: "r2", name: "Le Bosphore",      city: "Oran",    plan: "Free",       status: "active",   revenue: "0",       since: "Mar 2025", tables: 2  },
  { id: "r3", name: "Atlas Grill",      city: "Annaba",  plan: "Enterprise", status: "active",   revenue: "540,200", since: "Nov 2024", tables: 32 },
  { id: "r4", name: "Café Casbah",      city: "Algiers", plan: "Pro",        status: "suspended",revenue: "78,300",  since: "Feb 2025", tables: 8  },
  { id: "r5", name: "La Méditerranée",  city: "Blida",   plan: "Pro",        status: "active",   revenue: "231,000", since: "Dec 2024", tables: 20 },
  { id: "r6", name: "Palais Nour",      city: "Sétif",   plan: "Free",       status: "trial",    revenue: "0",       since: "Jun 2026", tables: 2  },
];

type Restaurant = typeof restaurants[0];

const PLAN_COLORS: Record<string, { bg: string; color: string }> = {
  Free:       { bg: "rgba(100,116,139,0.1)",  color: "#64748b" },
  Pro:        { bg: "rgba(158,61,0,0.08)",     color: "var(--color-primary)" },
  Enterprise: { bg: "rgba(124,58,237,0.1)",   color: "#7c3aed" },
};
const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  active:    { bg: "rgba(22,163,74,0.1)",    color: "#16a34a" },
  suspended: { bg: "rgba(186,26,26,0.1)",    color: "var(--color-error)" },
  trial:     { bg: "rgba(234,88,12,0.1)",    color: "#ea580c" },
};

const navItems = [
  { icon: "dashboard",          label: "Overview",     section: "overview" },
  { icon: "storefront",         label: "Restaurants",  section: "restaurants" },
  { icon: "payments",           label: "Revenue",      section: "revenue" },
  { icon: "monitor_heart",      label: "System Health",section: "health" },
];

export default function AdminPanelPage() {
  const [section, setSection] = useState("overview");
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("All");
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  const filtered = restaurants.filter((r) => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase()) || r.city.toLowerCase().includes(search.toLowerCase());
    const matchPlan = planFilter === "All" || r.plan === planFilter;
    return matchSearch && matchPlan;
  });

  const handleSuspend = (id: string) => {
    showToast("Restaurant suspended. They have been notified.");
    setSelectedRestaurant(null);
  };

  const handleActivate = (id: string) => {
    showToast("Restaurant reactivated successfully!");
    setSelectedRestaurant(null);
  };

  const handleUpgradePlan = (name: string) => {
    showToast(`Plan upgrade initiated for ${name}.`);
    setSelectedRestaurant(null);
  };

  const totalRevenue = restaurants.reduce((a, r) => a + parseInt(r.revenue.replace(/,/g, "") || "0"), 0);
  const activeCount = restaurants.filter((r) => r.status === "active").length;
  const proCount = restaurants.filter((r) => r.plan === "Pro" || r.plan === "Enterprise").length;

  return (
    <div className="min-h-screen flex font-body-md" style={{ backgroundColor: "var(--color-background)" }}>

      {/* ── Sidebar ── */}
      <aside className="fixed left-0 top-0 h-full w-[240px] flex flex-col z-40"
        style={{ backgroundColor: "var(--color-surface-container-lowest)", borderRight: "1px solid var(--color-outline-variant)" }}>
        {/* Logo */}
        <div className="flex items-center gap-sm px-lg py-[22px]" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span className="material-symbols-outlined text-white" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
          </div>
          <div>
            <p className="font-bold text-sm" style={{ color: "var(--color-primary)" }}>Naklo</p>
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-on-surface-variant)" }}>Admin Panel</p>
          </div>
        </div>

        <nav className="flex-1 p-md space-y-xs">
          {navItems.map((item) => (
            <button key={item.section} onClick={() => setSection(item.section)}
              className="w-full flex items-center gap-md px-md py-sm rounded-xl text-left font-bold text-sm transition-all"
              style={section === item.section ? {
                backgroundColor: "rgba(158,61,0,0.08)", color: "var(--color-primary)",
              } : { color: "var(--color-on-surface-variant)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "20px", fontVariationSettings: section === item.section ? "'FILL' 1" : "'FILL' 0" }}>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
          <Link href="/"
            className="w-full flex items-center gap-md px-md py-sm rounded-xl text-left font-bold text-sm transition-colors hover:bg-surface-container"
            style={{ color: "var(--color-on-surface-variant)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>logout</span>
            Back to Landing
          </Link>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main className="flex-1 min-h-screen overflow-y-auto" style={{ marginLeft: "240px" }}>
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between px-xl py-lg"
          style={{ backgroundColor: "var(--color-background)", borderBottom: "1px solid var(--color-outline-variant)" }}>
          <div>
            <h1 className="font-bold text-xl">{navItems.find((n) => n.section === section)?.label}</h1>
            <p className="text-sm" style={{ color: "var(--color-on-surface-variant)" }}>Naklo platform control center</p>
          </div>
          <div className="flex items-center gap-md">
            <div className="flex items-center gap-xs px-sm py-xs rounded-full text-xs font-bold"
              style={{ backgroundColor: "rgba(22,163,74,0.1)", color: "#16a34a" }}>
              <span className="w-2 h-2 rounded-full bg-green-500" />
              System Online
            </div>
            <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-white text-sm"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              NA
            </div>
          </div>
        </header>

        <div className="p-xl">

          {/* ── Overview Section ── */}
          {section === "overview" && (
            <div className="space-y-xl">
              {/* KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-lg">
                {[
                  { icon: "storefront",     label: "Total Restaurants",  value: restaurants.length.toString(),         color: "var(--color-primary)" },
                  { icon: "check_circle",   label: "Active Restaurants",  value: activeCount.toString(),                color: "#16a34a" },
                  { icon: "payments",       label: "Platform Revenue",    value: `${totalRevenue.toLocaleString()} DZD`, color: "#7c3aed" },
                  { icon: "star",           label: "Paid Plans",          value: `${proCount} / ${restaurants.length}`, color: "#d97706" },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-lg rounded-3xl border border-outline-variant"
                    style={{ backgroundColor: "var(--color-surface-container-lowest)", boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}>
                    <div className="flex items-center gap-sm mb-md">
                      <span className="material-symbols-outlined" style={{ fontSize: "20px", color: kpi.color, fontVariationSettings: "'FILL' 1" }}>{kpi.icon}</span>
                      <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{kpi.label}</span>
                    </div>
                    <p className="font-bold text-2xl">{kpi.value}</p>
                  </div>
                ))}
              </div>

              {/* Recent signups */}
              <div className="rounded-3xl border border-outline-variant p-xl"
                style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
                <div className="flex justify-between items-center mb-lg">
                  <h2 className="font-bold text-lg">Recent Restaurant Signups</h2>
                  <button onClick={() => setSection("restaurants")} className="text-sm font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
                    View All →
                  </button>
                </div>
                <div className="space-y-sm">
                  {restaurants.slice(0, 4).map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-md rounded-2xl hover:bg-surface-container transition-colors cursor-pointer"
                      onClick={() => { setSelectedRestaurant(r); setSection("restaurants"); }}>
                      <div className="flex items-center gap-md">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white text-sm"
                          style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                          {r.name[0]}
                        </div>
                        <div>
                          <p className="font-bold text-sm">{r.name}</p>
                          <p className="text-xs text-on-surface-variant">{r.city} · Since {r.since}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-sm">
                        <span className="px-sm py-[2px] rounded-full text-xs font-bold"
                          style={{ backgroundColor: PLAN_COLORS[r.plan]?.bg, color: PLAN_COLORS[r.plan]?.color }}>
                          {r.plan}
                        </span>
                        <span className="px-sm py-[2px] rounded-full text-xs font-bold capitalize"
                          style={{ backgroundColor: STATUS_COLORS[r.status]?.bg, color: STATUS_COLORS[r.status]?.color }}>
                          {r.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Restaurants Section ── */}
          {section === "restaurants" && (
            <div>
              <div className="flex gap-md mb-lg">
                <div className="relative flex-1">
                  <span className="material-symbols-outlined absolute left-md top-1/2 -translate-y-1/2 text-on-surface-variant" style={{ fontSize: "18px" }}>search</span>
                  <input type="text" placeholder="Search restaurants or city…" value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-xl text-sm focus:outline-none"
                    style={{ padding: "12px 16px 12px 44px", backgroundColor: "var(--color-surface-container-lowest)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
                </div>
                <div className="flex gap-sm">
                  {["All", "Free", "Pro", "Enterprise"].map((p) => (
                    <button key={p} onClick={() => setPlanFilter(p)}
                      className="px-md py-sm rounded-xl font-bold text-sm border transition-all"
                      style={planFilter === p ? {
                        backgroundColor: "var(--color-primary)", color: "white", borderColor: "var(--color-primary)",
                      } : { backgroundColor: "var(--color-surface-container)", borderColor: "var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-outline-variant overflow-hidden"
                style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
                <div className="grid grid-cols-7 gap-md p-md bg-surface-container font-label-md font-bold text-on-surface-variant uppercase tracking-wider text-xs"
                  style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
                  <div className="col-span-2">Restaurant</div>
                  <div>City</div>
                  <div>Plan</div>
                  <div>Status</div>
                  <div>Revenue</div>
                  <div className="text-right">Actions</div>
                </div>
                <div>
                  {filtered.map((r, idx) => (
                    <div key={r.id} className="grid grid-cols-7 gap-md p-md items-center transition-colors hover:bg-surface-container-low"
                      style={{ borderBottom: idx < filtered.length - 1 ? "1px solid var(--color-outline-variant)" : "none" }}>
                      <div className="col-span-2 flex items-center gap-sm">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-xs flex-shrink-0"
                          style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                          {r.name[0]}
                        </div>
                        <div>
                          <p className="font-bold text-sm">{r.name}</p>
                          <p className="text-xs text-on-surface-variant">{r.tables} tables</p>
                        </div>
                      </div>
                      <div className="text-sm">{r.city}</div>
                      <div>
                        <span className="px-sm py-[2px] rounded-full text-xs font-bold"
                          style={{ backgroundColor: PLAN_COLORS[r.plan]?.bg, color: PLAN_COLORS[r.plan]?.color }}>
                          {r.plan}
                        </span>
                      </div>
                      <div>
                        <span className="px-sm py-[2px] rounded-full text-xs font-bold capitalize"
                          style={{ backgroundColor: STATUS_COLORS[r.status]?.bg, color: STATUS_COLORS[r.status]?.color }}>
                          {r.status}
                        </span>
                      </div>
                      <div className="font-bold text-sm" style={{ color: "var(--color-primary)" }}>{r.revenue} DZD</div>
                      <div className="flex justify-end gap-xs">
                        <button title="View Details" onClick={() => setSelectedRestaurant(r)}
                          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container-high transition-colors text-on-surface-variant">
                          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>more_vert</span>
                        </button>
                      </div>
                    </div>
                  ))}
                  {filtered.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-2xl text-on-surface-variant">
                      <span className="material-symbols-outlined mb-md" style={{ fontSize: "48px" }}>search_off</span>
                      <p className="font-bold">No restaurants match your filters</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── Revenue Section ── */}
          {section === "revenue" && (
            <div className="space-y-xl">
              <div className="grid grid-cols-3 gap-lg">
                {[
                  { label: "Monthly Recurring Revenue", value: `${(proCount * 4900).toLocaleString()} DZD`, icon: "trending_up", color: "#16a34a" },
                  { label: "Total Platform Revenue",    value: `${totalRevenue.toLocaleString()} DZD`,      icon: "payments",   color: "var(--color-primary)" },
                  { label: "Churn Rate (30d)",          value: "0%",                                         icon: "person_remove", color: "#d97706" },
                ].map((s) => (
                  <div key={s.label} className="p-xl rounded-3xl border border-outline-variant"
                    style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
                    <div className="flex items-center gap-sm mb-md">
                      <span className="material-symbols-outlined" style={{ fontSize: "20px", color: s.color, fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                      <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{s.label}</span>
                    </div>
                    <p className="font-bold text-2xl">{s.value}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-3xl border border-outline-variant p-xl"
                style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
                <h2 className="font-bold text-lg mb-lg">Revenue by Restaurant</h2>
                <div className="space-y-md">
                  {[...restaurants].sort((a, b) => parseInt(b.revenue.replace(/,/g, "")) - parseInt(a.revenue.replace(/,/g, ""))).map((r) => {
                    const pct = totalRevenue > 0 ? (parseInt(r.revenue.replace(/,/g, "") || "0") / totalRevenue) * 100 : 0;
                    return (
                      <div key={r.id}>
                        <div className="flex justify-between text-sm font-bold mb-xs">
                          <span>{r.name}</span>
                          <span style={{ color: "var(--color-primary)" }}>{r.revenue} DZD</span>
                        </div>
                        <div className="w-full h-2 rounded-full" style={{ backgroundColor: "var(--color-surface-container)" }}>
                          <div className="h-2 rounded-full transition-all" style={{ width: `${pct}%`, background: "linear-gradient(90deg, var(--color-primary), var(--color-primary-container))" }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── System Health Section ── */}
          {section === "health" && (
            <div className="space-y-xl">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-lg">
                {[
                  { label: "API Uptime",     value: "99.98%", icon: "cloud_done",    color: "#16a34a", status: "Healthy" },
                  { label: "DB Latency",     value: "12ms",   icon: "speed",         color: "#16a34a", status: "Good" },
                  { label: "Active Sessions",value: "43",     icon: "wifi",          color: "var(--color-primary)", status: "Normal" },
                  { label: "Error Rate",     value: "0.02%",  icon: "error",         color: "#d97706", status: "Low" },
                ].map((s) => (
                  <div key={s.label} className="p-lg rounded-3xl border border-outline-variant"
                    style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
                    <span className="material-symbols-outlined mb-md block" style={{ fontSize: "28px", color: s.color, fontVariationSettings: "'FILL' 1" }}>{s.icon}</span>
                    <p className="font-bold text-2xl">{s.value}</p>
                    <p className="text-xs text-on-surface-variant mt-xs">{s.label}</p>
                    <span className="text-xs font-bold mt-sm inline-block px-sm py-[2px] rounded-full"
                      style={{ backgroundColor: `${s.color}15`, color: s.color }}>{s.status}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-3xl border border-outline-variant p-xl"
                style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
                <h2 className="font-bold text-lg mb-lg">System Log (Recent)</h2>
                <div className="space-y-sm font-mono text-sm">
                  {[
                    { time: "11:42:01", type: "info",  msg: "Order #8842 created — Dar Zitoun" },
                    { time: "11:41:55", type: "info",  msg: "NFC scan on table T-14 — Dar Zitoun" },
                    { time: "11:40:12", type: "warn",  msg: "Slow query detected (320ms) on /api/menu" },
                    { time: "11:38:44", type: "info",  msg: "New restaurant signup — Palais Nour, Sétif" },
                    { time: "11:35:00", type: "info",  msg: "Cron job: daily-summary emails sent (5 restaurants)" },
                    { time: "11:30:01", type: "error", msg: "Failed payment webhook from Dahabia — retrying" },
                  ].map((log, i) => (
                    <div key={i} className="flex gap-md p-sm rounded-xl"
                      style={{ backgroundColor: log.type === "error" ? "rgba(186,26,26,0.06)" : log.type === "warn" ? "rgba(217,119,6,0.06)" : "var(--color-surface-container)" }}>
                      <span className="text-on-surface-variant opacity-50 flex-shrink-0">{log.time}</span>
                      <span className="font-bold uppercase tracking-widest text-[10px] w-12 flex-shrink-0"
                        style={{ color: log.type === "error" ? "var(--color-error)" : log.type === "warn" ? "#d97706" : "#16a34a" }}>
                        {log.type}
                      </span>
                      <span style={{ color: "var(--color-on-surface)" }}>{log.msg}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Restaurant Detail Panel ── */}
      {selectedRestaurant && (
        <>
          <div className="fixed inset-0 z-50" style={{ backgroundColor: "rgba(9,29,46,0.5)", backdropFilter: "blur(4px)" }}
            onClick={() => setSelectedRestaurant(null)} />
          <div className="fixed right-0 top-0 h-full z-50 w-full max-w-md shadow-2xl overflow-y-auto"
            style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center p-xl" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
              <div className="flex items-center gap-md">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-white"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                  {selectedRestaurant.name[0]}
                </div>
                <div>
                  <h2 className="font-bold text-lg">{selectedRestaurant.name}</h2>
                  <p className="text-sm text-on-surface-variant">{selectedRestaurant.city} · Since {selectedRestaurant.since}</p>
                </div>
              </div>
              <button onClick={() => setSelectedRestaurant(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-container"
                style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "22px" }}>close</span>
              </button>
            </div>
            <div className="p-xl space-y-lg">
              <div className="grid grid-cols-2 gap-md">
                {[
                  { label: "Plan",    value: selectedRestaurant.plan,    color: PLAN_COLORS[selectedRestaurant.plan]?.color },
                  { label: "Status",  value: selectedRestaurant.status,  color: STATUS_COLORS[selectedRestaurant.status]?.color },
                  { label: "Tables",  value: `${selectedRestaurant.tables}`, color: "var(--color-on-surface)" },
                  { label: "Revenue", value: `${selectedRestaurant.revenue} DZD`, color: "var(--color-primary)" },
                ].map((s) => (
                  <div key={s.label} className="p-md rounded-2xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
                    <p className="text-xs font-bold uppercase tracking-wider mb-xs text-on-surface-variant">{s.label}</p>
                    <p className="font-bold capitalize" style={{ color: s.color }}>{s.value}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-sm" style={{ borderTop: "1px solid var(--color-outline-variant)", paddingTop: "1.5rem" }}>
                <button onClick={() => handleUpgradePlan(selectedRestaurant.name)}
                  className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-surface-container transition-colors text-left">
                  <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#7c3aed" }}>upgrade</span>
                  <span className="font-bold">Upgrade Plan</span>
                </button>
                <button onClick={() => showToast(`Email sent to ${selectedRestaurant.name}`)}
                  className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-surface-container transition-colors text-left">
                  <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#0891b2" }}>mail</span>
                  <span className="font-bold">Send Email</span>
                </button>
                {selectedRestaurant.status === "active" ? (
                  <button onClick={() => handleSuspend(selectedRestaurant.id)}
                    className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-red-50 transition-colors text-left">
                    <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "var(--color-error)" }}>block</span>
                    <span className="font-bold" style={{ color: "var(--color-error)" }}>Suspend Restaurant</span>
                  </button>
                ) : (
                  <button onClick={() => handleActivate(selectedRestaurant.id)}
                    className="w-full flex items-center gap-md px-md py-sm rounded-xl hover:bg-green-50 transition-colors text-left">
                    <span className="material-symbols-outlined" style={{ fontSize: "20px", color: "#16a34a" }}>check_circle</span>
                    <span className="font-bold" style={{ color: "#16a34a" }}>Reactivate</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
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
