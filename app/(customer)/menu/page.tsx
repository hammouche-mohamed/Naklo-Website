"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import BottomNav from "@/components/shared/BottomNav";

/* ─── Types ─────────────────────────────────────────────── */
type Lang = "FR" | "AR" | "EN";

interface MenuItem {
  id: string;
  name: string;
  nameAr: string;
  nameEn?: string;
  price: number;
  priceLabel?: string;
  description?: string;
  image?: string;
  icon?: string;
  badges?: string; // stringified JSON
  tags?: string;   // stringified JSON
  stock?: number;
  available: boolean;
}

interface Category {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string;
  items: MenuItem[];
}

interface CartItem {
  item: MenuItem;
  qty: number;
}

/* ─── Component ──────────────────────────────────────────── */
export default function MenuPage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("FR");
  const [categories, setCategories] = useState<Category[]>([]);
  const [restaurant, setRestaurant] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeSection, setActiveSection] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const navRef = useRef<HTMLDivElement>(null);

  const [tableId, setTableId] = useState<string | null>(null);
  const [isWaiterModalOpen, setIsWaiterModalOpen] = useState(false);
  const [waiterRequestSent, setWaiterRequestSent] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "error" | "success" } | null>(null);

  const showToast = (msg: string, type: "error" | "success" = "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Pro Features State
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [upsellItem, setUpsellItem] = useState<MenuItem | null>(null);

  /* -- Check cookie & fetch data on mount -- */
  useEffect(() => {
    const match = document.cookie.match(/(^| )naklo_table_id=([^;]+)/);
    if (match) {
      setTableId(match[2]);
    }

    const fetchMenu = async () => {
      try {
        const res = await fetch("/api/restaurants/dar-zitoun/menu");
        if (!res.ok) throw new Error("Failed to fetch menu");
        const data = await res.json();
        setRestaurant(data.restaurant);
        setCategories(data.categories);
        if (data.categories.length > 0) {
          setActiveSection(data.categories[0].id);
        }
        // Save restaurantId to localStorage for cart page
        if (data.restaurant?.id) {
          localStorage.setItem("naklo_restaurant_id", data.restaurant.id);
        }
      } catch (err) {
        setError("Error loading menu");
      } finally {
        setLoading(false);
      }
    };
    fetchMenu();
  }, []);

  /* ── Cart helpers ── */
  const cartTotal = cart.reduce((s, c) => s + c.item.price * c.qty, 0);
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const getQty = (id: string) => cart.find((c) => c.item.id === id)?.qty ?? 0;

  const addToCart = useCallback((item: MenuItem) => {
    setCart((prev) => {
      const exists = prev.find((c) => c.item.id === item.id);
      const updated = exists
        ? prev.map((c) => c.item.id === item.id ? { ...c, qty: c.qty + 1 } : c)
        : [...prev, { item, qty: 1 }];
      // Persist to localStorage for cart page
      localStorage.setItem("naklo_cart", JSON.stringify(updated.map(c => ({ id: c.item.id, name: c.item.name, price: c.item.price, qty: c.qty, image: c.item.image }))));
      return updated;
    });
  }, []);

  const handleItemAddClick = (item: MenuItem) => {
    addToCart(item);
  };

  const toggleTag = (tag: string) => {
    setActiveTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => {
      const exists = prev.find((c) => c.item.id === id);
      if (!exists) return prev;
      const updated = exists.qty === 1
        ? prev.filter((c) => c.item.id !== id)
        : prev.map((c) => c.item.id === id ? { ...c, qty: c.qty - 1 } : c);
      localStorage.setItem("naklo_cart", JSON.stringify(updated.map(c => ({ id: c.item.id, name: c.item.name, price: c.item.price, qty: c.qty, image: c.item.image }))));
      return updated;
    });
  }, []);

  const placeOrder = async () => {
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: restaurant.id,
          tableId,
          items: cart.map(c => ({
            id: c.item.id,
            name: c.item.name,
            price: c.item.price,
            qty: c.qty
          })),
        })
      });
      if (res.ok) {
        const data = await res.json();
        setCart([]);
        localStorage.removeItem("naklo_cart");
        setDrawerOpen(false);
        router.push(`/order-status?orderId=${data.order.id}`);
      } else {
        showToast("Failed to place order.");
      }
    } catch (e) {
      showToast("Error placing order.");
    }
  };

  /* ── Scroll spy ── */
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    categories.forEach((sec) => {
      const el = sectionRefs.current[sec.id];
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActiveSection(sec.id);
        },
        { rootMargin: "-50% 0px -40% 0px", threshold: 0 }
      );
      obs.observe(el);
      observers.push(obs);
    });
    return () => observers.forEach((o) => o.disconnect());
  }, [categories]);

  /* ── Scroll active pill into view ── */
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>(`[data-cat="${activeSection}"]`);
    if (nav && active) {
      const navRect = nav.getBoundingClientRect();
      const elRect = active.getBoundingClientRect();
      if (elRect.left < navRect.left || elRect.right > navRect.right) {
        active.scrollIntoView({ inline: "center", behavior: "smooth" });
      }
    }
  }, [activeSection]);

  const getItemName = (item: MenuItem) =>
    lang === "AR" ? item.nameAr : lang === "EN" ? (item.nameEn ?? item.name) : item.name;

  const getCatName = (cat: Category) =>
    lang === "AR" ? cat.nameAr : lang === "EN" ? (cat.nameEn ?? cat.name) : cat.name;

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center font-display-lg text-primary text-xl">Loading Menu...</div>;
  }
  if (error) {
    return <div className="min-h-screen flex items-center justify-center font-display-lg text-error text-xl">{error}</div>;
  }

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen" style={{ userSelect: "none" }}>

      {/* ── Top App Bar ── */}
      <header className="fixed top-0 left-0 w-full z-50 flex justify-between items-center px-lg h-16"
        style={{
          backgroundColor: "rgba(247,249,255,0.96)",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          borderBottom: "1px solid var(--color-outline-variant)",
        }}>
        <div className="flex items-center gap-sm">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span className="material-symbols-outlined text-white" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
          </div>
          <span className="font-display-lg text-lg font-bold" style={{ color: "var(--color-primary)" }}>
            Naklo
          </span>
        </div>

        <div className="flex items-center gap-sm">
          {/* Language Toggle */}
          <div className="flex bg-surface-container-low rounded-full p-[3px] gap-[2px]">
            {(["FR", "AR", "EN"] as Lang[]).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className="px-sm py-[3px] rounded-full text-label-md transition-all"
                style={lang === l ? {
                  backgroundColor: "var(--color-surface-container-lowest)",
                  color: "var(--color-primary)",
                  fontWeight: 700,
                  boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                } : {
                  color: "var(--color-on-surface-variant)",
                  fontSize: "12px",
                }}
              >
                {l}
              </button>
            ))}
          </div>

          {/* Call Waiter */}
          <button className="flex items-center gap-xs px-sm py-xs rounded-full font-bold transition-all hover:opacity-80 active:scale-95"
            style={{ backgroundColor: "rgba(158,61,0,0.08)", color: "var(--color-primary)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>
              notifications_active
            </span>
            <span className="text-label-md hidden sm:inline" style={{ fontSize: "12px" }}>Waiter</span>
          </button>

          {/* Table badge */}
          <div className="flex items-center gap-xs px-sm py-xs rounded-lg"
            style={{ backgroundColor: "var(--color-secondary-container)", color: "var(--color-on-secondary-container)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
              {tableId ? "table_restaurant" : "takeout_dining"}
            </span>
            <span className="font-label-md font-bold" style={{ fontSize: "12px" }}>
              {tableId ? `Table ${tableId}` : "Takeaway"}
            </span>
          </div>
        </div>
      </header>

      <main className="pt-16 pb-24">
        {/* ── Hero ── */}
        <section className="relative w-full flex items-end" style={{ height: "45vh", minHeight: "280px" }}>
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url('${restaurant?.coverPhoto}')` }}
          />
          {/* Gradient overlay */}
          <div className="absolute inset-0"
            style={{ background: "linear-gradient(to top, rgba(9,29,46,0.90) 0%, rgba(9,29,46,0.3) 50%, transparent 100%)" }} />

          {/* NFC tap indicator */}
          <div className="absolute top-4 right-4 flex items-center gap-xs px-sm py-xs rounded-full"
            style={{ backgroundColor: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)", color: "white" }}>
            <span className="relative flex-shrink-0">
              <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>nfc</span>
            </span>
            <span style={{ fontSize: "11px", fontWeight: 600 }}>NFC Verified</span>
          </div>

          <div className="relative w-full px-lg pb-lg">
            <h1 className="font-display-lg text-white mb-xs" style={{ fontSize: "clamp(32px, 6vw, 56px)", fontWeight: 800 }}>
              {restaurant?.name}
            </h1>
            <p className="text-white font-body-md max-w-md" style={{ opacity: 0.8 }}>
              {restaurant?.cuisine} Cuisine
            </p>
          </div>
        </section>

        {/* ── Sticky Category Nav ── */}
        <nav className="sticky z-40 flex flex-col" style={{ top: "64px", backgroundColor: "rgba(247,249,255,0.96)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", borderBottom: "1px solid var(--color-outline-variant)" }}>
          <div ref={navRef} className="flex overflow-x-auto hide-scrollbar px-lg pt-sm gap-sm items-center">
            {categories.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  data-cat={sec.id}
                  className="flex-none transition-all rounded-full px-md py-xs font-label-md font-bold whitespace-nowrap mb-2"
                  style={isActive ? {
                    backgroundColor: "var(--color-primary)",
                    color: "var(--color-on-primary)",
                    fontSize: "13px",
                  } : {
                    color: "var(--color-on-surface-variant)",
                    fontSize: "13px",
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(sec.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  {getCatName(sec)}
                </a>
              );
            })}
          </div>

          {/* Dietary Filters */}
          <div className="flex overflow-x-auto hide-scrollbar px-lg pb-sm gap-sm items-center border-t border-outline-variant/50 pt-2">
            <span className="text-xs font-bold text-on-surface-variant mr-1">Filters:</span>
            {[
              { id: "halal", icon: "☪️", label: "Halal" },
              { id: "vegan", icon: "🌱", label: "Vegan" },
              { id: "vegetarian", icon: "🥬", label: "Vegetarian" },
              { id: "gluten-free", icon: "🌾", label: "Gluten-Free" },
              { id: "spicy", icon: "🌶️", label: "Spicy" }
            ].map(tag => {
              const isActive = activeTags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  onClick={() => toggleTag(tag.id)}
                  className={`flex-none flex items-center gap-1 rounded-full px-sm py-[2px] text-xs font-bold transition-all border ${isActive ? 'bg-primary/10 text-primary border-primary' : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-primary/50'}`}
                >
                  <span>{tag.icon}</span> {tag.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* ── Menu Content ── */}
        <div className="px-lg mt-lg max-w-[1280px] mx-auto space-y-xl">
          {categories.map((section) => {
            const filteredItems = section.items.filter(item => {
              if (activeTags.length === 0) return true;
              let tags: string[] = [];
              try { if (item.tags) tags = JSON.parse(item.tags); } catch (e) {}
              return activeTags.every(tag => tags.includes(tag));
            });

            if (filteredItems.length === 0) return null;

            return (
              <section
                key={section.id}
                id={section.id}
                ref={(el) => { sectionRefs.current[section.id] = el; }}
              >
                {/* Section header */}
                <div className="flex items-center justify-between mb-lg">
                  <h2 className="font-headline-lg-mobile flex items-center gap-sm" style={{ color: "var(--color-on-background)" }}>
                    <span className="w-1 h-6 rounded-full" style={{ backgroundColor: "var(--color-primary)" }} />
                    {getCatName(section)}
                  </h2>
                  <span className="text-label-md px-sm py-xs rounded-full"
                    style={{ backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface-variant)", fontSize: "11px" }}>
                    {filteredItems.length} items
                  </span>
                </div>

                {/* Grid */}
                <div className="grid gap-md grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                  {filteredItems.map((item) => {
                    const qty = getQty(item.id);
                    const isLowStock = item.stock !== null && item.stock !== undefined && item.stock <= 3 && item.stock > 0;
                    
                    let badges: string[] = [];
                    try { if (item.badges) badges = JSON.parse(item.badges); } catch (e) {}

                    return (
                    <div
                      key={item.id}
                      className={`rounded-2xl overflow-hidden transition-all group relative ${
                        item.available ? "hover:shadow-lg" : "opacity-60 grayscale"
                      }`}
                      style={{
                        backgroundColor: "var(--color-surface-container-lowest)",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                      }}
                    >
                      {/* Sold out overlay */}
                      {!item.available && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                          <span className="px-lg py-sm rounded-full font-bold tracking-wider uppercase text-white -rotate-12"
                            style={{ backgroundColor: "rgba(9,29,46,0.75)", fontSize: "12px" }}>
                            Sold Out
                          </span>
                        </div>
                      )}
                      
                      {/* Low Stock Badge */}
                      {item.available && isLowStock && (
                        <div className="absolute top-2 left-2 z-10 animate-pulse">
                          <span className="px-sm py-[2px] rounded-full font-bold uppercase text-white bg-red-600 shadow-lg text-[10px] tracking-widest flex items-center gap-1">
                            <span className="material-symbols-outlined" style={{ fontSize: "12px", fontVariationSettings: "'FILL' 1" }}>warning</span>
                            Only {item.stock} left!
                          </span>
                        </div>
                      )}

                      {/* Image */}
                      {item.image && (
                        <div className="overflow-hidden" style={{ aspectRatio: "4/3" }}>
                          <img
                            src={item.image}
                            alt={getItemName(item)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                      )}

                      {/* Card body */}
                      <div className="p-md">
                        <div className="flex justify-between items-start gap-sm mb-xs">
                          <div className="flex-1 min-w-0">
                            <h3 className="font-headline-md leading-tight truncate" style={{ fontSize: "16px" }}>
                              {getItemName(item)}
                            </h3>
                          </div>
                          <span className="font-bold flex-shrink-0"
                            style={{ fontFamily: "var(--font-geist), monospace", fontSize: "15px", color: "var(--color-primary)" }}>
                            {item.price} DZD
                          </span>
                        </div>

                        {/* Badges */}
                        {badges.length > 0 && (
                          <div className="flex flex-wrap gap-xs mb-sm">
                            {badges.map((badge) => (
                              <span key={badge} className="px-xs py-[2px] rounded font-bold uppercase"
                                style={{
                                  backgroundColor: badge === "Popular" ? "rgba(158,61,0,0.1)" : "rgba(134,83,0,0.1)",
                                  color: badge === "Popular" ? "var(--color-primary)" : "var(--color-secondary)",
                                  fontSize: "9px",
                                  letterSpacing: "0.05em",
                                }}>
                                {badge}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Description */}
                        {item.description && (
                          <p className="mb-sm line-clamp-2" style={{ fontSize: "13px", color: "var(--color-on-surface-variant)", lineHeight: "1.5" }}>
                            {item.description}
                          </p>
                        )}

                        {/* Add to cart / Quantity controls */}
                        {item.available ? (
                          qty === 0 ? (
                            <button
                              onClick={() => handleItemAddClick(item)}
                              className="w-full py-sm rounded-xl font-bold flex items-center justify-center gap-xs transition-all hover:opacity-90 active:scale-95"
                              style={{
                                background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))",
                                color: "white",
                                fontSize: "14px",
                              }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add_shopping_cart</span>
                              Add to Cart
                            </button>
                          ) : (
                            <div className="flex items-center justify-between gap-sm">
                              <button
                                onClick={() => removeFromCart(item.id)}
                                className="w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-90"
                                style={{ backgroundColor: "var(--color-surface-container-high)", color: "var(--color-on-surface)" }}
                              >
                                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>remove</span>
                              </button>
                              <span className="flex-1 text-center font-bold"
                                style={{ fontFamily: "var(--font-geist), monospace", fontSize: "18px", color: "var(--color-primary)" }}>
                                {qty}
                              </span>
                              <button
                                onClick={() => addToCart(item)}
                                className="w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-90"
                                style={{ backgroundColor: "var(--color-primary)", color: "white" }}
                              >
                                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>add</span>
                              </button>
                            </div>
                          )
                        ) : (
                          <button disabled className="w-full py-sm rounded-xl font-bold cursor-not-allowed"
                            style={{ backgroundColor: "var(--color-surface-container-high)", color: "var(--color-on-surface-variant)", fontSize: "14px" }}>
                            Unavailable
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
        </div>

        {/* ── Footer ── */}
        <footer className="mt-xl px-lg py-xl" style={{ backgroundColor: "var(--color-surface-container-high)" }}>
          <div className="max-w-[1280px] mx-auto flex justify-between items-center"
            style={{ opacity: 0.5, fontSize: "11px" }}>
            <p>© {new Date().getFullYear()} {restaurant?.name}. Powered by Naklo Food Tech.</p>
          </div>
        </footer>
      </main>

      {/* ── Floating Cart Button (hidden when drawer open) ── */}
      {cartCount > 0 && !drawerOpen && (
        <button
          onClick={() => setDrawerOpen(true)}
          className="fixed z-50 flex items-center gap-sm rounded-full font-bold transition-all active:scale-95 hover:shadow-xl animate-fade-up"
          style={{
            bottom: "88px",
            right: "16px",
            background: "linear-gradient(135deg, var(--color-secondary-container), #ffc84a)",
            color: "var(--color-on-secondary-container)",
            padding: "12px 20px",
            boxShadow: "0 8px 24px rgba(134,83,0,0.3)",
          }}
        >
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1", fontSize: "22px" }}>
            shopping_basket
          </span>
          <span>{cartCount} item{cartCount > 1 ? "s" : ""}</span>
          <span className="font-price-display" style={{ fontSize: "15px" }}>
            — {cartTotal.toLocaleString()} DZD
          </span>
        </button>
      )}

      {/* ── Cart Mini Drawer ── */}
      {drawerOpen && (
        <>
          {/* Scrim */}
          <div
            className="fixed inset-0 z-50"
            style={{ backgroundColor: "rgba(9,29,46,0.5)", backdropFilter: "blur(4px)" }}
            onClick={() => setDrawerOpen(false)}
          />
          {/* Drawer */}
          <div
            className="fixed left-0 right-0 z-50 rounded-t-3xl animate-drawer-up overflow-hidden flex flex-col"
            style={{
              bottom: 0,
              maxHeight: "80vh",
              backgroundColor: "var(--color-surface-container-lowest)",
              boxShadow: "0 -8px 32px rgba(0,0,0,0.15)",
            }}
          >
            {/* Handle */}
            <div className="flex justify-center pt-md pb-sm flex-shrink-0">
              <div className="w-10 h-1 rounded-full" style={{ backgroundColor: "var(--color-outline-variant)" }} />
            </div>

            {/* Header */}
            <div className="flex justify-between items-center px-lg pb-md flex-shrink-0" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
              <h2 className="font-headline-md" style={{ fontSize: "20px" }}>Your Cart</h2>
              <button
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                style={{ backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface-variant)" }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>close</span>
              </button>
            </div>

            {/* Items */}
            <div className="overflow-y-auto custom-scrollbar px-lg flex-1 min-h-[20vh]">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-xl gap-md">
                  <span className="material-symbols-outlined" style={{ fontSize: "48px", color: "var(--color-outline)", fontVariationSettings: "'FILL' 1" }}>
                    shopping_basket
                  </span>
                  <p style={{ color: "var(--color-on-surface-variant)" }}>Your cart is empty</p>
                </div>
              ) : (
                <div className="py-md space-y-md">
                  {cart.map(({ item, qty }) => (
                    <div key={item.id} className="flex items-center gap-md">
                      {item.image ? (
                        <img src={item.image} alt={getItemName(item)} className="rounded-xl object-cover flex-shrink-0"
                          style={{ width: "52px", height: "52px" }} />
                      ) : (
                        <div className="flex-shrink-0 w-[52px] h-[52px] rounded-xl flex items-center justify-center"
                          style={{ backgroundColor: "var(--color-surface-container)" }}>
                          <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontVariationSettings: "'FILL' 1" }}>
                            {item.icon || "restaurant"}
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate" style={{ fontSize: "14px" }}>{getItemName(item)}</p>
                        <p style={{ fontSize: "13px", color: "var(--color-primary)", fontFamily: "var(--font-geist), monospace", fontWeight: 700 }}>
                          {item.price} DZD
                        </p>
                      </div>
                      <div className="flex items-center gap-sm flex-shrink-0">
                        <button onClick={() => removeFromCart(item.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors active:scale-90"
                          style={{ backgroundColor: "var(--color-surface-container-high)", color: "var(--color-on-surface)" }}>
                          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>remove</span>
                        </button>
                        <span className="w-6 text-center font-bold"
                          style={{ fontFamily: "var(--font-geist), monospace", color: "var(--color-primary)" }}>
                          {qty}
                        </span>
                        <button onClick={() => addToCart(item)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors active:scale-90"
                          style={{ backgroundColor: "var(--color-primary)", color: "white" }}>
                          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>add</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            {cart.length > 0 && (
              <div className="px-lg py-md flex-shrink-0" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <div className="flex justify-between items-center mb-md">
                  <span className="font-label-md" style={{ color: "var(--color-on-surface-variant)" }}>Total</span>
                  <span className="font-bold" style={{ fontFamily: "var(--font-geist), monospace", fontSize: "20px", color: "var(--color-on-surface-variant)" }}>
                    {cartTotal.toLocaleString()} <span style={{ fontSize: "13px", fontWeight: 400, color: "var(--color-on-surface-variant)" }}>DZD</span>
                  </span>
                </div>
                <button onClick={placeOrder} className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95 flex items-center justify-center gap-sm"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", fontSize: "16px" }}>
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>send</span>
                  Place Order — {cartTotal.toLocaleString()} DZD
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Bottom Nav ── */}
      <BottomNav cartCount={cartCount} />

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
