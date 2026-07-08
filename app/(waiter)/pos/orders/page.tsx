"use client";

import { useState, useEffect } from "react";

interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

interface Order {
  id: string;
  table?: { number: string } | null;
  status: string;
  orderType: string;
  total: number;
  paidAt: string | null;
  createdAt: string;
  items: OrderItem[];
}

export default function WaiterOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch("/api/kitchen/orders");
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleCancelOrder = async (orderId: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      if (res.ok) {
        showToast("Order cancelled successfully!");
        fetchOrders();
      } else {
        const data = await res.json();
        showToast(`❌ ${data.error || "Failed to cancel order"}`);
      }
    } catch {
      showToast("❌ Error cancelling order");
    }
  };

  const handleServeOrder = async (orderId: string) => {
    try {
      const res = await fetch(`/api/kitchen/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (res.ok) {
        showToast("Order marked as served!");
        fetchOrders();
      } else {
        showToast("❌ Failed to serve order");
      }
    } catch {
      showToast("❌ Error updating order");
    }
  };

  const handlePayOrder = async (orderId: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pay" }),
      });
      if (res.ok) {
        showToast("Payment recorded! Table is now free.");
        fetchOrders();
      } else {
        const data = await res.json();
        showToast(`❌ ${data.error || "Failed to record payment"}`);
      }
    } catch {
      showToast("❌ Error recording payment");
    }
  };

  const filteredOrders = filter === "all" 
    ? orders 
    : orders.filter((o) => o.status === filter);

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "new":
        return { bg: "bg-orange-100", text: "text-orange-700", border: "border-orange-200", label: "New" };
      case "preparing":
        return { bg: "bg-amber-100", text: "text-amber-700", border: "border-amber-200", label: "Preparing" };
      case "ready":
        return { bg: "bg-green-100", text: "text-green-700", border: "border-green-200", label: "Ready" };
      case "completed":
        return { bg: "bg-slate-100", text: "text-slate-700", border: "border-slate-200", label: "Completed" };
      case "cancelled":
        return { bg: "bg-red-100", text: "text-red-700", border: "border-red-200", label: "Cancelled" };
      default:
        return { bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200", label: status };
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-container flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-container pb-[90px] p-md">
      <div className="flex justify-between items-center mb-md">
        <h1 className="font-display-md text-xl font-bold">POS Orders</h1>
        <button onClick={fetchOrders} className="w-8 h-8 rounded-full flex items-center justify-center bg-surface-container-high hover:bg-surface-container-highest transition-all">
          <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: "20px" }}>refresh</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-xs overflow-x-auto hide-scrollbar mb-md">
        {["all", "new", "preparing", "ready", "completed", "cancelled"].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-md py-xs rounded-full font-bold text-xs capitalize whitespace-nowrap border transition-all ${
              filter === tab
                ? "bg-primary text-white border-primary"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant hover:bg-surface-container-high"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-background rounded-2xl p-xl text-center border border-outline-variant flex flex-col items-center justify-center text-on-surface-variant min-h-[300px]">
          <span className="material-symbols-outlined mb-sm opacity-45" style={{ fontSize: "48px" }}>receipt_long</span>
          <p className="font-bold">No orders found</p>
          <p className="text-xs opacity-75 mt-[2px]">There are no {filter !== "all" ? filter : ""} orders yet.</p>
        </div>
      ) : (
        <div className="space-y-sm">
          {filteredOrders.map((order) => {
            const status = getStatusStyle(order.status);
            const timeStr = new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const itemQty = order.items.reduce((sum, item) => sum + item.qty, 0);

            return (
              <div key={order.id} className="bg-background rounded-2xl p-md border border-outline-variant shadow-sm flex flex-col gap-md">
                {/* Header */}
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-base text-tertiary">
                      {order.orderType === "dine-in" && order.table
                        ? `Table ${order.table.number}`
                        : "Takeaway Order"}
                    </h3>
                    <p className="text-[10px] text-on-surface-variant font-mono mt-xs">#{order.id.slice(-6).toUpperCase()} • {timeStr}</p>
                  </div>
                  <span className={`px-sm py-[2px] rounded-full text-[10px] font-bold border uppercase tracking-wider ${status.bg} ${status.text} ${status.border}`}>
                    {status.label}
                  </span>
                </div>

                {/* Items */}
                <div className="border-t border-b border-outline-variant py-sm space-y-xs">
                  {order.items.map((item, index) => (
                    <div key={index} className="flex justify-between text-xs">
                      <span className="font-medium">{item.qty}x {item.name}</span>
                      <span className="font-mono text-on-surface-variant">{(item.price * item.qty).toLocaleString()} DZD</span>
                    </div>
                  ))}
                </div>

                {/* Footer / Bill & Actions */}
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-[10px] text-on-surface-variant font-semibold uppercase">Total</p>
                    <p className="font-price-display font-bold text-base text-primary">{order.total.toLocaleString()} DZD</p>
                  </div>
                  <div className="flex gap-xs">
                    {/* Cancel Action */}
                    {order.status === "new" && (
                      <button
                        onClick={() => handleCancelOrder(order.id)}
                        className="px-sm py-xs rounded-xl font-bold text-xs border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 transition-colors flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>cancel</span>
                        Cancel
                      </button>
                    )}

                    {/* Serve Action */}
                    {order.status === "ready" && (
                      <button
                        onClick={() => handleServeOrder(order.id)}
                        className="px-sm py-xs rounded-xl font-bold text-xs bg-green-600 text-white hover:bg-green-700 transition-colors flex items-center gap-1 shadow-sm"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>room_service</span>
                        Serve
                      </button>
                    )}

                    {/* Pay Bill Action */}
                    {["ready", "completed"].includes(order.status) && !order.paidAt && (
                      <button
                        onClick={() => handlePayOrder(order.id)}
                        className="px-sm py-xs rounded-xl font-bold text-xs bg-cyan-600 text-white hover:bg-cyan-700 transition-colors flex items-center gap-1 shadow-sm"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>payments</span>
                        Pay Bill
                      </button>
                    )}

                    {order.paidAt && (
                      <div className="flex items-center gap-xs text-[10px] font-bold text-cyan-600 bg-cyan-50 px-sm py-[2px] rounded-full border border-cyan-100">
                        <span className="material-symbols-outlined" style={{ fontSize: "12px" }}>payments</span>
                        PAID
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white bg-primary">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
