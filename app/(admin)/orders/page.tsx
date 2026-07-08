"use client";

import { useEffect, useState, useCallback } from "react";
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

/** Returns a live "Xm Ys ago" string from a createdAt ISO string */
function useElapsedTime(createdAt: string) {
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    const update = () => {
      const diffMs = Date.now() - new Date(createdAt).getTime();
      const totalSeconds = Math.floor(diffMs / 1000);
      const mins = Math.floor(totalSeconds / 60);
      const secs = totalSeconds % 60;
      if (mins === 0) setElapsed(`${secs}s`);
      else setElapsed(`${mins}m ${secs}s`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [createdAt]);

  return elapsed;
}

/** Row component so each row has its own live timer */
function OrderRow({
  order,
  idx,
  total,
  lang,
  rtl,
  onSelect,
  onReceipt,
  getStatusBadge,
  tFn,
}: {
  order: Order;
  idx: number;
  total: number;
  lang: string;
  rtl: boolean;
  onSelect: (o: Order) => void;
  onReceipt: (id: string) => void;
  getStatusBadge: (s: string) => React.ReactNode;
  tFn: (k: Parameters<typeof t>[1]) => string;
}) {
  const elapsed = useElapsedTime(order.createdAt);
  return (
    <div
      onClick={() => onSelect(order)}
      className="grid grid-cols-6 gap-md p-md items-center transition-colors hover:bg-surface-container-low cursor-pointer"
      style={{ borderBottom: idx < total - 1 ? "1px solid var(--color-outline-variant)" : "none" }}
    >
      <div className="col-span-1 font-bold" style={{ color: "var(--color-primary)" }}>
        #{order.id.slice(-6).toUpperCase()}
      </div>
      <div className="col-span-1 flex items-center gap-xs">
        <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: "16px" }}>
          {order.table?.number ? "table_restaurant" : "takeout_dining"}
        </span>
        <span className="font-bold">{order.table?.number ? `T-${order.table.number}` : tFn("takeaway")}</span>
      </div>
      <div className="col-span-1">{getStatusBadge(order.status)}</div>
      <div className="col-span-1 font-price-display font-bold text-primary">{order.total.toLocaleString()} DZD</div>
      {/* Live elapsed time */}
      <div className="col-span-1 text-sm font-mono font-bold" style={{ color: "var(--color-primary)" }}>
        {elapsed}
      </div>
      <div className="col-span-1 flex justify-end">
        <button
          title={lang === "ar" ? "عرض الفاتورة" : lang === "en" ? "View Receipt" : "Voir la facture"}
          onClick={(e) => {
            e.stopPropagation();
            onReceipt(order.id);
          }}
          className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container-high transition-colors text-on-surface-variant"
        >
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>receipt_long</span>
        </button>
      </div>
    </div>
  );
}

