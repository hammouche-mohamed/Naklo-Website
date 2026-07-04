"use client";

import { useState } from "react";

const mockLiveOrders = [
  { id: "#8842", table: "14", items: 6, status: "new",       total: "4,500 DZD", time: "2 min ago" },
  { id: "#8839", table: "05", items: 2, status: "preparing", total: "1,350 DZD", time: "12 min ago" },
  { id: "#8835", table: "21", items: 4, status: "ready",     total: "2,800 DZD", time: "27 min ago" },
  { id: "#8831", table: "08", items: 4, status: "delayed",   total: "5,200 DZD", time: "42 min ago" },
  { id: "#8829", table: "Takeaway", items: 1, status: "preparing", total: "450 DZD", time: "47 min ago" },
];

type Order = typeof mockLiveOrders[0];

const STATUS_NEXT: Record<string, string> = {
  new: "preparing", preparing: "ready", ready: "completed", delayed: "preparing",
};

export default function LiveOrdersPage() {
  const [filter, setFilter] = useState("all");
  const [orders, setOrders] = useState(mockLiveOrders);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualTable, setManualTable] = useState("T-01");
  const [manualItems, setManualItems] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const advanceStatus = (id: string) => {
    setOrders((prev) =>
      prev.map((o) => o.id === id ? { ...o, status: STATUS_NEXT[o.status] ?? o.status } : o)
    );
    showToast(`Order ${id} status updated`);
  };

  const handleManualOrder = () => {
    if (!manualItems.trim()) return;
    const newOrder: Order = {
      id: `#${Math.floor(8900 + Math.random() * 99)}`,
      table: manualTable,
      items: manualItems.split(",").length,
      status: "new",
      total: "— DZD",
      time: "Just now",
    };
    setOrders((p) => [newOrder, ...p]);
    showToast(`✅ Manual order for ${manualTable} placed!`);
    setShowManualModal(false);
    setManualItems("");
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      new: "bg-amber-100 text-amber-800 border-amber-200",
      preparing: "bg-blue-100 text-blue-800 border-blue-200",
      ready: "bg-green-100 text-green-800 border-green-200",
      delayed: "bg-red-100 text-red-800 border-red-200",
      completed: "bg-slate-100 text-slate-600 border-slate-200",
    };
    return (
      <span className={`px-sm py-[2px] rounded-full text-xs font-bold border capitalize ${styles[status] ?? ""} ${status === "delayed" ? "animate-pulse" : ""}`}>
        {status}
      </span>
    );
  };

  const filtered = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-between items-center mb-xl">
        <div>
          <h1 className="text-display-sm font-bold text-on-background">Live Orders</h1>
          <p className="text-body-md mt-xs text-on-surface-variant">Monitor and manage active restaurant orders.</p>
        </div>
        <button
          onClick={() => setShowManualModal(true)}
          className="px-lg py-sm rounded-xl font-bold text-white transition-all hover:opacity-90 active:scale-95 shadow-md flex items-center gap-sm"
          style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
          Manual Order
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-sm mb-lg">
        {["all", "new", "preparing", "ready", "delayed", "completed"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="px-md py-xs rounded-full font-label-md font-bold capitalize transition-all"
            style={{
              backgroundColor: filter === f ? "var(--color-primary)" : "var(--color-surface-container)",
              color: filter === f ? "white" : "var(--color-on-surface)",
            }}>
            {f}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="flex-1 bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <div className="grid grid-cols-6 gap-md p-md bg-surface-container font-label-md font-bold text-on-surface-variant uppercase tracking-wider"
          style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
          <div className="col-span-1">Order ID</div>
          <div className="col-span-1">Table</div>
          <div className="col-span-1">Status</div>
          <div className="col-span-1">Total</div>
          <div className="col-span-1">Time</div>
          <div className="col-span-1 text-right">Actions</div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {filtered.map((order, idx) => (
            <div key={order.id}
              className="grid grid-cols-6 gap-md p-md items-center transition-colors hover:bg-surface-container-low"
              style={{ borderBottom: idx < filtered.length - 1 ? "1px solid var(--color-outline-variant)" : "none" }}>
              <div className="col-span-1 font-bold" style={{ color: "var(--color-primary)" }}>{order.id}</div>
              <div className="col-span-1 flex items-center gap-xs">
                <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: "16px" }}>
                  {order.table === "Takeaway" ? "takeout_dining" : "table_restaurant"}
                </span>
                <span className="font-bold">{order.table}</span>
              </div>
              <div className="col-span-1">{getStatusBadge(order.status)}</div>
              <div className="col-span-1 font-price-display font-bold text-primary">{order.total}</div>
              <div className="col-span-1 text-sm text-on-surface-variant">{order.time}</div>
              <div className="col-span-1 flex justify-end gap-sm">
                <button
                  title="View Receipt"
                  onClick={() => setSelectedOrder(order)}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container-high transition-colors text-on-surface-variant">
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>receipt_long</span>
                </button>
                {order.status !== "completed" && (
                  <button
                    title="Advance Status"
                    onClick={() => advanceStatus(order.id)}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container-high transition-colors text-primary">
                    <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
                  </button>
                )}
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-2xl text-on-surface-variant">
              <span className="material-symbols-outlined mb-md" style={{ fontSize: "48px" }}>inbox</span>
              <p className="font-bold">No {filter === "all" ? "" : filter} orders</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Toast ── */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", boxShadow: "0 8px 30px rgba(158,61,0,0.4)" }}>
            {toast}
          </div>
        </div>
      )}

      {/* ── Manual Order Modal ── */}
      {showManualModal && (
        <div className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-md"
          style={{ backgroundColor: "rgba(9,29,46,0.6)", backdropFilter: "blur(4px)" }}>
          <div className="w-[448px] max-w-[90vw] rounded-3xl p-xl shadow-2xl animate-fade-up"
            style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center mb-lg">
              <h2 className="text-headline-md">New Manual Order</h2>
              <button onClick={() => setShowManualModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container"
                style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="space-y-md">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Table</label>
                <select value={manualTable} onChange={(e) => setManualTable(e.target.value)}
                  className="w-full rounded-xl text-sm focus:outline-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                  {["T-01","T-02","T-03","T-04","T-05","T-06","T-07","VIP","Takeaway"].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wider block mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Items (comma separated)</label>
                <textarea value={manualItems} onChange={(e) => setManualItems(e.target.value)}
                  placeholder="Couscous Royal, Chorba, Mint Tea..." rows={3}
                  className="w-full rounded-xl text-sm focus:outline-none resize-none"
                  style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-low)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }} />
              </div>
              <button onClick={handleManualOrder}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                Place Order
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
          <div className="fixed right-0 top-0 h-full z-50 w-full max-w-md shadow-2xl overflow-y-auto"
            style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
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
            <div className="p-xl space-y-lg">
              <div className="grid grid-cols-2 gap-md">
                <div className="p-md rounded-2xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Table</p>
                  <p className="font-bold text-lg">{selectedOrder.table}</p>
                </div>
                <div className="p-md rounded-2xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>Amount</p>
                  <p className="font-bold text-lg" style={{ color: "var(--color-primary)" }}>{selectedOrder.total}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>Status</p>
                {getStatusBadge(selectedOrder.status)}
              </div>
              <div className="flex gap-sm pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <button onClick={() => { showToast(`Receipt printed for ${selectedOrder.id}`); }}
                  className="flex-1 py-md rounded-2xl font-bold text-sm transition-all hover:bg-surface-container border flex items-center justify-center gap-xs"
                  style={{ borderColor: "var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>print</span>
                  Print Receipt
                </button>
                {selectedOrder.status !== "completed" && (
                  <button onClick={() => { advanceStatus(selectedOrder.id); setSelectedOrder(null); }}
                    className="flex-1 py-md rounded-2xl font-bold text-white text-sm transition-all hover:opacity-90 active:scale-95 flex items-center justify-center gap-xs"
                    style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>arrow_forward</span>
                    Advance Status
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
