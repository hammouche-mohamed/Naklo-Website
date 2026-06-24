"use client";

import { useState } from "react";

const allHistory = [
  { id: "#8210", date: "Today", time: "20:15", table: "05",       status: "Completed", total: "2,100 DZD", payment: "Card" },
  { id: "#8209", date: "Today", time: "19:45", table: "12",       status: "Completed", total: "4,500 DZD", payment: "Cash" },
  { id: "#8208", date: "Today", time: "19:30", table: "Takeaway", status: "Refunded",  total: "1,200 DZD", payment: "Card" },
  { id: "#8207", date: "Today", time: "19:15", table: "VIP",      status: "Completed", total: "12,500 DZD",payment: "Card" },
  { id: "#8206", date: "Today", time: "18:50", table: "02",       status: "Cancelled", total: "0 DZD",     payment: "None" },
  { id: "#8101", date: "Yesterday", time: "21:10", table: "03",   status: "Completed", total: "3,200 DZD", payment: "Cash" },
  { id: "#8100", date: "Yesterday", time: "20:00", table: "07",   status: "Completed", total: "1,800 DZD", payment: "Card" },
];

const DATE_FILTERS = ["All Time", "Today", "Yesterday", "Last 7 Days"];
const STATUS_FILTERS = ["All", "Completed", "Refunded", "Cancelled"];