/** Detail panel elapsed time */
function DetailElapsed({ createdAt }: { createdAt: string }) {
  const elapsed = useElapsedTime(createdAt);
  return (
    <p className="text-sm text-on-surface-variant">
      {new Date(createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      {" · "}
      <span className="font-mono font-bold" style={{ color: "var(--color-primary)" }}>{elapsed} ago</span>
    </p>
  );
}

export default function LiveOrdersPage() {
  const { lang, rtl } = useLanguage();
  const [filter, setFilter] = useState("all");
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/kitchen/orders");
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } catch {}
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchOrders();
    // Poll every 5 seconds for real-time tracking
    const interval = setInterval(fetchOrders, 5000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  // Always derive selectedOrder from live orders list so it stays fresh
  const selectedOrder = selectedOrderId ? orders.find((o) => o.id === selectedOrderId) ?? null : null;

  const formatStatus = (status: string) => {
    if (status === "new") return t(lang, "statusNew");
    if (status === "preparing") return t(lang, "statusPreparing");
    if (status === "ready") return t(lang, "statusReady");
    if (status === "completed") return t(lang, "statusCompleted");
    if (status === "cancelled") return t(lang, "statusCancelled");
    return status;
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      new: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
      preparing: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50",
      ready: "bg-green-100 text-green-800 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-900/50",
      completed: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-900/40 dark:text-slate-400 dark:border-slate-800/50",
      cancelled: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50",
    };
    return (
      <span className={`px-sm py-[2px] rounded-full text-xs font-bold border capitalize ${styles[status.toLowerCase()] ?? ""}`}>
        {formatStatus(status)}
      </span>
    );
  };

  const printReceipt = (orderId: string) => {
    window.open(`/receipt/${orderId}`, "_blank");
  };

  const filtered = filter === "all" ? orders : orders.filter((o) => o.status.toLowerCase() === filter);

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col" dir={rtl ? "rtl" : "ltr"}>
      <div className="flex justify-between items-center mb-xl">
        <div>
          <h1 className="text-display-sm font-bold text-on-background">{t(lang, "liveOrders")}</h1>
          <p className="text-body-md mt-xs text-on-surface-variant">
            {lang === "ar" ? "تتبع ومراقبة طلبات المطعم النشطة." : lang === "en" ? "Monitor active restaurant orders in real-time." : "Suivre en temps réel les commandes actives du restaurant."}
          </p>
        </div>
        {/* Live pulse indicator */}
        <div className="flex items-center gap-xs text-xs font-bold" style={{ color: "var(--color-primary)" }}>
          <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: "var(--color-primary)" }} />
          {lang === "ar" ? "مباشر" : lang === "en" ? "Live" : "En direct"}
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-sm mb-lg overflow-x-auto hide-scrollbar pb-xs">
        {["all", "new", "preparing", "ready", "completed", "cancelled"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="px-md py-xs rounded-full font-label-md font-bold capitalize transition-all whitespace-nowrap"
            style={{
              backgroundColor: filter === f ? "var(--color-primary)" : "var(--color-surface-container)",
              color: filter === f ? "white" : "var(--color-on-surface)",
            }}
          >
            {f === "all" ? t(lang, "all") : formatStatus(f)}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="flex-1 bg-surface-container-lowest rounded-3xl border border-outline-variant shadow-sm overflow-hidden flex flex-col">
        <div className="grid grid-cols-6 gap-md p-md bg-surface-container font-label-md font-bold text-on-surface-variant uppercase tracking-wider"
          style={{ borderBottom: "1px solid var(--color-outline-variant)", fontSize: "11px" }}>
          <div className="col-span-1">{lang === "ar" ? "معرف الطلب" : lang === "en" ? "Order ID" : "ID Commande"}</div>
          <div className="col-span-1">{t(lang, "tableHeader")}</div>
          <div className="col-span-1">{t(lang, "statusHeader")}</div>
          <div className="col-span-1">{lang === "ar" ? "المبلغ" : lang === "en" ? "Amount" : "Montant"}</div>
          <div className="col-span-1">{lang === "ar" ? "المدة" : lang === "en" ? "Elapsed" : "Durée"}</div>
          <div className="col-span-1 text-right">{lang === "ar" ? "فاتورة" : lang === "en" ? "Receipt" : "Facture"}</div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {filtered.map((order, idx) => (
            <OrderRow
              key={order.id}
              order={order}
              idx={idx}
              total={filtered.length}
              lang={lang}
              rtl={rtl}
              onSelect={(o) => setSelectedOrderId(o.id)}
              onReceipt={printReceipt}
              getStatusBadge={getStatusBadge}
              tFn={(k) => t(lang, k)}
            />
          ))}
          {filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-2xl text-on-surface-variant opacity-60">
              <span className="material-symbols-outlined mb-md" style={{ fontSize: "48px" }}>inbox</span>
              <p className="font-bold">
                {lang === "ar" ? "لا توجد طلبات" : lang === "en" ? `No ${filter === "all" ? "" : filter} orders` : `Aucune commande ${filter === "all" ? "" : filter}`}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Order Detail Slide-over ── */}
      {selectedOrder && (
        <>
          <div className="fixed inset-0 z-50" style={{ backgroundColor: "rgba(9,29,46,0.5)", backdropFilter: "blur(4px)" }}
            onClick={() => setSelectedOrderId(null)} />
          <div className="fixed right-0 top-0 h-full z-50 w-full max-w-md shadow-2xl overflow-y-auto"
            style={{ backgroundColor: "var(--color-surface-container-lowest)" }}>
            <div className="flex justify-between items-center p-xl" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
              <div>
                <h2 className="text-headline-md font-bold" style={{ color: "var(--color-primary)" }}>
                  #{selectedOrder.id.slice(-6).toUpperCase()}
                </h2>
                {/* Live elapsed time in detail panel */}
                <DetailElapsed createdAt={selectedOrder.createdAt} />
              </div>
              <button onClick={() => setSelectedOrderId(null)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-container"
                style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "22px" }}>close</span>
              </button>
            </div>
            <div className="p-xl space-y-lg">
              <div className="grid grid-cols-2 gap-md">
                <div className="p-md rounded-2xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>{t(lang, "tableHeader")}</p>
                  <p className="font-bold text-lg">{selectedOrder.table?.number ? `T-${selectedOrder.table.number}` : t(lang, "takeaway")}</p>
                </div>
                <div className="p-md rounded-2xl" style={{ backgroundColor: "var(--color-surface-container)" }}>
                  <p className="text-xs font-bold uppercase tracking-wider mb-xs" style={{ color: "var(--color-on-surface-variant)" }}>{lang === "ar" ? "المبلغ" : lang === "en" ? "Amount" : "Montant"}</p>
                  <p className="font-bold text-lg" style={{ color: "var(--color-primary)" }}>{selectedOrder.total.toLocaleString()} DZD</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>{t(lang, "statusHeader")}</p>
                {getStatusBadge(selectedOrder.status)}
              </div>

              {/* Order Items list */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>{lang === "ar" ? "الأصناف المطلوبة" : lang === "en" ? "Ordered Items" : "Articles Commandés"}</p>
                <div className="space-y-sm bg-surface-container p-md rounded-2xl">
                  {selectedOrder.items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center text-sm">
                      <span className="font-bold text-on-surface">{item.qty}x {item.name}</span>
                      <span className="font-bold text-primary">{item.price.toLocaleString()} DZD</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-sm pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <button onClick={() => { printReceipt(selectedOrder.id); setSelectedOrderId(null); }}
                  className="flex-1 py-md rounded-2xl font-bold text-sm transition-all hover:bg-surface-container border flex items-center justify-center gap-xs"
                  style={{ borderColor: "var(--color-outline-variant)", color: "var(--color-on-surface)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>print</span>
                  {lang === "ar" ? "طباعة الفاتورة" : lang === "en" ? "Print Receipt" : "Imprimer la facture"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
