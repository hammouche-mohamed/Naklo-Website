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

  // New Order Modal states
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [tablesList, setTablesList] = useState<any[]>([]);
  const [menuCategories, setMenuCategories] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrderType, setSelectedOrderType] = useState<"dine-in" | "takeaway">("takeaway");
  const [selectedTableId, setSelectedTableId] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [specialInst, setSpecialInst] = useState("");
  const [draftCart, setDraftCart] = useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);

  const fetchNewOrderData = async () => {
    try {
      const resT = await fetch("/api/admin/tables");
      if (resT.ok) {
        const dataT = await resT.json();
        setTablesList(dataT.tables || []);
        if (dataT.tables && dataT.tables.length > 0) {
          setSelectedTableId(dataT.tables[0].id);
        }
      }
      const resM = await fetch("/api/admin/menu");
      if (resM.ok) {
        const dataM = await resM.json();
        setMenuCategories(dataM.categories || []);
        if (dataM.categories && dataM.categories.length > 0) {
          setActiveCategory(dataM.categories[0].id);
        }
      }
      const resS = await fetch("/api/admin/settings");
      if (resS.ok) {
        const dataS = await resS.json();
        if (dataS.restaurant?.id) setRestaurantId(dataS.restaurant.id);
      }
    } catch (err) {
      console.error("Failed to load tables or menu for order placement", err);
    }
  };

  const addToDraftCart = (item: any) => {
    setDraftCart((prev) => {
      const existing = prev.find((i) => i.menuItemId === item.id);
      if (existing) {
        return prev.map((i) => (i.menuItemId === item.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { menuItemId: item.id, name: item.name, price: item.price, qty: 1 }];
    });
  };

  const removeFromDraftCart = (menuItemId: string) => {
    setDraftCart((prev) =>
      prev
        .map((i) => (i.menuItemId === menuItemId ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const handlePlaceNewOrder = async () => {
    if (draftCart.length === 0) return;
    if (selectedOrderType === "dine-in" && !selectedTableId) return;

    let targetRestId = restaurantId;
    if (!targetRestId && tablesList.length > 0) {
      targetRestId = tablesList[0].restaurantId;
    }

    if (!targetRestId) {
      alert("Restaurant ID not loaded yet. Please try again.");
      return;
    }

    setIsSubmitting(true);

    try {
      let finalSpecialInstructions = specialInst;
      if (selectedOrderType === "takeaway") {
        const customerInfo = `[Customer: ${clientName.trim() || "N/A"} | Phone: ${clientPhone.trim() || "N/A"}]`;
        finalSpecialInstructions = `${customerInfo} [Takeaway: In Person (In Store)]${specialInst ? ` | ${specialInst}` : ""}`;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: targetRestId,
          tableId: selectedOrderType === "dine-in" ? selectedTableId : null,
          orderType: selectedOrderType,
          specialInstructions: finalSpecialInstructions,
          items: draftCart.map((c) => ({ id: c.menuItemId, name: c.name, price: c.price, qty: c.qty })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setIsNewOrderModalOpen(false);
        setDraftCart([]);
        setClientName("");
        setClientPhone("");
        setSpecialInst("");
        fetchOrders();
        window.open(`/receipt/${data.order.id}`, "_blank");
      } else {
        const data = await res.json();
        alert(data.error || "Failed to place order.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error.");
    } finally {
      setIsSubmitting(false);
    }
  };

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
        <div className="flex items-center gap-md">
          <button
            onClick={() => {
              setIsNewOrderModalOpen(true);
              fetchNewOrderData();
            }}
            className="px-md py-sm rounded-xl font-bold text-sm text-white flex items-center gap-xs cursor-pointer shadow-md hover:opacity-90 active:scale-95 transition-all"
            style={{ backgroundColor: "var(--color-primary)" }}
          >
            <span className="material-symbols-outlined text-sm">add_circle</span>
            {lang === "ar" ? "طلب جديد" : lang === "fr" ? "Nouvelle Commande" : "New Order"}
          </button>
          {/* Live pulse indicator */}
          <div className="flex items-center gap-xs text-xs font-bold" style={{ color: "var(--color-primary)" }}>
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: "var(--color-primary)" }} />
            {lang === "ar" ? "مباشر" : lang === "en" ? "Live" : "En direct"}
          </div>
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

              {/* Special Instructions (Customer Info) in Slide-over */}
              {selectedOrder.tableId === null && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>
                    {lang === "ar" ? "معلومات الزبون" : lang === "en" ? "Customer Details" : "Détails du Client"}
                  </p>
                  <div className="bg-surface-container p-md rounded-2xl text-sm whitespace-pre-line font-medium">
                    {selectedOrder.specialInstructions || "N/A"}
                  </div>
                </div>
              )}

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

      {/* ── New Order POS Modal ── */}
      {isNewOrderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: "rgba(9,29,46,0.5)", backdropFilter: "blur(4px)" }}>
          <div className="bg-background border border-outline-variant rounded-[2rem] w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden shadow-2xl" dir={rtl ? "rtl" : "ltr"}>
            {/* Modal Header */}
            <div className="flex justify-between items-center p-xl border-b border-outline-variant bg-surface-container">
              <div>
                <h3 className="font-display-md text-2xl font-bold text-on-surface">
                  {lang === "ar" ? "إنشاء طلب جديد" : lang === "fr" ? "Nouvelle Commande" : "Create New Order"}
                </h3>
                <p className="text-xs text-on-surface-variant mt-xs">
                  {lang === "ar" ? "أدخل تفاصيل الطلب والأصناف للزبون." : lang === "fr" ? "Saisissez les détails de la commande pour le client." : "Enter order details and menu items for the customer."}
                </p>
              </div>
              <button
                onClick={() => setIsNewOrderModalOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-container-high transition-colors text-on-surface-variant"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 flex overflow-hidden min-h-0">
              {/* Left Side: Categories & Menu Items */}
              <div className="w-3/5 border-r border-outline-variant flex flex-col p-lg bg-surface-container-lowest overflow-hidden">
                {/* Search Bar */}
                <div className="relative mb-md">
                  <span className="material-symbols-outlined absolute left-sm top-1/2 -translate-y-1/2 text-on-surface-variant" style={{ fontSize: "20px" }}>search</span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === "ar" ? "البحث عن صنف..." : lang === "fr" ? "Rechercher un article..." : "Search items..."}
                    className="w-full pl-xl pr-md py-sm rounded-xl border border-outline-variant bg-surface-container-low focus:outline-none focus:border-primary text-sm"
                  />
                </div>

                {/* Categories Tab Selector */}
                <div className="flex gap-xs overflow-x-auto pb-xs mb-md border-b border-outline-variant shrink-0">
                  {menuCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-sm py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        activeCategory === cat.id
                          ? "bg-primary text-white"
                          : "bg-surface-container hover:bg-surface-container-high text-on-surface-variant"
                      }`}
                    >
                      {lang === "ar" && cat.nameAr ? cat.nameAr : lang === "en" && cat.nameEn ? cat.nameEn : cat.name}
                    </button>
                  ))}
                </div>

                {/* Filtered Menu Items List */}
                <div className="flex-1 overflow-y-auto custom-scrollbar pr-xs">
                  {menuCategories
                    .filter((cat) => !activeCategory || cat.id === activeCategory)
                    .map((cat) => {
                      const filteredItems = cat.items.filter((item: any) =>
                        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))
                      );

                      if (filteredItems.length === 0) return null;

                      return (
                        <div key={cat.id} className="mb-lg" key={cat.id}>
                          <h4 className="font-bold text-xs uppercase tracking-wider text-on-surface-variant mb-sm">
                            {lang === "ar" && cat.nameAr ? cat.nameAr : lang === "en" && cat.nameEn ? cat.nameEn : cat.name}
                          </h4>
                          <div className="grid grid-cols-2 gap-sm">
                            {filteredItems.map((item: any) => (
                              <button
                                key={item.id}
                                disabled={!item.available}
                                onClick={() => addToDraftCart(item)}
                                className={`p-sm rounded-2xl border text-left flex flex-col justify-between h-24 transition-all active:scale-[0.98] ${
                                  item.available
                                    ? "border-outline-variant hover:border-primary hover:bg-primary/5 bg-surface-container-low"
                                    : "border-outline-variant opacity-50 bg-surface-container cursor-not-allowed"
                                }`}
                              >
                                <div className="w-full">
                                  <p className="font-bold text-sm text-on-surface truncate w-full">{item.name}</p>
                                  {item.description && (
                                    <p className="text-[11px] text-on-surface-variant line-clamp-2 mt-xs">{item.description}</p>
                                  )}
                                </div>
                                <div className="flex justify-between items-center w-full mt-xs">
                                  <span className="text-xs font-bold text-primary font-price-display">
                                    {item.price.toLocaleString()} DZD
                                  </span>
                                  {item.available ? (
                                    <span className="material-symbols-outlined text-primary" style={{ fontSize: "18px" }}>add_circle</span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-error uppercase">Sold Out</span>
                                  )}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Right Side: Order Info & Draft Cart */}
              <div className="w-2/5 flex flex-col bg-surface-container-low">
                {/* Order Type & Client details */}
                <div className="p-lg border-b border-outline-variant space-y-md shrink-0">
                  {/* Order Type Selector */}
                  <div className="flex gap-sm">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderType("takeaway")}
                      className={`flex-1 py-xs rounded-xl font-bold text-xs border flex items-center justify-center gap-xs cursor-pointer transition-all ${
                        selectedOrderType === "takeaway"
                          ? "bg-primary text-white border-primary"
                          : "border-outline-variant text-on-surface"
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm">shopping_bag</span>
                      {t(lang, "takeaway")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderType("dine-in")}
                      className={`flex-1 py-xs rounded-xl font-bold text-xs border flex items-center justify-center gap-xs cursor-pointer transition-all ${
                        selectedOrderType === "dine-in"
                          ? "bg-primary text-white border-primary"
                          : "border-outline-variant text-on-surface"
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm">table_restaurant</span>
                      {lang === "ar" ? "طاولة" : lang === "fr" ? "Sur Place (Table)" : "Dine-In"}
                    </button>
                  </div>

                  {/* Dynamic Options based on Order Type */}
                  {selectedOrderType === "dine-in" ? (
                    <div>
                      <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-xs">
                        {lang === "ar" ? "اختر الطاولة" : lang === "fr" ? "Choisir Table" : "Select Table"}
                      </label>
                      <select
                        value={selectedTableId}
                        onChange={(e) => setSelectedTableId(e.target.value)}
                        className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm"
                      >
                        {tablesList.map((t) => (
                          <option key={t.id} value={t.id}>
                            Table {t.number} ({t.status})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-sm">
                      <div>
                        <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-xs">
                          {lang === "ar" ? "الاسم" : lang === "fr" ? "Nom" : "Name"}
                        </label>
                        <input
                          type="text"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="Client..."
                          className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-xs">
                          {lang === "ar" ? "رقم الهاتف" : lang === "fr" ? "Téléphone" : "Phone"}
                        </label>
                        <input
                          type="text"
                          value={clientPhone}
                          onChange={(e) => setClientPhone(e.target.value)}
                          placeholder="Phone..."
                          className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {/* Special Instructions */}
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-xs">
                      {lang === "ar" ? "ملاحظات خاصة" : lang === "fr" ? "Instructions Spéciales" : "Special Instructions"}
                    </label>
                    <input
                      type="text"
                      value={specialInst}
                      onChange={(e) => setSpecialInst(e.target.value)}
                      placeholder="Instructions..."
                      className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-xs"
                    />
                  </div>
                </div>

                {/* Cart Items List */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-lg space-y-sm min-h-0">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-on-surface-variant mb-xs">Cart Items</h4>
                  {draftCart.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-32 opacity-40 text-on-surface-variant">
                      <span className="material-symbols-outlined" style={{ fontSize: "32px" }}>shopping_basket</span>
                      <p className="text-xs font-bold mt-sm">Cart is empty</p>
                    </div>
                  ) : (
                    draftCart.map((item) => (
                      <div key={item.menuItemId} className="flex justify-between items-center bg-surface-container p-sm rounded-xl border border-outline-variant/60">
                        <div className="flex-1 min-w-0 pr-sm">
                          <p className="font-bold text-xs truncate text-on-surface">{item.name}</p>
                          <p className="text-[10px] text-primary font-bold font-price-display">
                            {item.price.toLocaleString()} DZD
                          </p>
                        </div>
                        <div className="flex items-center gap-xs">
                          <button
                            onClick={() => removeFromDraftCart(item.menuItemId)}
                            className="w-6 h-6 rounded bg-surface-container-highest flex items-center justify-center hover:opacity-85 text-on-surface-variant transition-all"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>remove</span>
                          </button>
                          <span className="font-bold text-xs w-6 text-center font-price-display text-primary">{item.qty}</span>
                          <button
                            onClick={() => addToDraftCart({ id: item.menuItemId, name: item.name, price: item.price })}
                            className="w-6 h-6 rounded bg-primary text-white flex items-center justify-center hover:opacity-85 transition-all"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Total & Submit Button */}
                <div className="p-lg bg-surface-container border-t border-outline-variant space-y-md shrink-0">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Total Bill</span>
                    <span className="font-bold text-xl text-primary font-price-display">
                      {draftCart.reduce((sum, item) => sum + item.price * item.qty, 0).toLocaleString()} DZD
                    </span>
                  </div>

                  <button
                    disabled={isSubmitting || draftCart.length === 0}
                    onClick={handlePlaceNewOrder}
                    className="w-full py-md rounded-2xl font-bold text-sm text-white flex items-center justify-center gap-sm shadow-lg hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
                  >
                    {isSubmitting ? (
                      <span className="material-symbols-outlined animate-spin" style={{ fontSize: "18px" }}>progress_activity</span>
                    ) : (
                      <>
                        <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>print</span>
                        {lang === "ar" ? "إنشاء الفاتورة والطباعة" : lang === "fr" ? "Placer & Imprimer" : "Place & Print"}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