export default function HistoryPage() {
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("All Time");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showDateMenu, setShowDateMenu] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const filtered = allHistory.filter((o) => {
    const matchSearch = o.id.includes(search) || o.table.toLowerCase().includes(search.toLowerCase());
    const matchDate = dateFilter === "All Time" || o.date === dateFilter;
    const matchStatus = statusFilter === "All" || o.status === statusFilter;
    return matchSearch && matchDate && matchStatus;
  });

  const handleExport = () => {
    const csv = ["Order ID,Date,Time,Table,Status,Total,Payment",
      ...filtered.map((o) => `${o.id},${o.date},${o.time},${o.table},${o.status},${o.total},${o.payment}`)
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "order_history.csv"; a.click();
    showToast("✅ CSV exported successfully!");
  };

  const statusStyle: Record<string, string> = {
    Completed: "bg-green-100 text-green-800 border-green-200",
    Refunded:  "bg-amber-100 text-amber-800 border-amber-200",
    Cancelled: "bg-red-100 text-red-800 border-red-200",
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-xl">
        <div>
          <h1 className="text-display-sm font-bold text-on-background">Order History</h1>
          <p className="text-body-md mt-xs text-on-surface-variant">Full history of past orders, transactions, and refunds.</p>
        </div>
        <button
          onClick={handleExport}
          className="px-lg py-sm rounded-xl font-bold transition-all hover:bg-surface-container-high border border-outline-variant flex items-center gap-sm">
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>download</span>
          Export CSV
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between mb-lg">
        <div className="relative w-[300px]">
          <span className="material-symbols-outlined absolute left-sm top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
          <input type="text" placeholder="Search by Order ID or Table..."
            value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-[40px] pr-md py-sm rounded-xl bg-surface-container-lowest border border-outline-variant focus:outline-none focus:border-primary transition-colors" />
        </div>
        <div className="flex gap-sm">
          {/* Date filter dropdown */}
          <div className="relative">
            <button
              onClick={() => { setShowDateMenu(!showDateMenu); setShowStatusMenu(false); }}
              className="px-md py-sm rounded-xl bg-surface-container-lowest border border-outline-variant flex items-center gap-xs font-bold text-sm">
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>calendar_month</span>
              {dateFilter}
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>expand_more</span>
            </button>
            {showDateMenu && (
              <div className="absolute right-0 top-full mt-xs rounded-2xl shadow-xl z-20 overflow-hidden border border-outline-variant"
                style={{ backgroundColor: "var(--color-surface-container-lowest)", minWidth: "160px" }}>
                {DATE_FILTERS.map((f) => (
                  <button key={f} onClick={() => { setDateFilter(f); setShowDateMenu(false); }}
                    className="w-full text-left px-md py-sm text-sm font-bold hover:bg-surface-container transition-colors"
                    style={{ color: dateFilter === f ? "var(--color-primary)" : "var(--color-on-surface)" }}>
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
          {/* Status filter dropdown */}
          <div className="relative">
            <button
              onClick={() => { setShowStatusMenu(!showStatusMenu); setShowDateMenu(false); }}
              className="px-md py-sm rounded-xl bg-surface-container-lowest border border-outline-variant flex items-center gap-xs font-bold text-sm">
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>filter_list</span>
              {statusFilter}
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>expand_more</span>
            </button>
            {showStatusMenu && (
              <div className="absolute right-0 top-full mt-xs rounded-2xl shadow-xl z-20 overflow-hidden border border-outline-variant"
                style={{ backgroundColor: "var(--color-surface-container-lowest)", minWidth: "140px" }}>
                {STATUS_FILTERS.map((f) => (
                  <button key={f} onClick={() => { setStatusFilter(f); setShowStatusMenu(false); }}
                    className="w-full text-left px-md py-sm text-sm font-bold hover:bg-surface-container transition-colors"
                    style={{ color: statusFilter === f ? "var(--color-primary)" : "var(--color-on-surface)" }}>
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Summary chips */}
      <div className="flex gap-sm mb-lg">
        {[
          { label: "Total Revenue", value: `${filtered.filter(o => o.status === "Completed").reduce((a, o) => a + parseInt(o.total.replace(/[^0-9]/g,"")), 0).toLocaleString()} DZD`, color: "var(--color-primary)" },
          { label: "Orders", value: filtered.length.toString(), color: "var(--color-on-surface)" },
          { label: "Refunds", value: filtered.filter(o => o.status === "Refunded").length.toString(), color: "#d97706" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-sm px-md py-sm rounded-xl text-sm font-bold"
            style={{ backgroundColor: "var(--color-surface-container)", color: s.color }}>
            {s.label}: {s.value}
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="flex-1 bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <div className="grid grid-cols-6 gap-md p-md bg-surface-container font-label-md font-bold text-on-surface-variant uppercase tracking-wider"
          style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
          <div className="col-span-1">Order ID</div>
          <div className="col-span-1">Date & Time</div>
          <div className="col-span-1">Table</div>
          <div className="col-span-1">Status</div>
          <div className="col-span-1">Total</div>
          <div className="col-span-1 text-right">Payment</div>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {filtered.map((order, idx) => (
            <div key={order.id}
              className="grid grid-cols-6 gap-md p-md items-center transition-colors hover:bg-surface-container-low"
              style={{ borderBottom: idx < filtered.length - 1 ? "1px solid var(--color-outline-variant)" : "none" }}>
              <div className="col-span-1 font-bold text-primary">{order.id}</div>
              <div className="col-span-1 text-sm">{order.date} {order.time}</div>
              <div className="col-span-1 font-bold">{order.table}</div>
              <div className="col-span-1">
                <span className={`px-sm py-[2px] rounded-full text-xs font-bold border ${statusStyle[order.status] ?? ""}`}>
                  {order.status}
                </span>
              </div>
              <div className="col-span-1 font-price-display font-bold">{order.total}</div>
              <div className="col-span-1 flex justify-end items-center gap-xs text-sm font-bold">
                <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: "16px" }}>
                  {order.payment === "Card" ? "credit_card" : order.payment === "Cash" ? "payments" : "cancel"}
                </span>
                {order.payment}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-2xl text-on-surface-variant">
              <span className="material-symbols-outlined mb-md" style={{ fontSize: "48px" }}>search_off</span>
              <p className="font-bold">No orders match your filters</p>
            </div>
          )}
        </div>
      </div>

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
