"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import BottomNav from "@/components/shared/BottomNav";

type OrderStatus = "new" | "preparing" | "ready" | "completed" | "cancelled";

interface Order {
  id: string;
  status: OrderStatus;
  total: number;
  estimatedWaitMins: number;
  createdAt: string;
  table?: { number: string } | null;
  items: { name: string; qty: number; price: number }[];
}

const STATUS_STEP: Record<OrderStatus, number> = {
  new: 0,
  preparing: 1,
  ready: 2,
  completed: 3,
  cancelled: -1,
};

const steps = [
  { id: "new",       label: "Order Placed",       icon: "receipt_long"   },
  { id: "preparing", label: "Kitchen Preparing",   icon: "skillet"        },
  { id: "ready",     label: "Ready to Serve",      icon: "room_service"   },
  { id: "completed", label: "Completed",           icon: "check_circle"   },
];

function OrderStatusContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOrder = async () => {
    if (!orderId) return;
    try {
      const res = await fetch(`/api/orders/${orderId}`);
      if (!res.ok) throw new Error("Order not found");
      const data = await res.json();
      setOrder(data.order);
    } catch (e) {
      setError("Could not load order. Please check your order ID.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    // Poll every 10 seconds for live status updates
    const interval = setInterval(fetchOrder, 10000);
    return () => clearInterval(interval);
  }, [orderId]);

  const activeStep = order ? (STATUS_STEP[order.status] ?? 0) : 0;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-md">
          <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "40px" }}>progress_activity</span>
          <p className="text-on-surface-variant font-bold">Loading your order…</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-lg text-center">
        <div>
          <span className="material-symbols-outlined text-error mb-md block" style={{ fontSize: "48px" }}>error_outline</span>
          <p className="font-bold text-lg mb-sm">Order Not Found</p>
          <p className="text-on-surface-variant mb-xl">{error || "No order ID provided."}</p>
          <Link href="/menu" className="px-lg py-sm rounded-2xl font-bold text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            Back to Menu
          </Link>
        </div>
      </div>
    );
  }

  const currentStep = steps[activeStep] ?? steps[0];

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen pt-16 pb-24 px-lg flex flex-col items-center max-w-[600px] mx-auto">
      {/* Header */}
      <header className="w-full flex items-center justify-between py-md mb-xl fixed top-0 left-0 right-0 max-w-[600px] mx-auto px-lg"
        style={{ backgroundColor: "var(--color-background)", zIndex: 10 }}>
        <Link href="/menu" className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high -ml-sm">
          <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>close</span>
        </Link>
        <span className="font-label-md font-bold text-center flex-1">
          Order #{order.id.slice(-6).toUpperCase()}
        </span>
        <div className="w-10" />
      </header>

      <div className="w-full pt-12">
        {/* Hero */}
        <div className="text-center mb-xl w-full">
          <div className="relative inline-flex items-center justify-center mb-md">
            {order.status !== "completed" && (
              <div className="absolute inset-0 rounded-full animate-ping opacity-20"
                style={{ backgroundColor: "var(--color-primary)", animationDuration: "2s" }} />
            )}
            <div className="relative w-24 h-24 rounded-full flex items-center justify-center shadow-lg"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              <span className="material-symbols-outlined text-white" style={{ fontSize: "40px", fontVariationSettings: "'FILL' 1" }}>
                {currentStep.icon}
              </span>
            </div>
          </div>

          <h1 className="font-display-md text-2xl font-bold mt-sm" style={{ color: "var(--color-primary)" }}>
            {currentStep.label}
          </h1>
          <p className="text-body-md mt-xs" style={{ color: "var(--color-on-surface-variant)" }}>
            {order.status === "new" && "Your order has been received!"}
            {order.status === "preparing" && "The chef is preparing your meal with care."}
            {order.status === "ready" && "Your order is ready to be served! 🎉"}
            {order.status === "completed" && "Enjoy your meal! Come back soon."}
          </p>

          {order.table && (
            <div className="inline-flex items-center gap-xs mt-sm px-md py-xs rounded-full"
              style={{ backgroundColor: "var(--color-secondary-container)", color: "var(--color-on-secondary-container)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>table_restaurant</span>
              <span className="font-bold text-sm">Table {order.table.number}</span>
            </div>
          )}
        </div>

        {/* Timeline */}
        <div className="w-full bg-surface-container-lowest rounded-3xl p-xl shadow-sm border border-outline-variant mb-lg">
          <div className="relative">
            <div className="absolute left-[15px] top-4 bottom-4 w-1 bg-surface-container-high rounded-full" />
            <div className="absolute left-[15px] top-4 w-1 rounded-full transition-all duration-1000"
              style={{
                height: `${(activeStep / (steps.length - 1)) * 100}%`,
                background: "linear-gradient(to bottom, var(--color-primary), var(--color-secondary))"
              }} />
            <div className="space-y-xl relative">
              {steps.map((step, idx) => {
                const isCompleted = idx <= activeStep;
                const isActive = idx === activeStep;
                return (
                  <div key={step.id} className="flex items-center gap-md relative">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center z-10 transition-colors duration-500"
                      style={{
                        backgroundColor: isCompleted
                          ? (isActive ? "var(--color-primary)" : "var(--color-primary-container)")
                          : "var(--color-surface-container-high)",
                        boxShadow: isActive ? "0 0 0 4px rgba(158,61,0,0.15)" : "none"
                      }}>
                      <span className="material-symbols-outlined"
                        style={{
                          fontSize: "16px",
                          color: isCompleted ? (isActive ? "white" : "var(--color-on-primary-container)") : "var(--color-on-surface-variant)",
                          fontVariationSettings: "'FILL' 1"
                        }}>
                        {isCompleted ? "check" : "radio_button_unchecked"}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-base transition-colors"
                        style={{ color: isCompleted ? "var(--color-on-background)" : "var(--color-on-surface-variant)" }}>
                        {step.label}
                      </p>
                    </div>
                    {isActive && (
                      <span className="text-xs font-bold uppercase tracking-wider px-sm py-[2px] rounded-full animate-pulse"
                        style={{ backgroundColor: "rgba(158,61,0,0.1)", color: "var(--color-primary)" }}>
                        Now
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="w-full bg-surface-container-lowest rounded-3xl p-xl border border-outline-variant">
          <h2 className="font-headline-md text-lg mb-md">Order Summary</h2>
          <div className="space-y-sm mb-md">
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between items-center text-sm">
                <span className="font-bold">{item.qty}× {item.name}</span>
                <span className="font-price-display" style={{ color: "var(--color-primary)" }}>
                  {(item.price * item.qty).toLocaleString()} DZD
                </span>
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center pt-md font-bold"
            style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
            <span>Total</span>
            <span style={{ color: "var(--color-primary)", fontFamily: "var(--font-geist), monospace", fontSize: "18px" }}>
              {order.total.toLocaleString()} DZD
            </span>
          </div>
          {order.estimatedWaitMins && order.status !== "completed" && (
            <div className="mt-md pt-md flex items-center gap-sm"
              style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
              <span className="material-symbols-outlined" style={{ color: "var(--color-on-surface-variant)", fontSize: "18px" }}>schedule</span>
              <span className="text-sm" style={{ color: "var(--color-on-surface-variant)" }}>
                Estimated wait: <b>{order.estimatedWaitMins} min</b>
              </span>
            </div>
          )}
        </div>
      </div>

      <BottomNav cartCount={0} />
    </div>
  );
}

export default function OrderStatusPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-md">
          <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "40px" }}>progress_activity</span>
          <p className="text-on-surface-variant font-bold">Loading your order status...</p>
        </div>
      </div>
    }>
      <OrderStatusContent />
    </Suspense>
  );
}
