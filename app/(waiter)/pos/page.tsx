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
  nameAr?: string | null;
  nameEn?: string | null;
  nameFr?: string | null;
  items: MenuItem[];
}

type CartItem = { id: string; name: string; price: number; qty: number };

export default function WaiterPOSPage() {
  const { lang } = useLanguage();
  const [tables, setTables] = useState<Table[]>([]);
  const [menuCategories, setMenuCategories] = useState<MenuCategory[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeTableId, setActiveTableId] = useState<string | null>(null);
  
  // Quick status modal for cleaning/reserved tables
  const [statusModalTableId, setStatusModalTableId] = useState<string | null>(null);

  const [specialInstructions, setSpecialInstructions] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("");
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchTables = async () => {
    try {
      const res = await fetch("/api/admin/tables");
      if (res.ok) {
        const data = await res.json();
        setTables(data.tables || []);
      }
    } catch (err) {
      console.error(err);
    }
    setIsLoading(false);
  };

  const fetchMenu = async () => {
    try {
      const res = await fetch("/api/admin/menu", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const categories = data.categories || [];
        setMenuCategories(categories);
        if (categories.length > 0) {
          setActiveCategory(categories[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to load waiter menu", err);
    }
  };

  useEffect(() => {
    fetchTables();
    fetchMenu();
    // Poll tables every 5 seconds for real-time occupancy updates
    const interval = setInterval(fetchTables, 5000);
    return () => clearInterval(interval);
  }, []);

  // Handle URL redirect query param for tables
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tableIdParam = params.get("tableId");
    if (tableIdParam && tables.length > 0) {
      const foundTable = tables.find(t => t.id === tableIdParam || t.number === tableIdParam);
      if (foundTable) {
        if (foundTable.status === "available" || foundTable.status === "occupied") {
          setActiveTableId(foundTable.id);
        } else {
          setStatusModalTableId(foundTable.id);
        }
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
        showToast(t(lang, "tableStatusUpdated") || "Status updated!");
        fetchTables();
        setStatusModalTableId(null);
      }
    } catch {
      showToast("Failed to update status.");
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
        showToast(t(lang, "tableMarkedCleanAvailable") || "Table marked clean!");
        fetchTables();
        setStatusModalTableId(null);
      }
    } catch {
      showToast("Failed to update status.");
    }
  };

  const handleCloseTable = async (id: string) => {
    try {
      // 1. Mark table as cleaning
      await fetch(`/api/admin/tables/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cleaning" }),
      });

      // 2. Complete all active orders on this table
      const targetTable = tables.find(t => t.id === id);
      const activeOrders = targetTable?.orders || [];
      for (const order of activeOrders) {
        await fetch(`/api/kitchen/orders/${order.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completed" }),
        });
      }

      showToast(t(lang, "tableClosedCleaning") || "Table closed!");
      setActiveTableId(null);
      fetchTables();
    } catch {
      showToast("Failed to close table.");
    }
  };

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) return prev.map((c) => c.id === item.id ? { ...c, qty: c.qty + 1 } : c);
      return [...prev, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
  };

  const removeFromCart = (id: string) => {
    setCart((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, qty: c.qty - 1 } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0 || !activeTableId) return;

    const selectedTable = tables.find(t => t.id === activeTableId);
    if (!selectedTable) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: selectedTable.restaurantId,
          tableId: activeTableId,
          orderType: "dine-in",
          specialInstructions,
          items: cart.map((c) => ({ id: c.id, name: c.name, price: c.price, qty: c.qty })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setCart([]);
        setSpecialInstructions("");
        setActiveTableId(null);
        showToast("Order placed successfully!");
        fetchTables();
        window.open(`/receipt/${data.order.id}`, "_blank");
      } else {
        showToast("Failed to place order.");
      }
    } catch (err) {
      showToast("Error sending order to server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintCurrentBill = (table: Table) => {
    const activeOrders = table.orders || [];
    if (activeOrders.length === 0) return;
    // Print the receipt of the latest active order
    window.open(`/receipt/${activeOrders[0].id}`, "_blank");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-container flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  const selectedTable = tables.find(t => t.id === activeTableId);
  const selectedTableBill = selectedTable?.orders.reduce((sum, o) => sum + o.total, 0) || 0;
  const totalBill = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <div className="min-h-screen bg-[#eaf0ff] relative overflow-hidden">
      <div className="p-lg pb-lg max-w-[1280px] mx-auto">
        {/* Floor Map Header Card */}
        <div className="rounded-[2rem] border border-outline-variant/40 bg-background/95 shadow-[0_24px_80px_rgba(15,23,42,0.08)] p-6 mb-lg">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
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
                onClick={() => {
                  if (table.status === "available" || table.status === "occupied") {
                    setActiveTableId(table.id);
                    setCart([]);
                  } else {
                    setStatusModalTableId(table.id);
                  }
                }}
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
                }}
              >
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

      {/* ─── NEW ORDER BUILDER MODAL (FOR AVAILABLE / OCCUPIED TABLES) ─── */}
      {activeTableId && selectedTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-md" style={{ backgroundColor: "rgba(9,29,46,0.55)", backdropFilter: "blur(4px)" }}>
          <div className="bg-background border border-outline-variant rounded-[2rem] w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="flex justify-between items-center p-xl border-b border-outline-variant bg-surface-container shrink-0">
              <div>
                <h3 className="font-display-md text-2xl font-bold text-on-surface">
                  {lang === "ar" ? "إنشاء طلب جديد" : lang === "fr" ? "Nouvelle Commande" : "Create New Order"} — Table {selectedTable.number}
                </h3>
                <p className="text-xs text-on-surface-variant mt-xs">
                  {lang === "ar" ? "أدخل تفاصيل الطلب والأصناف للزبون." : lang === "fr" ? "Saisissez les détails de la commande pour le client." : "Enter order details and menu items for the customer."}
                </p>
              </div>
              <button
                onClick={() => setActiveTableId(null)}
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
                    className="w-full pl-xl pr-md py-sm rounded-xl border border-outline-variant bg-surface-container-low focus:outline-none focus:border-primary text-sm text-on-surface"
                  />
                </div>

                {/* Categories Scrollable Tabs */}
                <div className="flex gap-xs overflow-x-auto pb-xs mb-md border-b border-outline-variant shrink-0">
                  <button
                    onClick={() => setActiveCategory("")}
                    className={`px-sm py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                      activeCategory === ""
                        ? "bg-primary text-white"
                        : "bg-surface-container hover:bg-surface-container-high text-on-surface-variant"
                    }`}
                  >
                    {lang === "ar" ? "الكل" : lang === "fr" ? "Tous" : "All"}
                  </button>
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

                {/* Grid of Menu Items */}
                <div className="flex-1 overflow-y-auto pr-xs">
                  {menuCategories
                    .filter((cat) => !activeCategory || cat.id === activeCategory)
                    .map((cat) => {
                      const filteredItems = cat.items.filter((item) =>
                        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()))
                      );

                      if (filteredItems.length === 0) return null;

                      return (
                        <div key={cat.id} className="mb-lg">
                          <h4 className="font-bold text-xs uppercase tracking-wider text-on-surface-variant mb-sm">
                            {lang === "ar" && cat.nameAr ? cat.nameAr : lang === "en" && cat.nameEn ? cat.nameEn : cat.name}
                          </h4>
                          <div className="grid grid-cols-2 gap-sm">
                            {filteredItems.map((item) => (
                              <button
                                key={item.id}
                                disabled={!item.available}
                                onClick={() => addToCart(item)}
                                className={`p-sm rounded-2xl border text-left flex flex-col justify-between h-28 transition-all active:scale-[0.98] ${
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

              {/* Right Side: Table Summary, Cart & Controls */}
              <div className="w-2/5 flex flex-col bg-surface-container-low">
                {/* Active Info & Status buttons */}
                <div className="p-lg border-b border-outline-variant space-y-md shrink-0">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest">Order Type</span>
                      <span className="inline-flex items-center gap-xs font-bold text-sm text-primary mt-xs">
                        <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>table_restaurant</span>
                        Sur Place (Table {selectedTable.number})
                      </span>
                    </div>

                    {selectedTableBill > 0 && (
                      <div className="text-right">
                        <span className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest">Current Bill</span>
                        <span className="font-bold text-sm text-[#16a34a] font-price-display block mt-xs">
                          {selectedTableBill.toLocaleString()} DZD
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Table Status Actions */}
                  <div className="flex flex-wrap gap-xs border-t border-outline-variant/60 pt-sm">
                    {/* — OCCUPIED actions — */}
                    {selectedTable.status === "occupied" && (
                      <button
                        onClick={() => handlePrintCurrentBill(selectedTable)}
                        className="flex-1 py-xs rounded-xl bg-surface-container-low border border-outline-variant font-bold text-xs flex items-center justify-center gap-xs hover:bg-surface-container-high transition-colors text-on-surface"
                      >
                        <span className="material-symbols-outlined text-green-600" style={{ fontSize: "15px" }}>print</span>
                        Print Bill
                      </button>
                    )}
                    {selectedTable.status === "occupied" && (
                      <button
                        onClick={() => handleCloseTable(selectedTable.id)}
                        className="flex-1 py-xs rounded-xl bg-surface-container-low border border-outline-variant font-bold text-xs flex items-center justify-center gap-xs hover:bg-red-50 transition-colors text-error"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>no_meals</span>
                        Close Table
                      </button>
                    )}

                    {/* — AVAILABLE actions — */}
                    {selectedTable.status === "available" && (
                      <button
                        onClick={() => handleUpdateStatus(selectedTable.id, "reserved")}
                        className="flex-1 py-xs rounded-xl bg-surface-container-low border border-purple-300 font-bold text-xs flex items-center justify-center gap-xs hover:bg-purple-50 transition-colors text-purple-700"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>event_seat</span>
                        Reserve
                      </button>
                    )}
                    {(selectedTable.status === "available" || selectedTable.status === "occupied") && (
                      <button
                        onClick={() => handleUpdateStatus(selectedTable.id, "cleaning")}
                        className="flex-1 py-xs rounded-xl bg-surface-container-low border border-blue-300 font-bold text-xs flex items-center justify-center gap-xs hover:bg-blue-50 transition-colors text-blue-700"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>cleaning_services</span>
                        Set Cleaning
                      </button>
                    )}

                    {/* — RESERVED: show Undo button — */}
                    {selectedTable.status === "reserved" && (
                      <button
                        onClick={() => handleUpdateStatus(selectedTable.id, "available")}
                        className="flex-1 py-xs rounded-xl bg-purple-50 border border-purple-300 font-bold text-xs flex items-center justify-center gap-xs hover:bg-purple-100 transition-colors text-purple-700"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>event_busy</span>
                        Cancel Reservation
                      </button>
                    )}

                    {/* — CLEANING: show Mark Clean button — */}
                    {selectedTable.status === "cleaning" && (
                      <button
                        onClick={() => handleMarkClean(selectedTable.id)}
                        className="flex-1 py-xs rounded-xl bg-green-50 border border-green-300 font-bold text-xs flex items-center justify-center gap-xs hover:bg-green-100 transition-colors text-green-700"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "15px" }}>check_circle</span>
                        Mark Clean
                      </button>
                    )}
                  </div>

                  {/* Special Instructions */}
                  <div className="border-t border-outline-variant/60 pt-sm">
                    <label className="block text-[11px] font-bold text-on-surface-variant uppercase tracking-widest mb-xs">
                      {lang === "ar" ? "ملاحظات خاصة" : lang === "fr" ? "INSTRUCTIONS SPÉCIALES" : "SPECIAL INSTRUCTIONS"}
                    </label>
                    <input
                      type="text"
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="Instructions..."
                      className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-xs text-on-surface"
                    />
                  </div>
                </div>

                {/* Cart Items List */}
                <div className="flex-1 overflow-y-auto p-lg space-y-sm min-h-0">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-on-surface-variant mb-xs">New Items Cart</h4>
                  {cart.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-32 opacity-40 text-on-surface-variant">
                      <span className="material-symbols-outlined" style={{ fontSize: "32px" }}>shopping_basket</span>
                      <p className="text-xs font-bold mt-sm">Cart is empty</p>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div key={item.id} className="flex justify-between items-center bg-surface-container p-sm rounded-xl border border-outline-variant/60">
                        <div className="flex-1 min-w-0 pr-sm">
                          <p className="font-bold text-xs truncate text-on-surface">{item.name}</p>
                          <p className="text-[10px] text-primary font-bold font-price-display mt-xs">
                            {item.price.toLocaleString()} DZD
                          </p>
                        </div>
                        <div className="flex items-center gap-xs shrink-0">
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="w-6 h-6 rounded bg-surface-container-highest flex items-center justify-center hover:opacity-85 text-on-surface-variant transition-all"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>remove</span>
                          </button>
                          <span className="font-bold text-xs w-6 text-center font-price-display text-primary">{item.qty}</span>
                          <button
                            onClick={() => addToCart({ id: item.id, name: item.name, price: item.price, available: true })}
                            className="w-6 h-6 rounded bg-primary text-white flex items-center justify-center hover:opacity-85 transition-all"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>add</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Bill Summary and Placer button */}
                <div className="p-lg bg-surface-container border-t border-outline-variant space-y-md shrink-0">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Total New Items</span>
                    <span className="font-bold text-xl text-primary font-price-display">
                      {totalBill.toLocaleString()} DZD
                    </span>
                  </div>

                  <button
                    disabled={isSubmitting || cart.length === 0}
                    onClick={handlePlaceOrder}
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

      {/* ─── STATUS ACTION MODAL (FOR CLEANING / RESERVED TABLES) ─── */}
      {statusModalTableId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-lg" style={{ backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}>
          {(() => {
            const table = tables.find(t => t.id === statusModalTableId);
            if (!table) return null;
            return (
              <div className="w-[340px] rounded-[2rem] p-xl bg-background border border-outline-variant shadow-2xl animate-fade-up">
                <div className="w-16 h-16 rounded-2xl mx-auto mb-lg flex items-center justify-center bg-surface-container">
                  <span className="material-symbols-outlined text-primary" style={{ fontSize: "32px" }}>
                    {table.status === "cleaning" ? "cleaning_services" : "event_seat"}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-center mb-sm">Table {table.number}</h2>
                <p className="text-xs font-bold text-center text-on-surface-variant uppercase tracking-widest mb-md">{table.status}</p>
                <p className="text-sm text-center text-on-surface-variant mb-xl leading-relaxed">
                  {table.status === "cleaning"
                    ? "Is this table clean and ready for new guests?"
                    : "Do you want to release this reservation and make the table free?"}
                </p>
                <div className="flex gap-sm">
                  <button onClick={() => setStatusModalTableId(null)}
                    className="flex-1 py-md rounded-2xl font-bold text-sm border border-outline-variant hover:bg-surface-container transition-colors">
                    {t(lang, "cancel")}
                  </button>
                  {table.status === "cleaning" ? (
                    <button onClick={() => handleMarkClean(table.id)}
                      className="flex-1 py-md rounded-2xl font-bold text-sm text-white transition-all bg-green-600 hover:opacity-90 active:scale-95">
                      {t(lang, "markClean") || "Mark Clean"}
                    </button>
                  ) : (
                    <button onClick={() => handleUpdateStatus(table.id, "available")}
                      className="flex-1 py-md rounded-2xl font-bold text-sm text-white transition-all bg-green-600 hover:opacity-90 active:scale-95">
                      {t(lang, "makeFree") || "Make Free"}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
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
