"use client";

import { useState, useEffect } from "react";
import { useLanguage } from "@/lib/LanguageContext";
import { t } from "@/lib/translations";

type TableStatus = "available" | "occupied" | "cleaning" | "reserved";

interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

interface Order {
  id: string;
  status: string;
  total: number;
  createdAt: string;
  items: OrderItem[];
}

interface Table {
  id: string;
  number: string;
  capacity: number;
  status: TableStatus;
  restaurantId: string;
  orders: Order[];
}

interface MenuItem {
  id: string;
  name: string;
  price: number;
  available: boolean;
  description?: string | null;
  image?: string | null;
  categoryId?: string | null;
}

interface MenuCategory {
  id: string;
  name: string;
  items: MenuItem[];
}

type CartItem = { id: string; name: string; price: number; qty: number };

export default function WaiterPOSPage() {
  const [activeTable, setActiveTable] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tables, setTables] = useState<Table[]>([]);
  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>([]);
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});
  const [showAddItemDrawer, setShowAddItemDrawer] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showFireConfirm, setShowFireConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { lang } = useLanguage();

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const fetchTables = async () => {
    try {
      const res = await fetch("/api/admin/tables");
      if (res.ok) {
        const data = await res.json();
        setTables(data.tables || []);
      }
    } catch {}
    setIsLoading(false);
  };

  const fetchMenu = async () => {
    try {
      const res = await fetch("/api/admin/menu", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const categories = data.categories || [];
        setMenuCategories(categories);
        setOpenCategories(
          categories.reduce((acc: Record<string, boolean>, category: MenuCategory) => {
            acc[category.id] = false;
            return acc;
          }, {})
        );
      }
    } catch {
      console.error("Failed to load waiter menu");
    }
  };

  useEffect(() => {
    fetchTables();
    fetchMenu();
    // Poll tables every 5 seconds for real-time occupancy updates
    const interval = setInterval(fetchTables, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tableIdParam = params.get("tableId");
    if (tableIdParam && tables.length > 0) {
      const foundTable = tables.find(t => t.id === tableIdParam || t.number === tableIdParam);
      if (foundTable) {
        setActiveTable(foundTable.id);
        const newUrl = window.location.pathname;
        window.history.replaceState({}, "", newUrl);
      }
    }
  }, [tables]);

  const handleUpdateStatus = async (id: string, newStatus: TableStatus) => {
    try {
      const res = await fetch(`/api/admin/tables/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        showToast(t(lang, "tableStatusUpdated"));
        fetchTables();
      } else {
        showToast(t(lang, "failedUpdateTableStatus"));
      }
    } catch {
      showToast(t(lang, "failedUpdateTableStatus"));
    }
  };

  const selectedTable = tables.find((t) => t.id === activeTable);

  const statusLabels: Record<TableStatus, string> = {
    available: t(lang, "tableStatusAvailable"),
    occupied: t(lang, "tableStatusOccupied"),
    reserved: t(lang, "tableStatusReserved"),
    cleaning: t(lang, "tableStatusCleaning"),
  };

  // Calculate bill total of active orders
  const activeOrdersForSelected = selectedTable?.orders || [];
  const selectedTableBill = activeOrdersForSelected.reduce((sum, o) => sum + o.total, 0);

  // Calculate time since oldest active order was placed
  let selectedTableTime = "";
  if (activeOrdersForSelected.length > 0) {
    const oldestTime = new Date(activeOrdersForSelected[activeOrdersForSelected.length - 1].createdAt).getTime();
    const diffMins = Math.round((Date.now() - oldestTime) / 60000);
    selectedTableTime = diffMins < 60 ? `${diffMins}m` : `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`;
  }

  const addToCart = (item: MenuItem) => {
    setCart((p) => {
      const existing = p.find((c) => c.id === item.id);
      if (existing) return p.map((c) => c.id === item.id ? { ...c, qty: c.qty + 1 } : c);
      return [...p, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
  };

  const removeFromCart = (id: string) => {
    setCart((p) => p.map((c) => c.id === id ? { ...c, qty: c.qty - 1 } : c).filter((c) => c.qty > 0));
  };

  const toggleCategory = (categoryId: string) => {
    setOpenCategories((prev) => ({
      ...prev,
      [categoryId]: !prev[categoryId],
    }));
  };

  const handleFireOrder = async () => {
    if (cart.length === 0 || !activeTable || !selectedTable) { showToast(t(lang, "addItemsFirst")); return; }
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: selectedTable.restaurantId,
          tableId: activeTable,
          items: cart.map((c) => ({ id: c.id, name: c.name, price: c.price, qty: c.qty })),
        }),
      });
      if (res.ok) {
        showToast(`${t(lang, "orderFiredToKitchen")} ${selectedTable.number}!`);
        setCart([]);
        setShowAddItemDrawer(false);
        setShowFireConfirm(false);
        fetchTables();
      } else {
        showToast(t(lang, "failedFireOrder"));
      }
    } catch {
      showToast(t(lang, "networkError"));
    }
  };

  const handleMarkClean = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/tables/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "available" }),
      });
      if (res.ok) {
        showToast(t(lang, "tableMarkedCleanAvailable"));
        fetchTables();
      }
    } catch {
      showToast(t(lang, "failedUpdateTableStatus"));
    }
  };

  const handleCloseTable = async (id: string) => {
    try {
      // 1. Mark table as cleaning
      const resTable = await fetch(`/api/admin/tables/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cleaning" }),
      });

      // 2. Complete all active orders on this table
      const activeOrders = selectedTable?.orders || [];
      for (const order of activeOrders) {
        await fetch(`/api/kitchen/orders/${order.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completed" }),
        });
      }

      if (resTable.ok) {
        if (activeTable === id) setActiveTable(null);
        showToast(t(lang, "tableClosedCleaning"));
        fetchTables();
      }
    } catch {
      showToast(t(lang, "failedUpdateTableStatus"));
    }
  };

  if (isLoading) {
    return (
      <div className="h-full bg-surface-container flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#eaf0ff] relative overflow-hidden">
      <div className="p-lg pb-[90px] max-w-[1280px] mx-auto">
        <div className="rounded-[2rem] border border-outline-variant/40 bg-background/95 shadow-[0_24px_80px_rgba(15,23,42,0.08)] p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between mb-8">
            <div>
              <h2 className="font-bold text-on-surface text-xl uppercase tracking-[0.18em]">{t(lang, "floorMap")}</h2>
              <p className="mt-2 text-sm text-on-surface-variant">{t(lang, "tablePlanDescription") ?? "View and manage your dining room layout."}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-on-surface-variant">
              <span className="flex items-center gap-xs"><span className="w-3 h-3 rounded-full bg-amber-400" />{t(lang, "legendOccupied")}</span>
              <span className="flex items-center gap-xs"><span className="w-3 h-3 rounded-full bg-green-500" />{t(lang, "legendFree")}</span>
              <span className="flex items-center gap-xs"><span className="w-3 h-3 rounded-full bg-purple-500" />{t(lang, "legendReserved")}</span>
              <span className="flex items-center gap-xs"><span className="w-3 h-3 rounded-full bg-blue-400" />{t(lang, "legendCleaning")}</span>
            </div>
          </div>
        </div>

        {/* Table Grid */}
        <div className="max-w-[calc(100%-3rem)] mx-auto mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {tables.map((table) => {
            const tableOrders = table.orders || [];
            const billSum = tableOrders.reduce((sum, o) => sum + o.total, 0);
            let timeText = "";
            if (tableOrders.length > 0) {
              const oldestTime = new Date(tableOrders[tableOrders.length - 1].createdAt).getTime();
              const diffMins = Math.round((Date.now() - oldestTime) / 60000);
              timeText = diffMins < 60 ? `${diffMins}m` : `${Math.floor(diffMins / 60)}h`;
            }

            return (
              <button
                key={table.id}
                onClick={() => setActiveTable(table.id)}
                className="aspect-square rounded-[2rem] flex flex-col items-center justify-center p-4 relative transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg shadow-sm border bg-white"
                style={{
                  borderColor: table.status === "available" ? "rgba(148,163,184,0.25)" :
                               table.status === "occupied" ? "#f59e0b" :
                               table.status === "reserved" ? "#8b5cf6" : "#60a5fa",
                  backgroundColor: table.status === "available" ? "#ffffff" :
                                   table.status === "occupied" ? "rgba(254,209,67,0.16)" :
                                   table.status === "reserved" ? "rgba(167,139,250,0.14)" : "rgba(96,165,250,0.14)",
                  color: table.status === "available" ? "var(--color-on-surface)" :
                         table.status === "occupied" ? "#92400e" :
                         table.status === "reserved" ? "#6d28d9" : "#1d4ed8",
                }}>
                <span className="font-display-md text-2xl font-bold">{table.number}</span>
                {table.status === "reserved" && (
                  <span className="material-symbols-outlined absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20" style={{ fontSize: "32px" }}>event_seat</span>
                )}
                {table.status === "occupied" && (
                  <div className="absolute bottom-2 w-full text-center">
                    <span className="block text-[10px] font-bold opacity-70">{timeText}</span>
                    <span className="block text-xs font-bold font-price-display">{billSum.toLocaleString()}</span>
                  </div>
                )}
                {table.status === "cleaning" && (
                  <span className="material-symbols-outlined absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20" style={{ fontSize: "32px" }}>cleaning_services</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Table Details Modal */}
      <div className={`${activeTable ? "fixed inset-0 z-40 flex items-center justify-center" : "hidden"}`}>
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setActiveTable(null)} />
        {selectedTable && (
          <div className="relative z-10 w-full max-w-4xl max-h-[85vh] overflow-hidden rounded-[2rem] bg-background border border-outline-variant shadow-2xl">
            <div className="flex items-center justify-between px-lg py-md border-b border-outline-variant">
              <div>
                <h3 className="font-display-md text-3xl font-bold text-tertiary">Table {selectedTable.number}</h3>
                <span className="inline-block px-xs py-[2px] rounded uppercase text-[10px] font-bold bg-surface-container-high text-on-surface-variant mt-1">
                  {selectedTable.status}
                </span>
              </div>
              <button onClick={() => setActiveTable(null)} className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:bg-surface-container-highest transition-all">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="px-lg py-md flex flex-col gap-md h-full overflow-hidden">
              <div className="flex items-center justify-between gap-sm">
                <div>
                  <p className="text-sm text-on-surface-variant">{t(lang, "currentBill")}</p>
                  <p className="font-price-display font-bold text-xl text-primary">{selectedTableBill.toLocaleString()} DZD</p>
                </div>
                <div className="rounded-3xl bg-surface-container-low px-sm py-2 text-xs font-semibold text-on-surface-variant">
                  {statusLabels[selectedTable.status]}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-sm">
                <div className="rounded-3xl border border-outline-variant bg-surface-container-low p-md">
                  <div className="flex gap-4 flex-wrap mb-md">
                    <button
                      onClick={() => { setShowAddItemDrawer(true); }}
                      className="min-w-[140px] py-4 px-5 rounded-2xl bg-surface-container-high border border-outline-variant font-bold text-sm flex items-center justify-center gap-2 hover:bg-surface-container transition-colors text-on-surface">
                      <span className="material-symbols-outlined text-primary">add_circle</span>
                      {t(lang, "addItem")}
                    </button>
                    {selectedTableBill > 0 && (
                      <button
                        onClick={() => showToast(t(lang, "receiptPrintingComingSoon"))}
                        className="min-w-[140px] py-4 px-5 rounded-2xl bg-surface-container-low border border-outline-variant font-bold text-sm flex items-center justify-center gap-2 hover:bg-surface-container-high transition-colors text-on-surface">
                        <span className="material-symbols-outlined" style={{ color: "#16a34a" }}>print</span>
                        {t(lang, "printBill")}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                    {selectedTable.status === "reserved" && (
                      <button
                        onClick={() => handleUpdateStatus(selectedTable.id, "available")}
                        className="w-full py-md rounded-xl bg-surface-container-low border border-outline-variant font-bold text-sm flex items-center justify-center gap-xs hover:bg-green-50 transition-colors text-green-700">
                        <span className="material-symbols-outlined">lock_open</span>
                        {t(lang, "makeFree")}
                      </button>
                    )}

                    {selectedTable.status === "occupied" && (
                      <>
                        <button
                          onClick={() => handleUpdateStatus(selectedTable.id, "available")}
                          className="w-full py-md rounded-xl bg-surface-container-low border border-outline-variant font-bold text-sm flex items-center justify-center gap-xs hover:bg-green-50 transition-colors text-green-700">
                          <span className="material-symbols-outlined">lock_open</span>
                          Make Free
                        </button>
                        <button
                          onClick={() => handleCloseTable(selectedTable.id)}
                          className="w-full py-md rounded-xl bg-surface-container-low border border-outline-variant font-bold text-sm flex items-center justify-center gap-xs hover:bg-red-50 transition-colors text-error">
                          <span className="material-symbols-outlined">table_restaurant</span>
                          {t(lang, "closeTable")}
                        </button>
                      </>
                    )}

                    {selectedTable.status === "cleaning" && (
                      <button
                        onClick={() => handleMarkClean(selectedTable.id)}
                        className="w-full py-md rounded-xl bg-surface-container-low border border-outline-variant font-bold text-sm flex items-center justify-center gap-xs hover:bg-green-50 transition-colors"
                        style={{ color: "#16a34a" }}>
                        <span className="material-symbols-outlined">done_all</span>
                        {t(lang, "markClean")}
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-outline-variant bg-surface-container-low p-md flex flex-col overflow-hidden">
                  {cart.length > 0 ? (
                    <>
                      <div className="mb-md rounded-3xl bg-surface-container-high p-sm text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                        {t(lang, "newItemsToFire")}
                      </div>
                      <div className="flex-1 overflow-y-auto space-y-xs">
                        {cart.map((item) => (
                          <div key={item.id} className="flex justify-between items-center gap-sm rounded-2xl bg-background p-3">
                            <span>{item.qty}x {item.name}</span>
                            <div className="flex items-center gap-sm">
                              <span className="font-price-display font-bold">{(item.price * item.qty).toLocaleString()}</span>
                              <button onClick={() => removeFromCart(item.id)} className="w-8 h-8 rounded-full hover:bg-red-100 flex items-center justify-center" style={{ color: "var(--color-error)" }}>
                                <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>remove</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-md">
                        <button onClick={() => setShowFireConfirm(true)}
                          className="w-full py-md rounded-xl font-bold text-white shadow-md flex items-center justify-center gap-xs transition-all active:scale-95 hover:opacity-90"
                          style={{ background: "linear-gradient(135deg, #ea580c, #c2410c)" }}>
                          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
                          {cart.reduce((a, c) => a + c.qty, 0)} {t(lang, "fireItemsToKitchen")}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-on-surface-variant gap-sm">
                      <span className="material-symbols-outlined opacity-50" style={{ fontSize: "40px" }}>receipt_long</span>
                      <p className="font-bold text-sm opacity-80">{t(lang, "noItemsAddedYet")}</p>
                      <button onClick={() => setShowAddItemDrawer(true)} className="text-xs font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
                        {t(lang, "addItemsArrow")}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Items Modal */}
      {showAddItemDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-md"
          style={{ backgroundColor: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }}
          onClick={() => setShowAddItemDrawer(false)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-5xl max-h-[88vh] overflow-hidden rounded-[2rem] bg-background border border-outline-variant shadow-2xl flex flex-col"
          >
            <div className="flex justify-between items-center p-lg border-b border-outline-variant">
              <div>
                <h2 className="font-bold text-xl">{t(lang, "addItemsTitle")}</h2>
                <p className="text-sm text-on-surface-variant">{t(lang, "addItemsSubtitle")}</p>
              </div>
              <button onClick={() => setShowAddItemDrawer(false)} className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-lg space-y-sm">
              {menuCategories.length === 0 ? (
                <div className="rounded-2xl border border-outline-variant bg-surface-container p-md text-center text-on-surface-variant">
                  No menu items available.
                </div>
              ) : (
                menuCategories.map((category) => {
                  const availableItems = category.items.filter((item) => item.available !== false);
                  if (availableItems.length === 0) {
                    return null;
                  }
                  const isOpen = openCategories[category.id] ?? false;
                  return (
                    <div key={category.id} className="rounded-3xl border border-outline-variant bg-surface-container overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleCategory(category.id)}
                        className="w-full p-md flex items-center justify-between gap-3 text-left"
                      >
                        <div>
                          <p className="font-bold text-on-surface">{category.name}</p>
                          <p className="text-xs text-on-surface-variant">{availableItems.length} {t(lang, "availableItemsLabel")}</p>
                        </div>
                        <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: "20px" }}>
                          {isOpen ? "expand_less" : "expand_more"}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="grid grid-cols-1 gap-xs p-md pt-0">
                          {availableItems.map((item) => {
                            const inCart = cart.find((c) => c.id === item.id);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => addToCart(item)}
                                className="w-full rounded-2xl border-2 p-sm text-left transition-all active:scale-95 text-sm"
                                style={inCart ? {
                                  borderColor: "var(--color-primary)",
                                  backgroundColor: "rgba(158,61,0,0.06)",
                                } : { borderColor: "var(--color-outline-variant)", backgroundColor: "var(--color-surface-container)" }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-bold truncate">{item.name}</p>
                                  <span className="font-mono text-xs text-on-surface-variant">{item.price.toLocaleString()} DZD</span>
                                </div>
                                {item.description && (
                                  <p className="mt-2 text-xs text-on-surface-variant line-clamp-2">{item.description}</p>
                                )}
                                {inCart && (
                                  <p className="mt-2 text-[10px] font-semibold" style={{ color: "var(--color-primary)" }}>
                                    ×{inCart.qty} in cart
                                  </p>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            {cart.length > 0 && (
              <div className="p-lg border-t border-outline-variant">
                <button onClick={() => { setShowAddItemDrawer(false); }}
                  className="w-full py-md rounded-2xl font-bold text-white"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                  {t(lang, "doneButton")} ({cart.reduce((a, c) => a + c.qty, 0)})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fire Confirm Modal */}
      {showFireConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-md" style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-sm rounded-3xl p-xl shadow-2xl animate-fade-up bg-background">
            <div className="w-16 h-16 rounded-2xl mx-auto mb-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg, #ea580c, #c2410c)" }}>
              <span className="material-symbols-outlined text-white" style={{ fontSize: "32px", fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
            </div>
            <h2 className="text-xl font-bold text-center mb-sm">{t(lang, "fireToKitchenTitle")}</h2>
            <p className="text-sm text-center text-on-surface-variant mb-xl">
              {cart.reduce((a, c) => a + c.qty, 0)} {t(lang, "itemsWillBeSentToKitchen")} {t(lang, "tableLabel")} {selectedTable?.number}.
            </p>
            <div className="flex gap-sm">
              <button onClick={() => setShowFireConfirm(false)}
                className="flex-1 py-md rounded-2xl font-bold border border-outline-variant hover:bg-surface-container transition-colors">
                {t(lang, "cancel")}
              </button>
              <button onClick={handleFireOrder}
                className="flex-1 py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, #ea580c, #c2410c)" }}>
                🔥 {t(lang, "fire")}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
