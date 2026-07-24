"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import BottomNav from "@/components/shared/BottomNav";
import { t, isRTL, type Lang } from "@/lib/translations";
import { parseOpeningHours, isOpenNow } from "@/lib/openingHours";

interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  image?: string;
  menuItemId?: string;
}

// Cart is passed via sessionStorage since it's client-only (no DB for cart)
// Or better: read from localStorage
export default function CartPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [tipPercent, setTipPercent] = useState(0);
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [splitCount, setSplitCount] = useState(2);
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [isPlacing, setIsPlacing] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [restaurantSlug, setRestaurantSlug] = useState<string | null>(null);
  const [orderType, setOrderType] = useState<"dine-in" | "takeaway">("dine-in");
  const [takeawayMode, setTakeawayMode] = useState<"in-store" | "delivery">("in-store");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [closingMessage, setClosingMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "error" | "success" } | null>(null);
  const [lang, setLang] = useState<Lang>("fr");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const tl = (key: Parameters<typeof t>[1]) => t(lang, key);
  const rtl = isRTL(lang);

  const showToast = (msg: string, type: "error" | "success" = "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Load cart from localStorage (shared with the menu page)
  useEffect(() => {
    const stored = localStorage.getItem("naklo_cart");
    if (stored) setCart(JSON.parse(stored));
    const rId = localStorage.getItem("naklo_restaurant_id");
    if (rId) setRestaurantId(rId);
    const rSlug = localStorage.getItem("naklo_restaurant_slug");
    if (rSlug) setRestaurantSlug(rSlug);
    // Load saved language
    const savedLang = localStorage.getItem("naklo_lang") as Lang | null;
    if (savedLang) setLang(savedLang);
    // Load customer contact details
    const savedName = localStorage.getItem("naklo_customer_name");
    if (savedName) setCustomerName(savedName);
    const savedPhone = localStorage.getItem("naklo_customer_phone");
    if (savedPhone) setCustomerPhone(savedPhone);

    // Read order type cookie to default the toggle state
    const typeMatch = document.cookie.match(/(^| )naklo_order_type=([^;]+)/);
    if (typeMatch && typeMatch[2] === "takeaway") {
      setOrderType("takeaway");
    } else {
      setOrderType("dine-in");
    }
  }, []);

  useEffect(() => {
    const fetchOpenStatus = async () => {
      if (!restaurantSlug) return;
      try {
        const res = await fetch(`/api/restaurants/${encodeURIComponent(restaurantSlug)}/menu`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.table) {
          if (data.table.status === "available" || data.table.status === "AVAILABLE" || data.table.status === "FREE") {
            setCart([]);
            localStorage.removeItem("naklo_cart");
          }
        }
        const openingHours = data.restaurant?.settings?.openingHours;
        if (!openingHours) {
          setIsOpen(true);
          setClosingMessage(null);
          return;
        }

        const hours = parseOpeningHours(openingHours);
        const openNow = isOpenNow(hours);
        setIsOpen(openNow);
        setClosingMessage(openNow ? null : "The restaurant is currently closed. Please order during opening hours.");
      } catch {
        setIsOpen(true);
        setClosingMessage(null);
      }
    };

    fetchOpenStatus();
  }, [restaurantSlug]);

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
  const tip = Math.round((subtotal * tipPercent) / 100);
  const total = subtotal + tip;

  const removeFromCart = (id: string) => {
    setCart((prev) => {
      const updated = prev
        .map((c) => c.id === id ? { ...c, qty: c.qty - 1 } : c)
        .filter((c) => c.qty > 0);
      localStorage.setItem("naklo_cart", JSON.stringify(updated));
      return updated;
    });
  };

  const addToCart = (id: string) => {
    setCart((prev) => {
      const updated = prev.map((c) => c.id === id ? { ...c, qty: c.qty + 1 } : c);
      localStorage.setItem("naklo_cart", JSON.stringify(updated));
      return updated;
    });
  };

  const openConfirmModal = () => {
    if (!restaurantId || cart.length === 0) return;
    if (!isOpen) {
      showToast("The restaurant is currently closed. Please try again during opening hours.", "error");
      return;
    }
    const tableMatch = document.cookie.match(/(^| )naklo_table_id=([^;]+)/);
    const tableId = tableMatch ? tableMatch[2] : null;
    if (orderType === "dine-in" && !tableId) {
      showToast("Please scan a table QR code or choose Takeaway.", "error");
      return;
    }
    setShowConfirmModal(true);
  };

  const placeOrder = async () => {
    if (!restaurantId || cart.length === 0) return;

    if (!isOpen) {
      showToast("The restaurant is currently closed. Please try again during opening hours.", "error");
      return;
    }

    const tableMatch = document.cookie.match(/(^| )naklo_table_id=([^;]+)/);
    const tableId = tableMatch ? tableMatch[2] : null;

    if (orderType === "dine-in" && !tableId) {
      showToast("Please scan a table QR code or choose Takeaway.", "error");
      return;
    }

    if (orderType === "takeaway") {
      if (!customerPhone.trim()) {
        showToast(lang === "ar" ? "الرجاء إدخال رقم الهاتف." : lang === "fr" ? "Veuillez entrer votre numéro de téléphone." : "Please enter your phone number.", "error");
        return;
      }
      if (takeawayMode === "delivery" && !deliveryAddress.trim()) {
        showToast(lang === "ar" ? "الرجاء إدخال عنوان التوصيل." : lang === "fr" ? "Veuillez entrer votre adresse de livraison." : "Please enter your delivery address.", "error");
        return;
      }
    }

    setShowConfirmModal(false);
    setIsPlacing(true);
    try {
      let finalSpecialInstructions = specialInstructions;
      if (orderType === "takeaway") {
        const modeLabel = takeawayMode === "delivery" ? `Delivery - Address: ${deliveryAddress}` : "In Person (In Store)";
        const customerInfo = `[Customer: ${customerName.trim() || "N/A"} | Phone: ${customerPhone.trim()}]`;
        finalSpecialInstructions = `${customerInfo} [Takeaway: ${modeLabel}]${specialInstructions ? ` | ${specialInstructions}` : ""}`;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          tableId: orderType === "dine-in" ? tableId : null,
          orderType,
          specialInstructions: finalSpecialInstructions,
          items: cart.map((c) => ({ id: c.menuItemId || c.id, name: c.name, price: c.price, qty: c.qty })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        // Clear cart
        localStorage.removeItem("naklo_cart");
        setCart([]);
        setOrderId(data.order.id);
        if (orderType === "takeaway") {
          localStorage.setItem("naklo_customer_name", customerName.trim());
          localStorage.setItem("naklo_customer_phone", customerPhone.trim());
        }
      } else {
        showToast("Failed to place order. Please try again.", "error");
      }
    } catch (e) {
      showToast("Network error. Please try again.", "error");
    } finally {
      setIsPlacing(false);
    }
  };

  // Order placed success screen
  if (orderId) {
    return (
      <div className="bg-background text-on-background font-body-md min-h-screen flex flex-col items-center justify-center px-lg pb-24">
        <div className="text-center max-w-sm">
          <div className="w-28 h-28 rounded-full mx-auto mb-lg flex items-center justify-center shadow-xl"
            style={{ background: "linear-gradient(135deg, #16a34a, #15803d)" }}>
            <span className="material-symbols-outlined text-white" style={{ fontSize: "56px", fontVariationSettings: "'FILL' 1" }}>
              check_circle
            </span>
          </div>
          <h1 className="font-bold text-3xl mb-sm" style={{ color: "var(--color-on-background)" }}>Order Confirmed! 🎉</h1>
          <p className="text-on-surface-variant mb-xl">
            Your order #{orderId.slice(-6).toUpperCase()} has been sent to the kitchen.
          </p>
          <Link href={`/order-status?orderId=${orderId}`}
            className="w-full py-md rounded-2xl font-bold text-white flex items-center justify-center gap-sm mb-md"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>track_changes</span>
            Track My Order
          </Link>
          <Link href="/menu" className="block text-center font-bold py-sm"
            style={{ color: "var(--color-on-surface-variant)" }}>
            Back to Menu
          </Link>
        </div>
        <BottomNav cartCount={0} />
      </div>
    );
  }

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen pt-16 pb-32 px-lg max-w-[600px] mx-auto" dir={rtl ? "rtl" : "ltr"}>
      {/* Header */}
      <header className="fixed top-0 left-0 w-full z-50 flex items-center px-lg h-16 bg-background/95 backdrop-blur-md border-b border-outline-variant">
        <Link href="/menu" className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high -ml-sm">
          <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>arrow_back</span>
        </Link>
        <h1 className="font-headline-md ml-xs" style={{ fontSize: "20px" }}>Checkout</h1>
      </header>

      {cart.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-md text-on-surface-variant">
          <span className="material-symbols-outlined" style={{ fontSize: "56px", fontVariationSettings: "'FILL' 1", opacity: 0.3 }}>shopping_basket</span>
          <p className="font-bold text-lg opacity-60">Your cart is empty</p>
          <Link href="/menu" className="px-lg py-sm rounded-2xl font-bold text-white"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            Browse Menu
          </Link>
        </div>
      ) : (
        <>
          {/* Items List */}
          <section className="mt-xl">
            <h2 className="font-label-md font-bold uppercase tracking-wider mb-md" style={{ color: "var(--color-on-surface-variant)" }}>Your Order</h2>
            <div className="space-y-md">
              {cart.map((item) => (
                <div key={item.id} className="flex items-center gap-md pb-md border-b border-outline-variant">
                  {item.image ? (
                    <img src={item.image} alt={item.name} className="w-14 h-14 rounded-xl object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: "var(--color-surface-container)" }}>
                      <span className="material-symbols-outlined" style={{ color: "var(--color-on-surface-variant)", opacity: 0.5 }}>restaurant</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-base truncate">{item.name}</p>
                    <p className="text-sm font-bold" style={{ color: "var(--color-primary)", fontFamily: "var(--font-geist), monospace" }}>
                      {item.price.toLocaleString()} DZD
                    </p>
                  </div>
                  <div className="flex items-center gap-sm flex-shrink-0">
                    <button onClick={() => removeFromCart(item.id)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center transition-all active:scale-90"
                      style={{ backgroundColor: "var(--color-surface-container-high)" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>remove</span>
                    </button>
                    <span className="font-bold w-6 text-center" style={{ fontFamily: "var(--font-geist), monospace", color: "var(--color-primary)" }}>
                      {item.qty}
                    </span>
                    <button onClick={() => addToCart(item.id)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center transition-all active:scale-90"
                      style={{ backgroundColor: "var(--color-primary)", color: "white" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>add</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Link href="/menu" className="inline-flex items-center gap-xs mt-md font-bold transition-opacity hover:opacity-80" style={{ color: "var(--color-primary)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
              Add more items
            </Link>
          </section>

          {/* Order Type & Takeaway Selection */}
          <section className="mt-xl bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm">
            <h2 className="font-label-md font-bold uppercase tracking-wider mb-md" style={{ color: "var(--color-on-surface-variant)" }}>Order Type</h2>
            
            <div className="flex gap-sm mb-lg">
              <button
                type="button"
                onClick={() => setOrderType("dine-in")}
                className="flex-1 py-sm rounded-xl font-bold transition-all border flex items-center justify-center gap-xs cursor-pointer"
                style={{
                  backgroundColor: orderType === "dine-in" ? "var(--color-primary)" : "transparent",
                  borderColor: orderType === "dine-in" ? "var(--color-primary)" : "var(--color-outline-variant)",
                  color: orderType === "dine-in" ? "white" : "var(--color-on-surface)"
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>table_restaurant</span>
                Dine-In
              </button>
              <button
                type="button"
                onClick={() => setOrderType("takeaway")}
                className="flex-1 py-sm rounded-xl font-bold transition-all border flex items-center justify-center gap-xs cursor-pointer"
                style={{
                  backgroundColor: orderType === "takeaway" ? "var(--color-primary)" : "transparent",
                  borderColor: orderType === "takeaway" ? "var(--color-primary)" : "var(--color-outline-variant)",
                  color: orderType === "takeaway" ? "white" : "var(--color-on-surface)"
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>shopping_bag</span>
                Takeaway
              </button>
            </div>

            {orderType === "takeaway" && (
              <div className="space-y-md">
                {/* Customer Contact Details */}
                <div className="border-t border-outline-variant/50 pt-md grid grid-cols-1 md:grid-cols-2 gap-md">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-xs">
                      {lang === "ar" ? "الاسم الكامل" : lang === "fr" ? "Nom Complet" : "Full Name"}
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={lang === "ar" ? "أدخل اسمك..." : lang === "fr" ? "Entrez votre nom..." : "Enter your name..."}
                      className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm text-on-surface"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-xs">
                      {lang === "ar" ? "رقم الهاتف *" : lang === "fr" ? "Numéro de Téléphone *" : "Phone Number *"}
                    </label>
                    <input
                      required
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder={lang === "ar" ? "أدخل رقم هاتفك..." : lang === "fr" ? "Entrez votre numéro..." : "Enter your phone number..."}
                      className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm text-on-surface"
                    />
                  </div>
                </div>

                <div className="border-t border-outline-variant/50 pt-md mb-md">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-sm">
                    {lang === "ar" ? "خيار الاستلام" : lang === "fr" ? "Option de Retrait" : "Takeaway Option"}
                  </label>
                  <div className="flex gap-sm">
                    <button
                      type="button"
                      onClick={() => setTakeawayMode("in-store")}
                      className="flex-1 py-sm rounded-xl font-bold text-sm transition-all border cursor-pointer"
                      style={{
                        backgroundColor: takeawayMode === "in-store" ? "rgba(158,61,0,0.08)" : "transparent",
                        borderColor: takeawayMode === "in-store" ? "var(--color-primary)" : "var(--color-outline-variant)",
                        color: takeawayMode === "in-store" ? "var(--color-primary)" : "var(--color-on-surface)"
                      }}
                    >
                      {lang === "ar" ? "في المطعم" : lang === "fr" ? "Sur Place (Boutique)" : "In Person (Store)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTakeawayMode("delivery")}
                      className="flex-1 py-sm rounded-xl font-bold text-sm transition-all border cursor-pointer"
                      style={{
                        backgroundColor: takeawayMode === "delivery" ? "rgba(158,61,0,0.08)" : "transparent",
                        borderColor: takeawayMode === "delivery" ? "var(--color-primary)" : "var(--color-outline-variant)",
                        color: takeawayMode === "delivery" ? "var(--color-primary)" : "var(--color-on-surface)"
                      }}
                    >
                      {lang === "ar" ? "توصيل" : lang === "fr" ? "Livraison" : "Delivery"}
                    </button>
                  </div>
                </div>

                {takeawayMode === "delivery" && (
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-widest mb-xs">
                      {lang === "ar" ? "عنوان التوصيل" : lang === "fr" ? "Adresse de Livraison" : "Delivery Address"}
                    </label>
                    <input
                      required
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder={lang === "ar" ? "أدخل عنوان الشارع والمدينة..." : lang === "fr" ? "Entrez votre adresse..." : "Enter your street address, apartment, city..."}
                      className="w-full p-sm rounded-xl border border-outline-variant bg-surface-container-lowest focus:outline-none focus:border-primary text-sm text-on-surface"
                    />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Special Instructions */}
          <section className="mt-xl">
            <h2 className="font-label-md font-bold uppercase tracking-wider mb-sm" style={{ color: "var(--color-on-surface-variant)" }}>Special Instructions</h2>
            <textarea
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="Allergies, preferences, or any special request..."
              rows={3}
              className="w-full rounded-2xl text-sm focus:outline-none resize-none"
              style={{ padding: "12px 16px", backgroundColor: "var(--color-surface-container-lowest)", border: "1.5px solid var(--color-outline-variant)", color: "var(--color-on-surface)" }}
            />
          </section>

          {/* Tip Selector */}
          <section className="mt-xl bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm">
            <h2 className="font-label-md font-bold uppercase tracking-wider mb-md" style={{ color: "var(--color-on-surface-variant)" }}>Add a Tip</h2>
            <div className="flex gap-sm">
              {[0, 10, 15, 20].map((percent) => (
                <button
                  key={percent}
                  onClick={() => setTipPercent(percent)}
                  className="flex-1 py-sm rounded-xl font-bold transition-all border"
                  style={{
                    backgroundColor: tipPercent === percent ? "var(--color-primary)" : "transparent",
                    borderColor: tipPercent === percent ? "var(--color-primary)" : "var(--color-outline-variant)",
                    color: tipPercent === percent ? "white" : "var(--color-on-surface)"
                  }}
                >
                  {percent === 0 ? "No Tip" : `${percent}%`}
                </button>
              ))}
            </div>
          </section>

          {/* Order Breakdown */}
          <section className="mt-xl">
            <div className="space-y-sm text-sm" style={{ color: "var(--color-on-surface-variant)" }}>
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-price-display">{subtotal.toLocaleString()} DZD</span>
              </div>
              {tip > 0 && (
                <div className="flex justify-between">
                  <span>Tip ({tipPercent}%)</span>
                  <span className="font-price-display">{tip.toLocaleString()} DZD</span>
                </div>
              )}
            </div>
            <div className="flex justify-between items-center mt-md pt-md border-t border-outline-variant">
              <span className="font-headline-sm font-bold">Total</span>
              <div className="text-right">
                <span className="font-price-display font-bold text-xl block" style={{ color: "var(--color-on-background)" }}>
                  {total.toLocaleString()} DZD
                </span>
                <button onClick={() => setIsSplitModalOpen(true)}
                  className="text-xs font-bold hover:underline flex items-center justify-end gap-xs mt-1"
                  style={{ color: "var(--color-primary)" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>call_split</span>
                  Split Bill
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Footer */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 left-0 w-full p-lg bg-background/95 backdrop-blur-md border-t border-outline-variant shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
          <div className="max-w-[600px] mx-auto">
            <button
              onClick={openConfirmModal}
              disabled={isPlacing || !isOpen}
              className="w-full py-md rounded-2xl font-bold text-white flex items-center justify-center gap-sm transition-all active:scale-95 shadow-md disabled:opacity-60"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", fontSize: "16px" }}
            >
              {isPlacing ? (
                <><span className="material-symbols-outlined animate-spin" style={{ fontSize: "20px" }}>progress_activity</span> Placing Order…</>
              ) : !isOpen ? (
                <><span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>lock</span> Closed</>
              ) : (
                <><span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>receipt_long</span> Review & Confirm — {total.toLocaleString()} DZD</>
              )}
            </button>
            {!isOpen && closingMessage && (
              <p className="mt-3 text-center text-sm font-bold text-error">{closingMessage}</p>
            )}
          </div>
        </div>
      )}

      {/* ── CONFIRM ORDER MODAL ── */}
      {showConfirmModal && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 9999, display: "flex", alignItems: "flex-end", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(6px)" }}
          onClick={() => setShowConfirmModal(false)}
        >
          <div
            style={{ background: "var(--color-background)", borderRadius: "28px 28px 0 0", padding: "28px 24px 40px", width: "100%", maxWidth: 600, boxShadow: "0 -20px 60px rgba(0,0,0,0.2)" }}
            onClick={e => e.stopPropagation()}
          >
            {/* Handle bar */}
            <div style={{ width: 40, height: 4, borderRadius: 99, background: "var(--color-outline-variant)", margin: "0 auto 24px" }} />

            <h2 style={{ fontWeight: 800, fontSize: 22, marginBottom: 20, color: "var(--color-on-background)" }}>Confirm Your Order</h2>

            {/* Items summary */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
              {cart.map(item => (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14 }}>
                  <span style={{ color: "var(--color-on-surface)" }}>
                    <span style={{ fontWeight: 700, color: "var(--color-primary)", marginRight: 6 }}>{item.qty}×</span>
                    {item.name}
                  </span>
                  <span style={{ fontWeight: 700, fontFamily: "monospace", color: "var(--color-on-surface-variant)" }}>
                    {(item.price * item.qty).toLocaleString()} DZD
                  </span>
                </div>
              ))}
            </div>

            {/* Divider + Total */}
            <div style={{ borderTop: "1.5px solid var(--color-outline-variant)", paddingTop: 16, marginBottom: 24 }}>
              {tip > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--color-on-surface-variant)", marginBottom: 8 }}>
                  <span>Tip ({tipPercent}%)</span>
                  <span style={{ fontFamily: "monospace" }}>{tip.toLocaleString()} DZD</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 800, fontSize: 18, color: "var(--color-on-background)" }}>Total</span>
                <span style={{ fontWeight: 900, fontSize: 24, color: "var(--color-primary)", fontFamily: "monospace" }}>
                  {total.toLocaleString()} DZD
                </span>
              </div>
            </div>

            {/* Phone field — only for takeaway */}
            {orderType === "takeaway" && (
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-on-surface-variant)", marginBottom: 6 }}>
                  Phone Number *
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={e => setCustomerPhone(e.target.value)}
                  placeholder="Enter your phone number…"
                  style={{ width: "100%", padding: "12px 14px", borderRadius: 14, border: "1.5px solid var(--color-outline-variant)", background: "var(--color-surface-container-lowest)", fontSize: 15, color: "var(--color-on-surface)", boxSizing: "border-box", outline: "none" }}
                  autoFocus
                />
                {customerName.trim() === "" && (
                  <div style={{ marginTop: 10 }}>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-on-surface-variant)", marginBottom: 6 }}>
                      Name (optional)
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={e => setCustomerName(e.target.value)}
                      placeholder="Your name…"
                      style={{ width: "100%", padding: "12px 14px", borderRadius: 14, border: "1.5px solid var(--color-outline-variant)", background: "var(--color-surface-container-lowest)", fontSize: 15, color: "var(--color-on-surface)", boxSizing: "border-box", outline: "none" }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Action buttons */}
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={() => setShowConfirmModal(false)}
                style={{ flex: 1, padding: "14px 0", borderRadius: 16, border: "1.5px solid var(--color-outline-variant)", fontWeight: 700, fontSize: 15, background: "transparent", color: "var(--color-on-surface)", cursor: "pointer" }}
              >
                Cancel
              </button>
              <button
                onClick={placeOrder}
                disabled={isPlacing}
                style={{ flex: 2, padding: "14px 0", borderRadius: 16, border: "none", fontWeight: 800, fontSize: 15, background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", color: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, boxShadow: "0 6px 20px rgba(0,0,0,0.2)" }}
              >
                {isPlacing ? (
                  <><span className="material-symbols-outlined animate-spin" style={{ fontSize: 18 }}>progress_activity</span> Placing…</>
                ) : (
                  <><span className="material-symbols-outlined" style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}>send</span> Confirm Order</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Split Bill Modal */}
      {isSplitModalOpen && (
        <div className="fixed inset-0 w-full h-full z-[60] flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-background w-full max-w-[600px] rounded-t-3xl p-xl shadow-2xl relative">
            <button onClick={() => setIsSplitModalOpen(false)}
              className="absolute top-md right-md w-10 h-10 rounded-full flex items-center justify-center bg-surface-container-low">
              <span className="material-symbols-outlined">close</span>
            </button>
            <h2 className="font-display-md text-2xl font-bold mb-xs">Split the Bill</h2>
            <p className="text-on-surface-variant mb-xl">How many ways would you like to split the {total.toLocaleString()} DZD?</p>
            <div className="flex items-center justify-center gap-xl py-xl border-y border-outline-variant mb-xl">
              <button onClick={() => setSplitCount(Math.max(2, splitCount - 1))}
                className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-3xl hover:bg-primary/10 hover:text-primary transition-colors">-</button>
              <div className="text-center w-24">
                <span className="font-display-lg text-6xl font-black text-primary">{splitCount}</span>
                <span className="block text-sm font-bold text-on-surface-variant uppercase tracking-widest mt-2">Ways</span>
              </div>
              <button onClick={() => setSplitCount(Math.min(10, splitCount + 1))}
                className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-3xl hover:bg-primary/10 hover:text-primary transition-colors">+</button>
            </div>
            <div className="bg-surface-container-lowest rounded-2xl p-lg border border-outline-variant mb-xl flex justify-between items-center">
              <span className="font-bold text-on-surface-variant">Each person pays</span>
              <span className="font-price-display font-black text-2xl text-primary">
                {(total / splitCount).toLocaleString(undefined, { maximumFractionDigits: 0 })} DZD
              </span>
            </div>
            <button onClick={() => setIsSplitModalOpen(false)}
              className="w-full py-md rounded-2xl font-bold text-white shadow-md transition-all active:scale-95"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
              Got it
            </button>
          </div>
        </div>
      )}

      <BottomNav cartCount={cart.reduce((a, c) => a + c.qty, 0)} />

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[200] animate-fade-up px-md">
          <div
            className="flex items-center gap-md px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white min-w-[280px] max-w-[90vw]"
            style={{ background: toast.type === "error" ? "linear-gradient(135deg, #ba1a1a, #93000a)" : "linear-gradient(135deg, #16a34a, #15803d)" }}
          >
            <span className="material-symbols-outlined flex-shrink-0" style={{ fontSize: "20px", fontVariationSettings: "'FILL' 1" }}>
              {toast.type === "error" ? "error" : "check_circle"}
            </span>
            <span className="flex-1">{toast.msg}</span>
            <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100 transition-opacity">
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>close</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
