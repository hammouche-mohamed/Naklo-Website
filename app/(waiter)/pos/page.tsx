"use client";

import { useState, useEffect } from "react";

type TableStatus = "available" | "occupied" | "cleaning";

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
}

type CartItem = { id: string; name: string; price: number; qty: number };

export default function WaiterPOSPage() {
  const [activeTable, setActiveTable] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tables, setTables] = useState<Table[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [showAddItemDrawer, setShowAddItemDrawer] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showFireConfirm, setShowFireConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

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
      const res = await fetch("/api/admin/menu");
      if (res.ok) {
        const data = await res.json();
        const allItems = data.categories.flatMap((cat: any) => cat.items || []);
        setMenuItems(allItems);
      }
    } catch {}
  };

  useEffect(() => {
    fetchTables();
    fetchMenu();
    // Poll tables every 10 seconds for real-time occupancy updates
    const interval = setInterval(fetchTables, 10000);
    return () => clearInterval(interval);
  }, []);

  const selectedTable = tables.find((t) => t.id === activeTable);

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

  const handleFireOrder = async () => {
    if (cart.length === 0 || !activeTable || !selectedTable) { showToast("Add items first!"); return; }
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
        showToast(`🔥 Order fired to kitchen for Table ${selectedTable.number}!`);
        setCart([]);
        setShowAddItemDrawer(false);
        setShowFireConfirm(false);
        fetchTables();
      } else {
        showToast("❌ Failed to fire order");
      }
    } catch {
      showToast("❌ Network error");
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
        showToast("Table marked as clean and available");
        fetchTables();
      }
    } catch {
      showToast("❌ Error updating table status");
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
        showToast("Table closed and set to cleaning");
        fetchTables();
      }
    } catch {
      showToast("❌ Error closing table");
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
    <div className="h-full bg-surface-container relative overflow-hidden">
      <div className="p-md pb-[90px]">
        <div className="flex items-center justify-between mb-md">
          <h2 className="font-bold text-on-surface-variant uppercase tracking-widest text-sm">Floor Map</h2>
          <div className="flex items-center gap-md text-xs font-bold text-on-surface-variant">
            <span className="flex items-center gap-xs"><span className="w-3 h-3 rounded-full bg-amber-400" />Occupied</span>
            <span className="flex items-center gap-xs"><span className="w-3 h-3 rounded-full bg-green-500" />Free</span>
            <span className="flex items-center gap-xs"><span className="w-3 h-3 rounded-full bg-blue-400" />Cleaning</span>
          </div>
        </div>

        {/* Table Grid */}
        <div className="grid grid-cols-3 gap-sm">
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
                className="aspect-square rounded-2xl flex flex-col items-center justify-center p-sm relative transition-all active:scale-95 shadow-sm border-2"
                style={{
                  backgroundColor: table.status === "available" ? "var(--color-surface-container-lowest)" :
                                   table.status === "occupied" ? "rgba(254,165,32,0.1)" : "rgba(59,130,246,0.1)",
                  borderColor: table.status === "available" ? "var(--color-outline-variant)" :
                               table.status === "occupied" ? "#fea520" : "#3b82f6",
                  color: table.status === "available" ? "var(--color-on-surface)" :
                         table.status === "occupied" ? "#9e3d00" : "#1d4ed8",
                }}>
                <span className="font-display-md text-3xl font-bold">{table.number}</span>
                {table.status === "occupied" && (
                  <div className="absolute bottom-sm w-full text-center">
                    <span className="block text-[10px] font-bold opacity-70">{timeText}</span>
                    <span className="block text-xs font-bold font-price-display">{billSum.toLocaleString()}</span>
                  </div>
                )}
                {table.status === "cleaning" && (
                  <span className="material-symbols-outlined absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-20" style={{ fontSize: "40px" }}>cleaning_services</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* POS Sliding Drawer */}
      <div className={`fixed inset-x-0 bottom-[80px] h-[75vh] bg-background rounded-t-3xl shadow-[0_-10px_40px_rgba(0,0,0,0.15)] transition-transform duration-300 z-40 border-t border-outline-variant flex flex-col ${activeTable ? "translate-y-0" : "translate-y-full"}`}>
        <div className="w-full flex justify-center py-sm cursor-pointer" onClick={() => setActiveTable(null)}>
          <div className="w-12 h-1.5 rounded-full bg-outline-variant" />
        </div>

        {selectedTable && (
          <div className="px-lg flex-1 flex flex-col overflow-hidden pb-md">
            <div className="flex justify-between items-center mb-md pb-md border-b border-outline-variant">
              <div>
                <h3 className="font-display-md text-3xl font-bold text-tertiary">Table {selectedTable.number}</h3>
                <span className="inline-block px-xs py-[2px] rounded uppercase text-[10px] font-bold bg-surface-container-high text-on-surface-variant mt-1">
                  {selectedTable.status}
                </span>
              </div>
              <div className="text-right">
                <p className="text-sm text-on-surface-variant">Current Bill</p>
                <p className="font-price-display font-bold text-xl text-primary">{selectedTableBill.toLocaleString()} DZD</p>
              </div>
            </div>

            <div className="flex gap-sm mb-md">
              <button
                onClick={() => { setShowAddItemDrawer(true); }}
                className="flex-1 py-md rounded-xl bg-surface-container-low border border-outline-variant font-bold text-sm flex flex-col items-center justify-center gap-xs hover:bg-surface-container-high transition-colors text-on-surface">
                <span className="material-symbols-outlined text-primary">add_circle</span>
                Add Item
              </button>
              <button
                onClick={() => showToast("Receipt printing coming soon")}
                className="flex-1 py-md rounded-xl bg-surface-container-low border border-outline-variant font-bold text-sm flex flex-col items-center justify-center gap-xs hover:bg-surface-container-high transition-colors text-on-surface">
                <span className="material-symbols-outlined" style={{ color: "#16a34a" }}>print</span>
                Print Bill
              </button>
              {selectedTable.status === "occupied" && (
                <button
                  onClick={() => handleCloseTable(selectedTable.id)}
                  className="flex-1 py-md rounded-xl bg-surface-container-low border border-outline-variant font-bold text-sm flex flex-col items-center justify-center gap-xs hover:bg-red-50 transition-colors"
                  style={{ color: "var(--color-error)" }}>
                  <span className="material-symbols-outlined">table_restaurant</span>
                  Close Table
                </button>
              )}
              {selectedTable.status === "cleaning" && (
                <button
                  onClick={() => handleMarkClean(selectedTable.id)}
                  className="flex-1 py-md rounded-xl bg-surface-container-low border border-outline-variant font-bold text-sm flex flex-col items-center justify-center gap-xs hover:bg-green-50 transition-colors"
                  style={{ color: "#16a34a" }}>
                  <span className="material-symbols-outlined">done_all</span>
                  Mark Clean
                </button>
              )}
            </div>

            {/* Cart / Order Items */}
            {cart.length > 0 ? (
              <div className="flex-1 bg-surface-container-lowest border border-outline-variant rounded-2xl flex flex-col overflow-hidden mb-md">
                <div className="p-sm bg-surface-container-low font-bold text-xs uppercase tracking-widest text-on-surface-variant border-b border-outline-variant flex justify-between">
                  <span>New Items to Fire</span>
                  <span>{cart.reduce((a, c) => a + c.price * c.qty, 0).toLocaleString()} DZD</span>
                </div>
                <div className="flex-1 overflow-y-auto p-sm space-y-xs">
                  {cart.map((item) => (
                    <div key={item.id} className="flex justify-between items-center py-1">
                      <span>{item.qty}x {item.name}</span>
                      <div className="flex items-center gap-sm">
                        <span className="font-price-display font-bold">{(item.price * item.qty).toLocaleString()}</span>
                        <button onClick={() => removeFromCart(item.id)} className="w-6 h-6 rounded-full hover:bg-red-100 flex items-center justify-center" style={{ color: "var(--color-error)" }}>
                          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>remove</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-sm">
                  <button onClick={() => setShowFireConfirm(true)}
                    className="w-full py-md rounded-xl font-bold text-white shadow-md flex items-center justify-center gap-xs transition-all active:scale-95 hover:opacity-90"
                    style={{ background: "linear-gradient(135deg, #ea580c, #c2410c)" }}>
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
                    Fire {cart.reduce((a, c) => a + c.qty, 0)} Items to Kitchen
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 bg-surface-container-lowest border border-outline-variant rounded-2xl flex flex-col items-center justify-center text-on-surface-variant mb-md">
                <span className="material-symbols-outlined mb-sm opacity-50" style={{ fontSize: "40px" }}>receipt_long</span>
                <p className="font-bold text-sm opacity-80">No items added yet</p>
                <button onClick={() => setShowAddItemDrawer(true)} className="mt-sm text-xs font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
                  Add items →
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Items Drawer */}
      {showAddItemDrawer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ backgroundColor: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-lg bg-background rounded-t-3xl shadow-2xl max-h-[70vh] flex flex-col">
            <div className="flex justify-between items-center p-lg border-b border-outline-variant">
              <h2 className="font-bold text-xl">Add Items</h2>
              <button onClick={() => setShowAddItemDrawer(false)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container" style={{ color: "var(--color-on-surface-variant)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>close</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-lg grid grid-cols-2 gap-sm">
              {menuItems.map((item) => {
                const inCart = cart.find((c) => c.id === item.id);
                return (
                  <button key={item.id} onClick={() => addToCart(item)}
                    className="p-md rounded-2xl text-left border-2 transition-all active:scale-95"
                    style={inCart ? {
                      borderColor: "var(--color-primary)", backgroundColor: "rgba(158,61,0,0.06)",
                    } : { borderColor: "var(--color-outline-variant)", backgroundColor: "var(--color-surface-container)" }}>
                    <p className="font-bold text-sm">{item.name}</p>
                    <p className="font-price-display text-xs mt-1" style={{ color: "var(--color-primary)" }}>{item.price.toLocaleString()} DZD</p>
                    {inCart && <p className="text-[10px] font-bold mt-1" style={{ color: "var(--color-primary)" }}>×{inCart.qty} in cart</p>}
                  </button>
                );
              })}
            </div>
            {cart.length > 0 && (
              <div className="p-lg border-t border-outline-variant">
                <button onClick={() => { setShowAddItemDrawer(false); }}
                  className="w-full py-md rounded-2xl font-bold text-white"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                  Done ({cart.reduce((a, c) => a + c.qty, 0)} items)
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
            <h2 className="text-xl font-bold text-center mb-sm">Fire to Kitchen?</h2>
            <p className="text-sm text-center text-on-surface-variant mb-xl">
              {cart.reduce((a, c) => a + c.qty, 0)} items will be sent to the kitchen for Table {selectedTable?.number}.
            </p>
            <div className="flex gap-sm">
              <button onClick={() => setShowFireConfirm(false)}
                className="flex-1 py-md rounded-2xl font-bold border border-outline-variant hover:bg-surface-container transition-colors">
                Cancel
              </button>
              <button onClick={handleFireOrder}
                className="flex-1 py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95"
                style={{ background: "linear-gradient(135deg, #ea580c, #c2410c)" }}>
                🔥 Fire!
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
