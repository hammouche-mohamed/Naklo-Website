"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import BottomNav from "@/components/shared/BottomNav";
import { t, isRTL, type Lang } from "@/lib/translations";
import { parseOpeningHours, isOpenNow } from "@/lib/openingHours";

/* ─── Types ─────────────────────────────────────────────── */
type MenuLang = "FR" | "AR" | "EN";
const LANG_MAP: Record<MenuLang, Lang> = { FR: "fr", AR: "ar", EN: "en" };

interface ExtraOption {
  name: string;
  price?: number;
}

interface Size {
  name: string;
  extraPrice: number;
}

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
  ingredients?: string | null;
  extras?: string | null;
  sizes?: string | null;
}

interface Category {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string;
  items: MenuItem[];
}

interface CartItem {
  id: string; // itemId-sizeName-[excludedIngredients]-[selectedExtras]
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
  image?: string;
  item: MenuItem;
  selectedSize?: string;
  excludedIngredients?: string[];
  selectedExtras?: ExtraOption[];
}

/* ─── Component ──────────────────────────────────────────── */
export default function MenuPage() {
  const router = useRouter();
  const [menuLang, setMenuLang] = useState<MenuLang>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("naklo_menu_lang") as MenuLang | null;
      return saved ?? "FR";
    }
    return "FR";
  });
  const lang = menuLang; // alias for existing code
  const tl = (key: Parameters<typeof t>[1]) => t(LANG_MAP[menuLang], key);
  const rtl = isRTL(LANG_MAP[menuLang]);

  const changeLang = (l: MenuLang) => {
    setMenuLang(l);
    localStorage.setItem("naklo_menu_lang", l);
    // Also save for cart/order-status pages
    localStorage.setItem("naklo_lang", LANG_MAP[l]);
  };
  const [categories, setCategories] = useState<Category[]>([]);
  const [restaurant, setRestaurant] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [closingMessage, setClosingMessage] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const navRef = useRef<HTMLDivElement>(null);

  const [tableId, setTableId] = useState<string | null>(null);
  const [isWaiterModalOpen, setIsWaiterModalOpen] = useState(false);
  const [waiterRequestSent, setWaiterRequestSent] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "error" | "success" } | null>(null);

  // Customization States
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [customizingSize, setCustomizingSize] = useState<Size | null>(null);
  const [customizingExcluded, setCustomizingExcluded] = useState<string[]>([]);
  const [customizingSelectedExtras, setCustomizingSelectedExtras] = useState<ExtraOption[]>([]);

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
        // Read restaurant slug dynamically from cookie, localStorage, or fallback
        const slugCookie = document.cookie.match(/(^| )naklo_restaurant_slug=([^;]+)/);
        const slug =
          slugCookie?.[2] ||
          localStorage.getItem("naklo_restaurant_slug") ||
          "dar-zitoun";

        const res = await fetch(`/api/restaurants/${encodeURIComponent(slug)}/menu`);
        if (!res.ok) throw new Error("Failed to fetch menu");
        const data = await res.json();
        setRestaurant(data.restaurant);
        setCategories(data.categories);
        if (data.categories.length > 0) {
          setActiveSection(data.categories[0].id);
        }
        if (data.restaurant?.id) {
          localStorage.setItem("naklo_restaurant_id", data.restaurant.id);
        }
        if (data.restaurant?.slug) {
          localStorage.setItem("naklo_restaurant_slug", data.restaurant.slug);
        }

        const hours = data.settings?.openingHours;
        if (hours) {
          const parsed = parseOpeningHours(hours);
          const openNow = isOpenNow(parsed);
          setIsOpen(openNow);
          setClosingMessage(openNow ? null : "The restaurant is currently closed. Please order during opening hours.");
        } else {
          setIsOpen(true);
          setClosingMessage(null);
        }
      } catch (err) {
        setError("Error loading menu");
      } finally {
        setLoading(false);
      }
    };
    fetchMenu();
  }, []);

  /* -- Load cart from localStorage on mount & when categories are loaded -- */
  useEffect(() => {
    const stored = localStorage.getItem("naklo_cart");
    if (stored && categories.length > 0) {
      try {
        const parsed = JSON.parse(stored);
        const mappedCart = parsed.map((c: any) => {
          // Find original item if possible to attach it to cart
          const original = categories.flatMap(cat => cat.items).find(i => i.id === c.menuItemId || i.id === c.id);
          return {
            ...c,
            item: original || { id: c.id, name: c.name, price: c.price, available: true } as MenuItem,
            selectedExtras: c.selectedExtras || c.selectedSupplements || [],
            excludedIngredients: c.excludedIngredients || [],
          };
        });
        setCart(mappedCart);
      } catch {}
    }
  }, [categories]);

  /* ── Cart helpers ── */
  const cartTotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  // Return total quantity of a menu item in the cart (sum of all customized versions)
  const getQty = (itemId: string) =>
    cart.filter((c) => c.menuItemId === itemId || c.item.id === itemId).reduce((sum, c) => sum + c.qty, 0);

  const saveCartToStorage = (updatedCart: CartItem[]) => {
    localStorage.setItem(
      "naklo_cart",
      JSON.stringify(
        updatedCart.map((c) => ({
          id: c.id,
          menuItemId: c.menuItemId,
          name: c.name,
          price: c.price,
          qty: c.qty,
          image: c.image,
          selectedExtras: c.selectedExtras || [],
          excludedIngredients: c.excludedIngredients || [],
        }))
      )
    );
  };

  const addCustomizedToCart = (item: MenuItem, size?: Size | null, excluded: string[] = [], selectedExtras: ExtraOption[] = []) => {
    const sizeName = size ? size.name : "standard";
    const excludedStr = excluded.length > 0 ? [...excluded].sort().join(",") : "none";
    const extrasKey = selectedExtras.map((s) => `${s.name}:${s.price ?? 0}`).join("|");
    const cartId = `${item.id}-${sizeName}-${excludedStr}-${extrasKey || "none"}`;

    let displayName = getItemName(item);
    if (size) {
      displayName += ` (${size.name})`;
    }
    if (selectedExtras.length > 0) {
      displayName += ` + ${selectedExtras.map((s) => s.name).join(", ")}`;
    }
    if (excluded.length > 0) {
      displayName += ` - ${tl("without")}: ${excluded.join(", ")}`;
    }

    const extrasTotal = selectedExtras.reduce((sum, s) => sum + (s.price ?? 0), 0);
    const price = item.price + (size ? size.extraPrice : 0) + extrasTotal;

    setCart((prev) => {
      const exists = prev.find((c) => c.id === cartId);
      const updated = exists
        ? prev.map((c) => c.id === cartId ? { ...c, qty: c.qty + 1 } : c)
        : [...prev, {
            id: cartId,
            menuItemId: item.id,
            name: displayName,
            price,
            qty: 1,
            image: item.image,
            item,
            selectedSize: size?.name,
            excludedIngredients: excluded,
            selectedExtras,
          }];
      saveCartToStorage(updated);
      return updated;
    });
  };

  const incrementCartItem = (cartId: string) => {
    setCart((prev) => {
      const updated = prev.map((c) => c.id === cartId ? { ...c, qty: c.qty + 1 } : c);
      saveCartToStorage(updated);
      return updated;
    });
  };

  const decrementCartItem = (cartId: string) => {
    setCart((prev) => {
      const exists = prev.find((c) => c.id === cartId);
      if (!exists) return prev;
      const updated = exists.qty === 1
        ? prev.filter((c) => c.id !== cartId)
        : prev.map((c) => c.id === cartId ? { ...c, qty: c.qty - 1 } : c);
      saveCartToStorage(updated);
      return updated;
    });
  };

  const handleMenuPlusClick = (item: MenuItem) => {
    if (!isOpen) {
      showToast("The restaurant is currently closed. Orders cannot be placed at this time.", "error");
      return;
    }

    let itemIngredients: string[] = [];
    try { if (item.ingredients) itemIngredients = JSON.parse(item.ingredients); } catch {}
    let itemExtras: ExtraOption[] = [];
    try { if (item.extras) itemExtras = JSON.parse(item.extras); } catch {}
    let itemSizes: Size[] = [];
    try { if (item.sizes) itemSizes = JSON.parse(item.sizes); } catch {}

    if (itemIngredients.length > 0 || itemExtras.length > 0 || itemSizes.length > 0) {
      setCustomizingItem(item);
      setCustomizingSize(itemSizes.length > 0 ? itemSizes[0] : null);
      setCustomizingExcluded([]);
      setCustomizingSelectedExtras([]);
    } else {
      addCustomizedToCart(item, null, []);
    }
  };

  const handleMenuMinusClick = (itemId: string) => {
    const match = [...cart].reverse().find((c) => c.menuItemId === itemId || c.item.id === itemId);
    if (match) {
      decrementCartItem(match.id);
    }
  };

  const toggleExtra = (extra: ExtraOption) => {
    setCustomizingSelectedExtras((prev) => {
      const exists = prev.some((item) => item.name === extra.name);
      return exists
        ? prev.filter((item) => item.name !== extra.name)
        : [...prev, extra];
    });
  };

  const toggleTag = (tag: string) => {
    setActiveTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  const placeOrder = async () => {
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: restaurant.id,
          tableId,
          items: cart.map(c => ({
            id: c.menuItemId || c.item.id,
            name: c.name,
            price: c.price,
            qty: c.qty,
            notes: [
              c.selectedSize ? `Size: ${c.selectedSize}` : null,
              c.selectedExtras?.length ? `Extras: ${c.selectedExtras.map((s) => s.name).join(", ")}` : null,
              c.excludedIngredients?.length ? `Without: ${c.excludedIngredients.join(", ")}` : null,
            ].filter(Boolean).join(" • "),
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

  const handleCallWaiter = async () => {
    if (!tableId) {
      showToast(menuLang === "AR" ? "الرجاء مسح رمز طاولة أولاً" : menuLang === "EN" ? "Please scan table QR first" : "Veuillez d'abord scanner une table");
      return;
    }
    try {
      const res = await fetch("/api/kitchen/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "waiter",
          restaurantId: restaurant.id,
          tableNumber: tableId,
        }),
      });
      if (res.ok) {
        setWaiterRequestSent(true);
        setIsWaiterModalOpen(false);
        showToast(tl("waiterCalled"), "success");
      }
    } catch {
      showToast("Error contacting waiter");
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
    menuLang === "AR" ? (item.nameAr || item.name) : menuLang === "EN" ? (item.nameEn ?? item.name) : item.name;

  const getCatName = (cat: Category) =>
    menuLang === "AR" ? (cat.nameAr || cat.name) : menuLang === "EN" ? (cat.nameEn ?? cat.name) : cat.name;

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center font-display-lg text-primary text-xl">{tl("loading")}</div>;
  }
  if (error) {
    return <div className="min-h-screen flex items-center justify-center font-display-lg text-error text-xl">{tl("error")}</div>;
  }

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen" dir={rtl ? "rtl" : "ltr"} style={{ userSelect: "none" }}>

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
            {(["FR", "AR", "EN"] as MenuLang[]).map((l) => (
              <button
                key={l}
                onClick={() => changeLang(l)}
                className="px-sm py-[3px] rounded-full text-label-md transition-all"
                style={menuLang === l ? {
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
            style={{ backgroundColor: "rgba(158,61,0,0.08)", color: "var(--color-primary)" }}
            onClick={() => setIsWaiterModalOpen(true)}>
            <span className="material-symbols-outlined" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>
              notifications_active
            </span>
            <span className="text-label-md hidden sm:inline" style={{ fontSize: "12px" }}>{tl("callWaiter")}</span>
          </button>

          {/* Table badge */}
          <div className="flex items-center gap-xs px-sm py-xs rounded-lg"
            style={{ backgroundColor: "var(--color-secondary-container)", color: "var(--color-on-secondary-container)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>
              {tableId ? "table_restaurant" : "takeout_dining"}
            </span>
            <span className="font-label-md font-bold" style={{ fontSize: "12px" }}>
              {tableId ? `${tl("tableLabel")} ${tableId}` : tl("takeaway")}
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
            <span className="text-xs font-bold text-on-surface-variant mr-1">{tl("filters")}:</span>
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
                              onClick={() => handleMenuPlusClick(item)}
                              disabled={!isOpen}
                              className="w-full py-sm rounded-xl font-bold flex items-center justify-center gap-xs transition-all hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                              style={{
                                background: isOpen ? "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" : "var(--color-surface-container-high)",
                                color: isOpen ? "white" : "var(--color-on-surface-variant)",
                                fontSize: "14px",
                              }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                                {isOpen ? "add_shopping_cart" : "lock"}
                              </span>
                              {isOpen ? "Add to Cart" : "Closed"}
                            </button>
                          ) : (
                            <div className="flex items-center justify-between gap-sm">
                              <button
                                onClick={() => handleMenuMinusClick(item.id)}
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
                                onClick={() => handleMenuPlusClick(item)}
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
          className="fixed z-50 flex items-center gap-sm rounded-full font-bold transition-all active:scale-95 hover:shadow-xl animate-fade-up px-lg py-sm"
          style={{
            bottom: "88px",
            right: "16px",
            background: "linear-gradient(135deg, var(--color-secondary-container), #ffc84a)",
            color: "var(--color-on-secondary-container)",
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
              <h2 className="font-headline-md text-on-surface" style={{ fontSize: "20px" }}>{tl("cart")}</h2>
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
                  <p style={{ color: "var(--color-on-surface-variant)" }}>{tl("cartEmpty")}</p>
                </div>
              ) : (
                <div className="py-md space-y-md">
                  {cart.map((cartItem) => (
                    <div key={cartItem.id} className="flex items-center gap-md">
                      {cartItem.image ? (
                        <img src={cartItem.image} alt={cartItem.name} className="rounded-xl object-cover flex-shrink-0"
                          style={{ width: "52px", height: "52px" }} />
                      ) : (
                        <div className="flex-shrink-0 w-[52px] h-[52px] rounded-xl flex items-center justify-center"
                          style={{ backgroundColor: "var(--color-surface-container)" }}>
                          <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontVariationSettings: "'FILL' 1" }}>
                            {cartItem.item.icon || "restaurant"}
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate text-on-surface" style={{ fontSize: "14px" }}>{cartItem.name}</p>
                        <p style={{ fontSize: "13px", color: "var(--color-primary)", fontFamily: "var(--font-geist), monospace", fontWeight: 700 }}>
                          {cartItem.price.toLocaleString()} DZD
                        </p>
                        {(cartItem.selectedExtras?.length || cartItem.excludedIngredients?.length) ? (
                          <p style={{ fontSize: "12px", color: "var(--color-on-surface-variant)" }}>
                            {cartItem.selectedExtras?.length ? `Extras: ${cartItem.selectedExtras.map((s) => s.name).join(", ")}` : null}
                            {cartItem.selectedExtras?.length && cartItem.excludedIngredients?.length ? " • " : ""}
                            {cartItem.excludedIngredients?.length ? `Without: ${cartItem.excludedIngredients.join(", ")}` : null}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-sm flex-shrink-0">
                        <button onClick={() => decrementCartItem(cartItem.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors active:scale-90"
                          style={{ backgroundColor: "var(--color-surface-container-high)", color: "var(--color-on-surface)" }}>
                          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>remove</span>
                        </button>
                        <span className="w-6 text-center font-bold text-on-surface"
                          style={{ fontFamily: "var(--font-geist), monospace" }}>
                          {cartItem.qty}
                        </span>
                        <button onClick={() => incrementCartItem(cartItem.id)}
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
                  <span className="font-label-md" style={{ color: "var(--color-on-surface-variant)" }}>{tl("total")}</span>
                  <span className="font-bold" style={{ fontFamily: "var(--font-geist), monospace", fontSize: "20px", color: "var(--color-on-surface)" }}>
                    {cartTotal.toLocaleString()} <span style={{ fontSize: "13px", fontWeight: 400, color: "var(--color-on-surface-variant)" }}>DZD</span>
                  </span>
                </div>
                <button onClick={placeOrder} className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95 flex items-center justify-center gap-sm"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", fontSize: "16px" }}>
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>send</span>
                  {tl("placeOrder")} — {cartTotal.toLocaleString()} DZD
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Item Customization Bottom Drawer ── */}
      {customizingItem && (
        <>
          {/* Scrim */}
          <div
            className="fixed inset-0 z-50"
            style={{ backgroundColor: "rgba(9,29,46,0.5)", backdropFilter: "blur(4px)" }}
            onClick={() => setCustomizingItem(null)}
          />
          {/* Bottom Drawer */}
          <div
            className="fixed left-0 right-0 bottom-0 z-50 rounded-t-3xl animate-drawer-up overflow-hidden flex flex-col max-w-[600px] mx-auto"
            style={{
              maxHeight: "85vh",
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
              <h2 className="font-headline-md font-bold text-on-surface" style={{ fontSize: "20px" }}>
                {tl("customise")}
              </h2>
              <button
                onClick={() => setCustomizingItem(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                style={{ backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface-variant)" }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>close</span>
              </button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto custom-scrollbar px-lg flex-1 py-md space-y-lg">
              {/* Item Info */}
              <div className="flex gap-md items-center bg-surface-container-low p-md rounded-2xl border border-outline-variant/40">
                {customizingItem.image && (
                  <img src={customizingItem.image} alt={getItemName(customizingItem)} className="w-20 h-20 rounded-xl object-cover flex-shrink-0" />
                )}
                <div className="min-w-0">
                  <h3 className="font-bold text-lg text-on-surface truncate">{getItemName(customizingItem)}</h3>
                  <p className="text-sm text-on-surface-variant line-clamp-2 mt-xs">{customizingItem.description}</p>
                </div>
              </div>

              {/* Sizes Selection */}
              {(() => {
                let szs: Size[] = [];
                try { if (customizingItem.sizes) szs = JSON.parse(customizingItem.sizes); } catch {}
                if (szs.length === 0) return null;
                return (
                  <div>
                    <h4 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider mb-sm flex items-center gap-xs">
                      <span className="material-symbols-outlined text-[18px]">straighten</span> {tl("sizes")}
                    </h4>
                    <div className="grid grid-cols-2 gap-sm">
                      {szs.map((sz, i) => {
                        const isSelected = customizingSize?.name === sz.name;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setCustomizingSize(sz)}
                            className="flex flex-col justify-center items-center p-md rounded-2xl border-2 transition-all active:scale-95 text-center"
                            style={{
                              borderColor: isSelected ? "var(--color-primary)" : "var(--color-outline-variant)",
                              backgroundColor: isSelected ? "rgba(158,61,0,0.04)" : "var(--color-surface-container-lowest)",
                            }}
                          >
                            <span className="font-bold text-sm" style={{ color: isSelected ? "var(--color-primary)" : "var(--color-on-surface)" }}>
                              {sz.name}
                            </span>
                            <span className="text-xs mt-xs text-on-surface-variant font-mono">
                              {sz.extraPrice === 0
                                ? (menuLang === "AR" ? "عادي" : menuLang === "EN" ? "Standard" : "Standard")
                                : `+${sz.extraPrice} DZD`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Included Ingredients */}
              {(() => {
                let defaultIngredients: string[] = [];
                try { if (customizingItem.ingredients) defaultIngredients = JSON.parse(customizingItem.ingredients); } catch {}
                if (defaultIngredients.length === 0) return null;
                return (
                  <div>
                    <div className="flex items-center justify-between mb-sm">
                      <h4 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider flex items-center gap-xs">
                        <span className="material-symbols-outlined text-[18px]">egg</span> {tl("ingredients")}
                      </h4>
                      <span className="text-xs text-on-surface-variant">{tl("ingredientsDefault")}</span>
                    </div>
                    <div className="flex flex-wrap gap-sm">
                      {defaultIngredients.map((ingredient, i) => {
                        const isExcluded = customizingExcluded.includes(ingredient);
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => {
                              setCustomizingExcluded((prev) =>
                                prev.includes(ingredient)
                                  ? prev.filter((item) => item !== ingredient)
                                  : [...prev, ingredient]
                              );
                            }}
                            className="flex items-center gap-xs px-md py-xs rounded-full border font-bold text-sm transition-all active:scale-95"
                            style={{
                              backgroundColor: isExcluded ? "rgba(220,38,38,0.08)" : "var(--color-surface-container-high)",
                              borderColor: isExcluded ? "rgba(220,38,38,0.4)" : "var(--color-outline-variant)",
                              color: isExcluded ? "var(--color-error)" : "var(--color-on-surface-variant)",
                              textDecoration: isExcluded ? "line-through" : "none",
                            }}
                          >
                            <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                              {isExcluded ? "remove_circle" : "check_circle"}
                            </span>
                            {ingredient}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Optional Extras */}
              {(() => {
                let extras: ExtraOption[] = [];
                try { if (customizingItem.extras) extras = JSON.parse(customizingItem.extras); } catch {}
                if (extras.length === 0) return null;
                return (
                  <div>
                    <h4 className="font-bold text-sm text-on-surface-variant uppercase tracking-wider mb-sm flex items-center gap-xs">
                      <span className="material-symbols-outlined text-[18px]">add_circle</span> Extras
                    </h4>
                    <p className="text-xs text-on-surface-variant mb-md">
                      {menuLang === "AR" ? "اختر الإضافات التي تريدها وسيتم إضافتها إلى المبلغ الإجمالي." : menuLang === "EN" ? "Pick any extras you want and they will be added to the total." : "Choisissez les extras souhaités et ils seront ajoutés au total."}
                    </p>
                    <div className="flex flex-wrap gap-sm">
                      {extras.map((extra, i) => {
                        const isSelected = customizingSelectedExtras.some((item) => item.name === extra.name);
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => toggleExtra(extra)}
                            className="flex items-center gap-xs px-md py-xs rounded-full border font-bold text-sm transition-all active:scale-95"
                            style={{
                              backgroundColor: isSelected ? "rgba(22,163,74,0.08)" : "var(--color-surface-container-high)",
                              borderColor: isSelected ? "#16a34a" : "var(--color-outline-variant)",
                              color: isSelected ? "#15803d" : "var(--color-on-surface-variant)",
                            }}
                          >
                            <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                              {isSelected ? "check_circle" : "add_circle"}
                            </span>
                            {extra.name}
                            {typeof extra.price === "number" && extra.price > 0 ? (
                              <span className="text-xs font-mono">+{extra.price} DZD</span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Footer */}
            <div className="px-lg py-md flex-shrink-0" style={{ borderTop: "1px solid var(--color-outline-variant)", backgroundColor: "var(--color-surface-container-lowest)" }}>
              {/* Price display */}
              <div className="flex justify-between items-center mb-md">
                <span className="font-label-md" style={{ color: "var(--color-on-surface-variant)" }}>Total</span>
                <span className="font-bold text-xl" style={{ color: "var(--color-primary)", fontFamily: "var(--font-geist), monospace" }}>
                  {(customizingItem.price + (customizingSize ? customizingSize.extraPrice : 0) + customizingSelectedExtras.reduce((sum, item) => sum + (item.price ?? 0), 0)).toLocaleString()} DZD
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  addCustomizedToCart(customizingItem, customizingSize, customizingExcluded, customizingSelectedExtras);
                  setCustomizingItem(null);
                }}
                className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95 flex items-center justify-center gap-sm"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", fontSize: "16px" }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>add_shopping_cart</span>
                {tl("add")}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Bottom Nav ── */}
      <BottomNav cartCount={cartCount} />

      {/* ── Waiter Call Modal ── */}
      {isWaiterModalOpen && (
        <div className="fixed inset-0 w-full h-full z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-md">
          <div className="bg-background w-[360px] max-w-[90vw] rounded-3xl p-xl shadow-2xl relative text-center">
            <span className="material-symbols-outlined text-primary mb-md block" style={{ fontSize: "48px" }}>notifications_active</span>
            <h3 className="font-bold text-xl text-on-surface mb-sm">
              {menuLang === "AR" ? "استدعاء النادل" : menuLang === "EN" ? "Call Waiter" : "Appeler le serveur"}
            </h3>
            <p className="text-body-md text-on-surface-variant mb-xl leading-relaxed">
              {menuLang === "AR" ? "هل ترغب في استدعاء نادل إلى طاولتك؟" : menuLang === "EN" ? "Would you like to call a waiter to your table?" : "Voulez-vous appeler un serveur à votre table ?"}
            </p>
            <div className="flex gap-md">
              <button type="button" onClick={() => setIsWaiterModalOpen(false)}
                className="flex-1 py-md rounded-2xl border border-outline-variant hover:bg-surface-container font-bold transition-colors">
                {menuLang === "AR" ? "إلغاء" : menuLang === "EN" ? "Cancel" : "Annuler"}
              </button>
              <button type="button" onClick={handleCallWaiter}
                className="flex-1 py-md rounded-2xl font-bold text-white transition-opacity hover:opacity-90"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                {menuLang === "AR" ? "تأكيد" : menuLang === "EN" ? "Confirm" : "Confirmer"}
              </button>
            </div>
          </div>
        </div>
      )}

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
