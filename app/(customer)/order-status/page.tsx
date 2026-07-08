"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import BottomNav from "@/components/shared/BottomNav";
import { t, isRTL, type Lang } from "@/lib/translations";
import { playAlert, unlockAudio } from "@/lib/sounds";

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

/** Live elapsed time hook — updates every second */
function useElapsed(createdAt?: string): string {
  const [elapsed, setElapsed] = useState("");
  useEffect(() => {
    if (!createdAt) return;
    const update = () => {
      const diffMs = Date.now() - new Date(createdAt).getTime();
      const totalSecs = Math.floor(diffMs / 1000);
      const mins = Math.floor(totalSecs / 60);
      const secs = totalSecs % 60;
      if (mins === 0) setElapsed(`${secs}s`);
      else setElapsed(`${mins}m ${secs}s`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [createdAt]);
  return elapsed;
}

function OrderStatusContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lang, setLang] = useState<Lang>("fr");
  const tl = (key: Parameters<typeof t>[1]) => t(lang, key);
  const rtl = isRTL(lang);
  const elapsed = useElapsed(order?.createdAt);
  const [prevStatus, setPrevStatus] = useState<OrderStatus | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    const savedLang = localStorage.getItem("naklo_lang") as Lang | null;
    if (savedLang) setLang(savedLang);
  }, []);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/admin/settings", { credentials: "same-origin" });
        if (!res.ok) return;
        const data = await res.json();
        setSoundEnabled(data.restaurant?.settings?.notifSoundAlerts ?? true);
      } catch {
        // ignore
      }
    };
    const unlockOnInteraction = () => {
      unlockAudio();
    };
    window.addEventListener("pointerdown", unlockOnInteraction, { once: true });
    window.addEventListener("keydown", unlockOnInteraction, { once: true });
    loadSettings();
    return () => {
      window.removeEventListener("pointerdown", unlockOnInteraction);
      window.removeEventListener("keydown", unlockOnInteraction);
    };
  }, []);

  const fetchOrder = async () => {
    if (!orderId) return;
    try {
      const res = await fetch(`/api/orders/${orderId}`);
      if (!res.ok) throw new Error("Order not found");
      const data = await res.json();
      const fetchedOrder = data.order;
      setOrder(fetchedOrder);

      if (prevStatus && prevStatus !== fetchedOrder.status && fetchedOrder.status === "ready" && soundEnabled) {
        await unlockAudio();
        await playAlert("ready");
      }
      setPrevStatus(fetchedOrder.status);
    } catch {
      setError("Could not load order. Please check your order ID.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async () => {
    const msg = lang === "ar" 
      ? "هل أنت متأكد من إلغاء الطلب؟" 
      : lang === "en" 
      ? "Are you sure you want to cancel this order?" 
      : "Êtes-vous sûr de vouloir annuler cette commande ?";
    if (!confirm(msg)) return;

    setIsCancelling(true);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      if (res.ok) {
        fetchOrder();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to cancel order");
      }
    } catch {
      alert("Network error");
    } finally {
      setIsCancelling(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    // Poll every 5 seconds for continuous live updates
    const interval = setInterval(fetchOrder, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  // Step definitions with translated labels
  const steps = [
    {
      id: "new",
      label: lang === "ar" ? "تم استلام الطلب" : lang === "en" ? "Order Placed" : "Commande reçue",
      icon: "receipt_long",
    },
    {
      id: "preparing",
      label: lang === "ar" ? "جارٍ التحضير" : lang === "en" ? "Kitchen Preparing" : "En préparation",
      icon: "skillet",
    },
    {
      id: "ready",
      label: lang === "ar" ? "جاهز للتقديم" : lang === "en" ? "Ready to Serve" : "Prêt à servir",
      icon: "room_service",
    },
    {
      id: "completed",
      label: lang === "ar" ? "مكتمل" : lang === "en" ? "Completed" : "Terminé",
      icon: "check_circle",
    },
  ];

  const activeStep = order ? (STATUS_STEP[order.status] ?? 0) : 0;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-md">
          <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "40px" }}>progress_activity</span>
          <p className="text-on-surface-variant font-bold">{tl("loading")}</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-lg text-center">
        <div>
          <span className="material-symbols-outlined text-error mb-md block" style={{ fontSize: "48px" }}>error_outline</span>
          <p className="font-bold text-lg mb-sm">
            {lang === "ar" ? "الطلب غير موجود" : lang === "en" ? "Order Not Found" : "Commande introuvable"}
          </p>
          <p className="text-on-surface-variant mb-xl">{error || tl("error")}</p>
          <Link href="/menu" className="px-lg py-sm rounded-2xl font-bold text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            {lang === "ar" ? "العودة للقائمة" : lang === "en" ? "Back to Menu" : "Retour au menu"}
          </Link>
        </div>
      </div>
    );
  }

  const currentStep = steps[activeStep] ?? steps[0];

  const statusSubtitle =
    order.status === "new"
      ? (lang === "ar" ? "تم استلام طلبك!" : lang === "en" ? "Your order has been received!" : "Votre commande a été reçue !")
      : order.status === "preparing"
      ? (lang === "ar" ? "الشيف يجهّز وجبتك بعناية." : lang === "en" ? "The chef is preparing your meal with care." : "Le chef prépare votre repas avec soin.")
      : order.status === "ready"
      ? (lang === "ar" ? "طلبك جاهز للتقديم! 🎉" : lang === "en" ? "Your order is ready to be served! 🎉" : "Votre commande est prête à servir ! 🎉")
      : order.status === "completed"
      ? (lang === "ar" ? "بالهناء والشفاء! نراك قريباً." : lang === "en" ? "Enjoy your meal! Come back soon." : "Bon appétit ! À bientôt.")
      : order.status === "cancelled"
      ? (lang === "ar" ? "تم إلغاء الطلب بنجاح." : lang === "en" ? "Your order has been cancelled." : "Votre commande a été annulée.")
      : "";

  return (
    <div
      className="bg-background text-on-background font-body-md min-h-screen pt-16 pb-24 px-lg flex flex-col items-center max-w-[600px] mx-auto"
      dir={rtl ? "rtl" : "ltr"}
    >
      {/* Header */}
      <header
        className="w-full flex items-center justify-between py-md mb-xl fixed top-0 left-0 right-0 max-w-[600px] mx-auto px-lg"
        style={{ backgroundColor: "var(--color-background)", zIndex: 10 }}
      >
        <Link href="/menu" className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high -ml-sm">
          <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>close</span>
        </Link>
        <span className="font-label-md font-bold text-center flex-1">
          {lang === "ar" ? "طلب" : lang === "en" ? "Order" : "Commande"} #{order.id.slice(-6).toUpperCase()}
        </span>
        <div className="w-10" />
      </header>

      <div className="w-full pt-12">
        {/* Hero */}
        <div className="text-center mb-xl w-full">
          <div className="relative inline-flex items-center justify-center mb-md">
            {order.status !== "completed" && (
              <div
                className="absolute inset-0 rounded-full animate-ping opacity-20"
                style={{ backgroundColor: "var(--color-primary)", animationDuration: "2s" }}
              />
            )}
            <div
              className="relative w-24 h-24 rounded-full flex items-center justify-center shadow-lg"
              style={{ 
                background: order.status === "cancelled" 
                  ? "linear-gradient(135deg, var(--color-error), #f87171)" 
                  : "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" 
              }}
            >
              <span
                className="material-symbols-outlined text-white"
                style={{ fontSize: "40px", fontVariationSettings: "'FILL' 1" }}
              >
                {order.status === "cancelled" ? "cancel" : currentStep.icon}
              </span>
            </div>
          </div>
 
          <h1 
            className="font-display-md text-2xl font-bold mt-sm" 
            style={{ color: order.status === "cancelled" ? "var(--color-error)" : "var(--color-primary)" }}
          >
            {order.status === "cancelled" 
              ? (lang === "ar" ? "تم إلغاء الطلب" : lang === "en" ? "Order Cancelled" : "Commande annulée") 
              : currentStep.label}
          </h1>
          <p className="text-body-md mt-xs" style={{ color: "var(--color-on-surface-variant)" }}>
            {statusSubtitle}
          </p>

          {/* Live elapsed counter */}
          {order.status !== "completed" && elapsed && (
            <div className="inline-flex items-center gap-xs mt-sm px-md py-xs rounded-full"
              style={{ backgroundColor: "rgba(158,61,0,0.08)", color: "var(--color-primary)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>timer</span>
              <span className="font-mono font-bold text-sm">{elapsed}</span>
            </div>
          )}

          {order.table && (
            <div
              className="inline-flex items-center gap-xs mt-sm px-md py-xs rounded-full"
              style={{
                backgroundColor: "var(--color-secondary-container)",
                color: "var(--color-on-secondary-container)",
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
                table_restaurant
              </span>
              <span className="font-bold text-sm">
                {lang === "ar" ? "طاولة" : lang === "en" ? "Table" : "Table"} {order.table.number}
              </span>
            </div>
          )}
        </div>

        {/* Timeline */}
        {order.status !== "cancelled" ? (
          <div className="w-full bg-surface-container-lowest rounded-3xl p-xl shadow-sm border border-outline-variant mb-lg">
            <div className="relative">
              <div className="absolute left-[15px] top-4 bottom-4 w-1 bg-surface-container-high rounded-full" />
              <div
                className="absolute left-[15px] top-4 w-1 rounded-full transition-all duration-1000"
                style={{
                  height: `${(activeStep / (steps.length - 1)) * 100}%`,
                  background: "linear-gradient(to bottom, var(--color-primary), var(--color-secondary))",
                }}
              />
              <div className="space-y-xl relative">
                {steps.map((step, idx) => {
                  const isCompleted = idx <= activeStep;
                  const isActive = idx === activeStep;
                  return (
                    <div key={step.id} className="flex items-center gap-md relative">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center z-10 transition-colors duration-500"
                        style={{
                          backgroundColor: isCompleted
                            ? isActive ? "var(--color-primary)" : "var(--color-primary-container)"
                            : "var(--color-surface-container-high)",
                          boxShadow: isActive ? "0 0 0 4px rgba(158,61,0,0.15)" : "none",
                        }}
                      >
                        <span
                          className="material-symbols-outlined"
                          style={{
                            fontSize: "16px",
                            color: isCompleted
                              ? isActive ? "white" : "var(--color-on-primary-container)"
                              : "var(--color-on-surface-variant)",
                            fontVariationSettings: "'FILL' 1",
                          }}
                        >
                          {isCompleted ? "check" : "radio_button_unchecked"}
                        </span>
                      </div>
                      <div className="flex-1">
                        <p
                          className="font-bold text-base transition-colors"
                          style={{ color: isCompleted ? "var(--color-on-background)" : "var(--color-on-surface-variant)" }}
                        >
                          {step.label}
                        </p>
                      </div>
                      {isActive && (
                        <span
                          className="text-xs font-bold uppercase tracking-wider px-sm py-[2px] rounded-full animate-pulse"
                          style={{ backgroundColor: "rgba(158,61,0,0.1)", color: "var(--color-primary)" }}
                        >
                          {lang === "ar" ? "الآن" : lang === "en" ? "Now" : "En cours"}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full bg-red-50 border border-red-200 rounded-3xl p-xl text-center mb-lg text-red-800">
            <p className="font-bold text-sm">
              {lang === "ar" ? "تم إلغاء هذا الطلب." : lang === "en" ? "This order has been cancelled." : "Cette commande a été annulée."}
            </p>
          </div>
        )}

        {/* Order Summary */}
        <div className="w-full bg-surface-container-lowest rounded-3xl p-xl border border-outline-variant">
          <h2 className="font-headline-md text-lg mb-md">
            {lang === "ar" ? "ملخص الطلب" : lang === "en" ? "Order Summary" : "Résumé de commande"}
          </h2>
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
          <div
            className="flex justify-between items-center pt-md font-bold"
            style={{ borderTop: "1px solid var(--color-outline-variant)" }}
          >
            <span>{lang === "ar" ? "المجموع" : lang === "en" ? "Total" : "Total"}</span>
            <span style={{ color: "var(--color-primary)", fontFamily: "var(--font-geist), monospace", fontSize: "18px" }}>
              {order.total.toLocaleString()} DZD
            </span>
          </div>
          {order.estimatedWaitMins && order.status !== "completed" && order.status !== "cancelled" && (
            <div
              className="mt-md pt-md flex items-center gap-sm"
              style={{ borderTop: "1px solid var(--color-outline-variant)" }}
            >
              <span className="material-symbols-outlined" style={{ color: "var(--color-on-surface-variant)", fontSize: "18px" }}>schedule</span>
              <span className="text-sm" style={{ color: "var(--color-on-surface-variant)" }}>
                {lang === "ar" ? "وقت الانتظار المتوقع:" : lang === "en" ? "Estimated wait:" : "Attente estimée :"}{" "}
                <b>{order.estimatedWaitMins} min</b>
              </span>
            </div>
          )}
        </div>

        {/* Cancel Order Action */}
        {order.status === "new" && (
          <button
            onClick={handleCancelOrder}
            disabled={isCancelling}
            className="w-full py-md mt-lg rounded-2xl font-bold text-red-600 bg-red-50 border border-red-200 transition-all hover:bg-red-100 disabled:opacity-50 active:scale-[0.98] flex items-center justify-center gap-xs"
          >
            <span className="material-symbols-outlined text-sm">cancel</span>
            {lang === "ar" ? "إلغاء الطلب" : lang === "en" ? "Cancel Order" : "Annuler la commande"}
          </button>
        )}
      </div>

      <BottomNav cartCount={0} />
    </div>
  );
}

export default function OrderStatusPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-md">
            <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "40px" }}>progress_activity</span>
            <p className="text-on-surface-variant font-bold">Loading your order status...</p>
          </div>
        </div>
      }
    >
      <OrderStatusContent />
    </Suspense>
  );
}
