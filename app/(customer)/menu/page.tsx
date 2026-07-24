"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import BottomNav from "@/components/shared/BottomNav";
import { t, isRTL, type Lang } from "@/lib/translations";
import { parseOpeningHours, isOpenNow } from "@/lib/openingHours";

/* ─── Types ─────────────────────────────────────────────── */
type MenuLang = "FR" | "AR" | "EN";
const LANG_MAP: Record<MenuLang, Lang> = { FR: "fr", AR: "ar", EN: "en" };

interface ExtraOption { name: string; price?: number; }
interface Size { name: string; extraPrice: number; }
interface MenuItem {
  id: string; name: string; nameAr: string; nameEn?: string;
  price: number; priceLabel?: string; description?: string;
  image?: string; icon?: string; badges?: string; tags?: string;
  stock?: number; available: boolean;
  ingredients?: string | null; extras?: string | null; sizes?: string | null;
}
interface Category { id: string; name: string; nameAr: string; nameEn: string; items: MenuItem[]; }
interface CartItem {
  id: string; menuItemId: string; name: string; price: number; qty: number;
  image?: string; item: MenuItem; selectedSize?: string;
  excludedIngredients?: string[]; selectedExtras?: ExtraOption[];
}

/* ─── LUMIÈRE Luxury CSS ──────────────────────────────────── */
const LUMIERE_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;0,800;0,900;1,400;1,600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap');

  :root {
    --lum-bg: #FAF8F5;
    --lum-surface: #FFFFFF;
    --lum-card-border: #EAE6DF;
    --lum-primary: #7A3E1D;
    --lum-primary-hover: #5f2f14;
    --lum-primary-light: #F4ECE6;
    --lum-text-main: #1F1A17;
    --lum-text-muted: #6E675F;
    --lum-text-light: #9E968D;
    --lum-gold: #B8860B;
  }

  .lum-root {
    background-color: var(--lum-bg);
    color: var(--lum-text-main);
    font-family: 'Plus Jakarta Sans', sans-serif;
    min-height: 100vh;
  }

  .lum-serif {
    font-family: 'Playfair Display', Georgia, serif;
  }

  /* ── Header ── */
  .lum-header {
    position: fixed; top: 0; left: 0; right: 0; z-index: 50;
    height: 64px;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 24px;
    background: rgba(250, 248, 245, 0.94);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border-bottom: 1px solid var(--lum-card-border);
  }

  .lum-brand {
    display: flex; align-items: center; gap: 10px; text-decoration: none;
  }

  .lum-logo-img {
    height: 36px; width: auto; max-width: 120px; object-fit: contain;
  }

  .lum-brand-name {
    font-family: 'Playfair Display', Georgia, serif;
    font-size: 22px; font-weight: 800; letter-spacing: 0.08em;
    color: var(--lum-text-main); text-transform: uppercase;
  }

  /* ── Lang Toggle ── */
  .lum-lang-wrap {
    display: flex; background: #EFECE6; border-radius: 999px; padding: 3px; gap: 2px;
  }
  .lum-lang-btn {
    padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 700;
    cursor: pointer; border: none; background: transparent; color: var(--lum-text-muted);
    transition: all 0.2s; letter-spacing: 0.04em;
  }
  .lum-lang-btn.active {
    background: var(--lum-surface); color: var(--lum-primary);
    box-shadow: 0 2px 6px rgba(0,0,0,0.06);
  }

  /* ── Waiter Btn ── */
  .lum-waiter-btn {
    display: flex; align-items: center; gap: 6px;
    padding: 8px 18px; border-radius: 999px;
    background: var(--lum-primary);
    color: #FFFFFF; font-size: 13px; font-weight: 700;
    cursor: pointer; border: none; transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(122, 62, 29, 0.25);
  }
  .lum-waiter-btn:hover {
    background: var(--lum-primary-hover); transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(122, 62, 29, 0.35);
  }

  /* ── Table Badge ── */
  .lum-table-badge {
    display: flex; align-items: center; gap: 5px;
    padding: 6px 14px; border-radius: 999px;
    background: var(--lum-primary-light);
    border: 1px solid rgba(122, 62, 29, 0.15);
    color: var(--lum-primary); font-size: 12px; font-weight: 700;
  }

  /* ── Hero ── */
  .lum-hero {
    position: relative; width: 100%;
    height: 48vh; min-height: 360px; max-height: 520px;
    display: flex; align-items: flex-end;
    overflow: hidden;
  }
  .lum-hero-bg {
    position: absolute; inset: 0; background-size: cover; background-position: center;
    transition: transform 0.8s ease;
  }
  .lum-hero:hover .lum-hero-bg { transform: scale(1.03); }
  .lum-hero-overlay {
    position: absolute; inset: 0;
    background: linear-gradient(to top, rgba(15, 12, 10, 0.92) 0%, rgba(15, 12, 10, 0.5) 45%, rgba(0,0,0,0.15) 100%);
  }
  .lum-hero-content {
    position: relative; width: 100%; max-width: 1280px; margin: 0 auto;
    padding: 0 28px 36px;
  }

  .lum-hero-title {
    font-family: 'Playfair Display', serif;
    font-size: clamp(34px, 6vw, 60px);
    font-weight: 800; color: #FFFFFF;
    letter-spacing: -0.01em; line-height: 1.1;
    margin: 0 0 10px;
  }

  .lum-hero-meta {
    display: flex; flex-wrap: wrap; align-items: center; gap: 12px;
    color: rgba(255, 255, 255, 0.85); font-size: 13px; font-weight: 500;
  }
  .lum-hero-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 14px; border-radius: 999px;
    background: rgba(255, 255, 255, 0.15);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #FFFFFF; font-size: 12px; font-weight: 600;
  }

  /* ── Sticky Nav Bar (Centered Stack) ── */
  .lum-sticky-nav {
    position: sticky; top: 64px; z-index: 40;
    background: rgba(250, 248, 245, 0.97);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    border-bottom: 1px solid var(--lum-card-border);
    box-shadow: 0 4px 16px rgba(0,0,0,0.02);
  }
  .lum-nav-row {
    max-width: 960px; margin: 0 auto; padding: 14px 20px 8px;
    display: flex; flex-direction: column; align-items: center; gap: 12px;
  }
  .lum-cat-scroll {
    display: flex; align-items: center; justify-content: center; gap: 8px;
    overflow-x: auto; scrollbar-width: none; width: 100%; max-width: 100%;
    padding-bottom: 2px;
  }
  .lum-cat-scroll::-webkit-scrollbar { display: none; }

  .lum-cat-tab {
    flex-shrink: 0; padding: 8px 20px; height: 36px; border-radius: 999px;
    font-size: 13px; font-weight: 700; cursor: pointer;
    border: 1px solid #E5E0D8; background: #EFECE6; color: var(--lum-text-muted);
    transition: all 0.2s ease; text-decoration: none; display: inline-flex; align-items: center; justify-content: center;
    box-sizing: border-box;
  }
  .lum-cat-tab:hover { background: #E5E0D8; color: var(--lum-text-main); }
  .lum-cat-tab.active {
    background: var(--lum-surface); border-color: var(--lum-text-main); color: var(--lum-text-main);
  }

  .lum-search-wrap {
    position: relative; width: 100%; max-width: 440px; margin: 0 auto;
  }
  .lum-search-input {
    width: 100%; padding: 9px 18px 9px 40px; height: 38px; border-radius: 999px;
    border: 1px solid var(--lum-card-border); background: var(--lum-surface);
    font-size: 13px; color: var(--lum-text-main); outline: none; transition: all 0.2s;
    box-shadow: 0 2px 8px rgba(0,0,0,0.02); box-sizing: border-box;
  }
  .lum-search-input:focus { border-color: var(--lum-primary); box-shadow: 0 0 0 3px rgba(122,62,29,0.12); }
  .lum-search-icon {
    position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
    font-size: 18px; color: var(--lum-text-light); pointer-events: none;
  }

  /* ── Dietary Filters Row (Centered in middle under Search Bar) ── */
  .lum-filter-row {
    max-width: 960px; margin: 0 auto; padding: 4px 20px 14px;
    display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap;
  }
  .lum-filter-row::-webkit-scrollbar { display: none; }
  .lum-filter-label {
    font-size: 11px; font-weight: 800; color: var(--lum-text-light);
    letter-spacing: 0.1em; text-transform: uppercase; margin-right: 6px; flex-shrink: 0;
    display: inline-flex; align-items: center; height: 34px; line-height: 1;
  }
  .lum-filter-chip {
    flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    height: 34px; padding: 0 16px; border-radius: 999px; font-size: 12px; font-weight: 600;
    border: 1px solid var(--lum-card-border); background: var(--lum-surface);
    color: var(--lum-text-muted); cursor: pointer; transition: all 0.2s; white-space: nowrap;
    box-sizing: border-box; box-shadow: 0 2px 6px rgba(0,0,0,0.02);
  }
  .lum-filter-chip:hover { border-color: var(--lum-text-light); color: var(--lum-text-main); transform: translateY(-1px); }
  .lum-filter-chip.active {
    background: var(--lum-primary-light); border-color: var(--lum-primary);
    color: var(--lum-primary); font-weight: 700; box-shadow: 0 2px 8px rgba(122,62,29,0.12);
  }

  /* ── Section Title ── */
  .lum-section-header {
    display: flex; align-items: center; gap: 12px; margin-bottom: 24px;
  }
  .lum-section-bar {
    width: 4px; height: 26px; border-radius: 2px; background: var(--lum-primary); flex-shrink: 0;
  }
  .lum-section-title {
    font-family: 'Playfair Display', serif;
    font-size: 24px; font-weight: 800; color: var(--lum-text-main); letter-spacing: -0.01em;
  }
  .lum-section-count {
    font-size: 11px; font-weight: 700; color: var(--lum-text-muted);
    background: #EFECE6; border-radius: 999px; padding: 3px 12px; margin-left: 4px;
  }

  /* ── Food Card ── */
  .lum-card {
    background: var(--lum-surface);
    border-radius: 16px; overflow: hidden;
    border: 1px solid var(--lum-card-border);
    transition: transform 0.25s ease, border-color 0.25s ease;
    display: flex; flex-direction: column; justify-content: space-between;
    position: relative;
  }
  .lum-card:hover {
    transform: translateY(-2px);
    border-color: rgba(122, 62, 29, 0.2);
  }
  .lum-card.unavailable { opacity: 0.5; filter: grayscale(1); }

  .lum-card-img-container {
    position: relative; aspect-ratio: 16/10; overflow: hidden; background: #F0ECE6;
  }
  .lum-card-img {
    width: 100%; height: 100%; object-fit: cover; transition: transform 0.6s ease;
  }
  .lum-card:hover .lum-card-img { transform: scale(1.05); }

  .lum-card-badges {
    position: absolute; top: 10px; right: 10px; display: flex; gap: 4px; z-index: 10;
  }
  .lum-card-badge {
    width: 28px; height: 28px; border-radius: 8px;
    background: rgba(255, 255, 255, 0.92); backdrop-filter: blur(4px);
    display: flex; items-center; justify-content: center; font-size: 13px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  }

  .lum-card-body { padding: 18px; flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
  .lum-card-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
  .lum-card-title {
    font-family: 'Playfair Display', serif;
    font-size: 17px; font-weight: 700; color: var(--lum-text-main); line-height: 1.3;
  }
  .lum-card-price {
    font-size: 16px; font-weight: 800; color: var(--lum-primary); white-space: nowrap;
  }
  .lum-card-desc {
    font-size: 12.5px; color: var(--lum-text-muted); line-height: 1.55; margin-bottom: 16px;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }

  /* ── Card Add Button ── */
  .lum-add-btn {
    width: 100%; padding: 11px; border-radius: 10px;
    background: #EFECE6; color: var(--lum-text-main);
    font-size: 13px; font-weight: 700; border: none; cursor: pointer;
    transition: all 0.2s; text-align: center;
  }
  .lum-add-btn:hover {
    background: var(--lum-primary-light); color: var(--lum-primary);
  }
  .lum-add-btn:disabled { opacity: 0.5; cursor: not-allowed; }

  .lum-stepper {
    display: flex; align-items: center; justify-content: space-between;
    background: var(--lum-primary-light); border-radius: 10px; padding: 3px;
  }
  .lum-step-btn {
    width: 34px; height: 34px; border-radius: 8px; border: none;
    background: var(--lum-surface); color: var(--lum-primary);
    font-size: 16px; font-weight: 800; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 2px 4px rgba(0,0,0,0.06); transition: all 0.15s;
  }
  .lum-step-btn:hover { background: var(--lum-primary); color: #FFFFFF; }
  .lum-step-num { font-size: 15px; font-weight: 800; color: var(--lum-primary); }

  /* ── Spotlight / List Row Item ── */
  .lum-spotlight-card {
    background: var(--lum-surface); border-radius: 14px; padding: 16px 20px;
    border: 1px solid var(--lum-card-border);
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    transition: all 0.2s;
  }
  .lum-spotlight-card:hover { border-color: var(--lum-primary); transform: translateX(2px); }
  .lum-spotlight-info { flex: 1; min-width: 0; }
  .lum-spotlight-title {
    font-family: 'Playfair Display', serif; font-size: 16px; font-weight: 700; color: var(--lum-text-main);
  }
  .lum-spotlight-desc { font-size: 12px; color: var(--lum-text-muted); margin-top: 4px; }
  .lum-spotlight-dots {
    flex: 1; border-bottom: 2px dotted var(--lum-card-border); margin: 0 12px; height: 1px;
  }
  .lum-spotlight-right { display: flex; align-items: center; gap: 16px; flex-shrink: 0; }
  .lum-spotlight-price { font-size: 16px; font-weight: 800; color: var(--lum-primary); }
  .lum-spotlight-add {
    width: 36px; height: 36px; border-radius: 50%; background: var(--lum-primary-light);
    border: none; color: var(--lum-primary); cursor: pointer;
    display: flex; align-items: center; justify-content: center; transition: all 0.2s;
  }
  .lum-spotlight-add:hover { background: var(--lum-primary); color: #FFFFFF; }

  /* ── Floating Cart Button ── */
  .lum-cart-pill {
    position: fixed; bottom: 84px; right: 28px; z-index: 50;
    display: flex; align-items: center; gap: 10px;
    padding: 14px 26px; border-radius: 999px; border: none; cursor: pointer;
    background: var(--lum-primary); color: #FFFFFF;
    font-size: 14px; font-weight: 800;
    box-shadow: 0 8px 32px rgba(122, 62, 29, 0.4);
    transition: all 0.25s cubic-bezier(0.34,1.56,0.64,1);
  }
  .lum-cart-pill:hover { transform: scale(1.05); background: var(--lum-primary-hover); }
  .lum-cart-count-badge {
    background: #FFFFFF; color: var(--lum-primary);
    width: 22px; height: 22px; border-radius: 50%;
    font-size: 12px; font-weight: 800;
    display: flex; align-items: center; justify-content: center;
  }

  /* ── Pop-Up Window Modals ── */
  .lum-modal-backdrop {
    position: fixed; inset: 0; z-index: 100;
    display: flex; align-items: center; justify-content: center;
    padding: 20px; background: rgba(15,12,10,0.7);
    backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  }
  .lum-popup-window {
    background: var(--lum-surface); border-radius: 24px;
    width: 100%; max-width: 480px; max-height: 85vh;
    box-shadow: 0 24px 72px rgba(0,0,0,0.25);
    border: 1px solid var(--lum-card-border);
    display: flex; flex-direction: column; overflow: hidden;
    animation: popUp 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  @keyframes popUp {
    from { transform: scale(0.92); opacity: 0; }
    to { transform: scale(1); opacity: 1; }
  }
  .lum-drawer-header { display: flex; justify-content: space-between; align-items: center; padding: 18px 24px 14px; border-bottom: 1px solid var(--lum-card-border); }
  .lum-drawer-title { font-family: 'Playfair Display', serif; font-size: 20px; font-weight: 700; color: var(--lum-text-main); }
  .lum-drawer-close { width: 32px; height: 32px; border-radius: 50%; background: #EFECE6; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; color: var(--lum-text-muted); }
  .lum-drawer-body { overflow-y: auto; flex: 1; padding: 16px 24px; }
  .lum-drawer-footer { padding: 16px 24px; border-top: 1px solid var(--lum-card-border); }

  /* ── Footer ── */
  .lum-footer {
    background: #FAF8F5; border-top: 1px solid var(--lum-card-border);
    padding: 3rem 1.5rem 2.5rem; text-align: center; margin-top: 5rem;
  }
  .lum-footer-brand {
    font-family: 'Playfair Display', serif; font-size: 24px; font-weight: 800;
    color: var(--lum-text-main); text-transform: uppercase; margin-bottom: 6px;
  }
  .lum-footer-sub { font-size: 13px; color: var(--lum-text-muted); margin-bottom: 20px; }
  .lum-footer-links {
    display: flex; flex-wrap: wrap; justify-content: center; gap: 20px;
    font-size: 12px; font-weight: 600; color: var(--lum-text-muted); margin-bottom: 24px;
  }
  .lum-footer-copy { font-size: 11px; color: var(--lum-text-light); }
`;

/* ─── Main Component ─────────────────────────────────────────── */
export default function MenuPage() {
  const router = useRouter();
  const [menuLang, setMenuLang] = useState<MenuLang>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("naklo_menu_lang") as MenuLang | null;
      return saved ?? "FR";
    }
    return "FR";
  });
  const tl = (key: Parameters<typeof t>[1]) => t(LANG_MAP[menuLang], key);
  const rtl = isRTL(LANG_MAP[menuLang]);

  const changeLang = (l: MenuLang) => {
    setMenuLang(l);
    localStorage.setItem("naklo_menu_lang", l);
    localStorage.setItem("naklo_lang", LANG_MAP[l]);
  };

  const [categories, setCategories] = useState<Category[]>([]);
  const [restaurant, setRestaurant] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [activeSection, setActiveSection] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const navRef = useRef<HTMLDivElement>(null);
  const isScrollingRef = useRef(false);
  const [tableId, setTableId] = useState<string | null>(null);
  const [tableNumber, setTableNumber] = useState<string | null>(null);
  const [isWaiterModalOpen, setIsWaiterModalOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "error" | "success" } | null>(null);

  // Customization States
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [customizingSize, setCustomizingSize] = useState<Size | null>(null);
  const [customizingExcluded, setCustomizingExcluded] = useState<string[]>([]);
  const [customizingSelectedExtras, setCustomizingSelectedExtras] = useState<ExtraOption[]>([]);

  // Pro Features State
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [customFilters, setCustomFilters] = useState<{id: string; label: string; icon: string}[]>([]);

  const showToast = (msg: string, type: "error" | "success" = "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  /* -- Fetch Data -- */
  useEffect(() => {
    let currentTableId: string | null = null;
    const match = document.cookie.match(/(^| )naklo_table_id=([^;]+)/);
    if (match) { currentTableId = match[2]; setTableId(currentTableId); }

    const fetchMenu = async () => {
      try {
        const slugCookie = document.cookie.match(/(^| )naklo_restaurant_slug=([^;]+)/);
        const slug = slugCookie?.[2] || localStorage.getItem("naklo_restaurant_slug") || "dar-zitoun";
        const tParam = currentTableId ? `?tableId=${encodeURIComponent(currentTableId)}` : "";
        const res = await fetch(`/api/restaurants/${encodeURIComponent(slug)}/menu${tParam}`);
        if (!res.ok) throw new Error("Failed to fetch menu");
        const data = await res.json();
        setRestaurant(data.restaurant);
        if (data.restaurant?.id) {
          localStorage.setItem("naklo_restaurant_id", data.restaurant.id);
        }
        if (slug) {
          localStorage.setItem("naklo_restaurant_slug", slug);
        }
        setCategories(data.categories);
        if (data.table) {
          if (data.table.number) setTableNumber(data.table.number);
          const savedCartTableId = localStorage.getItem("naklo_cart_table_id");
          // If table is free/available or customer switched tables, reset cart
          if (
            data.table.status === "available" ||
            data.table.status === "AVAILABLE" ||
            data.table.status === "FREE" ||
            (savedCartTableId && currentTableId && savedCartTableId !== currentTableId)
          ) {
            setCart([]);
            localStorage.removeItem("naklo_cart");
          }
          if (currentTableId) {
            localStorage.setItem("naklo_cart_table_id", currentTableId);
          }
        }
        if (data.categories.length > 0) setActiveSection(data.categories[0].id);

        const hours = data.settings?.openingHours;
        if (hours) {
          const parsed = parseOpeningHours(hours);
          const openNow = isOpenNow(parsed);
          setIsOpen(openNow);
        } else {
          setIsOpen(true);
        }

        // Load custom filters from settings
        if (data.settings?.customFilters) {
          try {
            const parsed = JSON.parse(data.settings.customFilters);
            if (Array.isArray(parsed)) setCustomFilters(parsed);
          } catch {}
        }
      } catch {
        setError("Error loading menu");
      } finally {
        setLoading(false);
      }
    };
    fetchMenu();
  }, []);

  /* -- Cart Sync -- */
  useEffect(() => {
    const stored = localStorage.getItem("naklo_cart");
    if (stored && categories.length > 0) {
      try {
        const parsed = JSON.parse(stored);
        const mappedCart = parsed.map((c: any) => {
          const original = categories.flatMap(cat => cat.items).find(i => i.id === c.menuItemId || i.id === c.id);
          return {
            ...c,
            item: original || { id: c.id, name: c.name, price: c.price, available: true } as MenuItem,
            selectedExtras: c.selectedExtras || [],
            excludedIngredients: c.excludedIngredients || [],
          };
        });
        setCart(mappedCart);
      } catch { }
    }
  }, [categories]);

  const cartTotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const getQty = (itemId: string) => cart.filter(c => c.menuItemId === itemId || c.item.id === itemId).reduce((sum, c) => sum + c.qty, 0);

  const saveCartToStorage = (updatedCart: CartItem[]) => {
    localStorage.setItem("naklo_cart", JSON.stringify(updatedCart.map(c => ({
      id: c.id, menuItemId: c.menuItemId, name: c.name, price: c.price, qty: c.qty, image: c.image, selectedExtras: c.selectedExtras || [], excludedIngredients: c.excludedIngredients || []
    }))));
  };

  const addCustomizedToCart = (item: MenuItem, size?: Size | null, excluded: string[] = [], selectedExtras: ExtraOption[] = []) => {
    const sizeName = size ? size.name : "standard";
    const excludedStr = excluded.length > 0 ? [...excluded].sort().join(",") : "none";
    const extrasKey = selectedExtras.map(s => `${s.name}:${s.price ?? 0}`).join("|");
    const cartId = `${item.id}-${sizeName}-${excludedStr}-${extrasKey || "none"}`;

    let displayName = getItemName(item);
    if (size) displayName += ` (${size.name})`;
    if (selectedExtras.length > 0) displayName += ` + ${selectedExtras.map(s => s.name).join(", ")}`;
    if (excluded.length > 0) displayName += ` - ${tl("without")}: ${excluded.join(", ")}`;

    const extrasTotal = selectedExtras.reduce((sum, s) => sum + (s.price ?? 0), 0);
    const price = item.price + (size ? size.extraPrice : 0) + extrasTotal;

    setCart(prev => {
      const exists = prev.find(c => c.id === cartId);
      const updated = exists
        ? prev.map(c => c.id === cartId ? { ...c, qty: c.qty + 1 } : c)
        : [...prev, { id: cartId, menuItemId: item.id, name: displayName, price, qty: 1, image: item.image, item, selectedSize: size?.name, excludedIngredients: excluded, selectedExtras }];
      saveCartToStorage(updated);
      return updated;
    });
  };

  const incrementCartItem = (cartId: string) => setCart(prev => { const u = prev.map(c => c.id === cartId ? { ...c, qty: c.qty + 1 } : c); saveCartToStorage(u); return u; });
  const decrementCartItem = (cartId: string) => setCart(prev => { const ex = prev.find(c => c.id === cartId); if (!ex) return prev; const u = ex.qty === 1 ? prev.filter(c => c.id !== cartId) : prev.map(c => c.id === cartId ? { ...c, qty: c.qty - 1 } : c); saveCartToStorage(u); return u; });

  const handleMenuPlusClick = (item: MenuItem) => {
    if (!isOpen) { showToast("The restaurant is currently closed.", "error"); return; }
    let itemIngredients: string[] = []; try { if (item.ingredients) itemIngredients = JSON.parse(item.ingredients); } catch { }
    let itemExtras: ExtraOption[] = []; try { if (item.extras) itemExtras = JSON.parse(item.extras); } catch { }
    let itemSizes: Size[] = []; try { if (item.sizes) itemSizes = JSON.parse(item.sizes); } catch { }

    if (itemIngredients.length > 0 || itemExtras.length > 0 || itemSizes.length > 0) {
      setCustomizingItem(item); setCustomizingSize(itemSizes.length > 0 ? itemSizes[0] : null);
      setCustomizingExcluded([]); setCustomizingSelectedExtras([]);
    } else {
      addCustomizedToCart(item, null, []);
    }
  };

  const handleMenuMinusClick = (itemId: string) => {
    const match = [...cart].reverse().find(c => c.menuItemId === itemId || c.item.id === itemId);
    if (match) decrementCartItem(match.id);
  };

  const toggleExtra = (extra: ExtraOption) => setCustomizingSelectedExtras(prev => prev.some(e => e.name === extra.name) ? prev.filter(e => e.name !== extra.name) : [...prev, extra]);
  const toggleTag = (tag: string) => setActiveTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);

  const placeOrder = async () => {
    try {
      const res = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: restaurant.id, tableId,
          items: cart.map(c => ({ id: c.menuItemId || c.item.id, name: c.name, price: c.price, qty: c.qty, notes: [c.selectedSize ? `Size: ${c.selectedSize}` : null, c.selectedExtras?.length ? `Extras: ${c.selectedExtras.map(s => s.name).join(", ")}` : null, c.excludedIngredients?.length ? `Without: ${c.excludedIngredients.join(", ")}` : null].filter(Boolean).join(" • ") }))
        })
      });
      if (res.ok) {
        const data = await res.json();
        setCart([]); localStorage.removeItem("naklo_cart"); setDrawerOpen(false);
        router.push(`/order-status?orderId=${data.order.id}`);
      } else { showToast("Failed to place order."); }
    } catch { showToast("Error placing order."); }
  };

  const handleCallWaiter = async () => {
    if (!tableId) { showToast(menuLang === "AR" ? "الرجاء مسح رمز طاولة أولاً" : "Veuillez d'abord scanner une table"); return; }
    try {
      const res = await fetch("/api/kitchen/notifications", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "waiter", restaurantId: restaurant.id, tableNumber: tableId })
      });
      if (res.ok) { setIsWaiterModalOpen(false); showToast(tl("waiterCalled"), "success"); }
    } catch { showToast("Error calling waiter"); }
  };

  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    categories.forEach(sec => {
      const el = sectionRefs.current[sec.id]; if (!el) return;
      const obs = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !isScrollingRef.current) setActiveSection(sec.id);
      }, { rootMargin: "-50% 0px -40% 0px", threshold: 0 });
      obs.observe(el); observers.push(obs);
    });
    return () => observers.forEach(o => o.disconnect());
  }, [categories]);

  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>(`[data-cat="${activeSection}"]`);
    if (nav && active) { const nr = nav.getBoundingClientRect(); const er = active.getBoundingClientRect(); if (er.left < nr.left || er.right > nr.right) active.scrollIntoView({ inline: "center", behavior: "smooth" }); }
  }, [activeSection]);

  const getItemName = (item: MenuItem) => menuLang === "AR" ? (item.nameAr || item.name) : menuLang === "EN" ? (item.nameEn ?? item.name) : item.name;
  const getCatName = (cat: Category) => menuLang === "AR" ? (cat.nameAr || cat.name) : menuLang === "EN" ? (cat.nameEn ?? cat.name) : cat.name;

  if (loading) return (
    <div className="lum-root" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <style>{LUMIERE_CSS}</style>
      <div style={{ width: "48px", height: "48px", borderRadius: "50%", border: "3px solid #EFECE6", borderTopColor: "#7A3E1D", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
  if (error) return (
    <div className="lum-root" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <style>{LUMIERE_CSS}</style>
      <p style={{ color: "#dc2626", fontWeight: 700 }}>{tl("error")}</p>
    </div>
  );

  const FILTERS = customFilters.length > 0 ? customFilters : [];

  return (
    <div className="lum-root" dir={rtl ? "rtl" : "ltr"} style={{ userSelect: "none" }}>
      <style>{LUMIERE_CSS}</style>

      {/* ── TOP HEADER BAR (ADMIN LOGO & NAME ONLY) ── */}
      <header className="lum-header">
        <div className="lum-brand">
          {restaurant?.logo ? (
            <img src={restaurant.logo} alt={restaurant.name} className="lum-logo-img" />
          ) : (
            <span className="lum-brand-name">{restaurant?.name || "LUMIÈRE"}</span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          {/* Language Selector */}
          <div className="lum-lang-wrap">
            {(["FR", "AR", "EN"] as MenuLang[]).map(l => (
              <button key={l} onClick={() => changeLang(l)} className={`lum-lang-btn${menuLang === l ? " active" : ""}`}>{l}</button>
            ))}
          </div>

          {/* Call Waiter Button — only for dine-in (table scanned) */}
          {tableId && (
            <button className="lum-waiter-btn" onClick={() => setIsWaiterModalOpen(true)}>
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>notifications_active</span>
              <span>{tl("callWaiter")}</span>
            </button>
          )}

          {/* Table Badge */}
          <div className="lum-table-badge">
            <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>{tableId ? "table_restaurant" : "takeout_dining"}</span>
            {tableId ? `${tl("tableLabel")} ${tableNumber || tableId}` : tl("takeaway")}
          </div>

          {/* Cart Header Button */}
          <button
            onClick={() => setDrawerOpen(true)}
            className="relative flex items-center justify-center p-2 rounded-full bg-[#EFECE6] text-[#7A3E1D] hover:bg-[#E5E0D8] transition-all cursor-pointer"
            title={tl("cart")}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>shopping_bag</span>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-[#7A3E1D] text-white text-[10px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <main style={{ paddingTop: "64px", paddingBottom: "112px" }}>

        {/* ── HERO BANNER (ADMIN COVER PHOTO & HOURLY OVERLAY) ── */}
        <div className="lum-hero">
          <div
            className="lum-hero-bg"
            style={{ backgroundImage: restaurant?.coverPhoto ? `url('${restaurant.coverPhoto}')` : `url('https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1600&q=80')` }}
          />
          <div className="lum-hero-overlay" />

          <div className="lum-hero-content">
            <h1 className="lum-hero-title">{restaurant?.name || "LUMIÈRE"}</h1>
            <div className="lum-hero-meta">
              <span>{restaurant?.cuisine || "Modern French Fusion"}</span>
              <span>•</span>
              <span className="flex items-center gap-1">⭐ 4.9</span>
              <span>•</span>
              <div className="lum-hero-pill">
                <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>schedule</span>
                {isOpen ? "Open Now" : "Closed"}
              </div>
            </div>
          </div>
        </div>

        {/* ── STICKY NAV & SEARCH BAR ── */}
        <div className="lum-sticky-nav">
          <div className="lum-nav-row">
            <div ref={navRef} className="lum-cat-scroll">
              {categories.map(sec => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  data-cat={sec.id}
                  className={`lum-cat-tab${activeSection === sec.id ? " active" : ""}`}
                  onClick={e => {
                    e.preventDefault();
                    setActiveSection(sec.id);
                    isScrollingRef.current = true;
                    document.getElementById(sec.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    setTimeout(() => { isScrollingRef.current = false; }, 900);
                  }}
                >
                  {getCatName(sec)}
                </a>
              ))}
            </div>

            {/* Search Input */}
            <div className="lum-search-wrap">
              <span className="material-symbols-outlined lum-search-icon">search</span>
              <input
                type="text"
                placeholder="Search menu..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="lum-search-input"
              />
            </div>
          </div>

          {/* Dietary Filters */}
          {FILTERS.length > 0 && (
          <div className="lum-filter-row">
            <span className="lum-filter-label">{tl("filters")}</span>
            {FILTERS.map(tag => {
              const isActive = activeTags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  onClick={() => toggleTag(tag.id)}
                  className={`lum-filter-chip${isActive ? " active" : ""}`}
                >
                  <span>{tag.icon}</span>
                  {tag.label}
                  {isActive && <span className="material-symbols-outlined" style={{ fontSize: "12px" }}>check</span>}
                </button>
              );
            })}
          </div>
          )}
        </div>

        {/* ── MENU SECTIONS GRID & SPOTLIGHT ── */}
        <div style={{ padding: "2.5rem 24px 0", maxWidth: "1280px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "3.5rem" }}>
          {categories.map((section, idx) => {
            const filteredItems = section.items.filter(item => {
              const matchesSearch = searchQuery === "" || getItemName(item).toLowerCase().includes(searchQuery.toLowerCase()) || (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
              if (!matchesSearch) return false;
              if (activeTags.length === 0) return true;
              let tags: string[] = []; try { if (item.tags) tags = JSON.parse(item.tags); } catch { }
              return activeTags.every(tag => tags.includes(tag));
            });
            if (filteredItems.length === 0) return null;

            // Render as Spotlight format for certain sections or normal grid
            const isSpotlight = idx === 1 && filteredItems.length <= 3;

            return (
              <section key={section.id} id={section.id} ref={el => { sectionRefs.current[section.id] = el; }}>
                {/* Section Title Header */}
                <div className="lum-section-header">
                  <div className="lum-section-bar" />
                  <h2 className="lum-section-title">{getCatName(section)}</h2>
                  <span className="lum-section-count">{filteredItems.length} items</span>
                </div>

                {isSpotlight ? (
                  /* ── Mains Spotlight List Layout ── */
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {filteredItems.map(item => {
                      const qty = getQty(item.id);
                      return (
                        <div key={item.id} className="lum-spotlight-card">
                          <div className="lum-spotlight-info">
                            <div className="lum-spotlight-title">{getItemName(item)}</div>
                            {item.description && <div className="lum-spotlight-desc">{item.description}</div>}
                          </div>
                          <div className="lum-spotlight-dots" />
                          <div className="lum-spotlight-right">
                            <div className="lum-spotlight-price">{item.price.toLocaleString()} DZD</div>
                            {qty === 0 ? (
                              <button className="lum-spotlight-add" onClick={() => handleMenuPlusClick(item)}>
                                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-2">
                                <button className="lum-step-btn" onClick={() => handleMenuMinusClick(item.id)}>-</button>
                                <span className="lum-step-num">{qty}</span>
                                <button className="lum-step-btn" onClick={() => handleMenuPlusClick(item)}>+</button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* ── 3-Column Standard Grid Layout ── */
                  <div style={{ display: "grid", gap: "24px", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))" }}>
                    {filteredItems.map(item => {
                      const qty = getQty(item.id);
                      let tags: string[] = []; try { if (item.tags) tags = JSON.parse(item.tags); } catch { }

                      return (
                        <div key={item.id} className={`lum-card${!item.available ? " unavailable" : ""}`}>
                          {/* Image & Badges */}
                          <div className="lum-card-img-container">
                            <img
                              src={item.image || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80"}
                              alt={getItemName(item)}
                              className="lum-card-img"
                            />
                            <div className="lum-card-badges">
                              {tags.includes("vegan") && <div className="lum-card-badge">🌱</div>}
                              {tags.includes("gluten-free") && <div className="lum-card-badge">🌾</div>}
                              {tags.includes("spicy") && <div className="lum-card-badge">🌶️</div>}
                              {tags.includes("halal") && <div className="lum-card-badge">☪️</div>}
                            </div>
                          </div>

                          {/* Body Content */}
                          <div className="lum-card-body">
                            <div>
                              <div className="lum-card-header">
                                <h3 className="lum-card-title">{getItemName(item)}</h3>
                                <div className="lum-card-price">{item.price.toLocaleString()} <span style={{ fontSize: "10px", fontWeight: 600, color: "var(--lum-text-light)" }}>DZD</span></div>
                              </div>
                              {item.description && <p className="lum-card-desc">{item.description}</p>}
                            </div>

                            {/* Add Button / Stepper */}
                            {item.available ? (
                              qty === 0 ? (
                                <button className="lum-add-btn" onClick={() => handleMenuPlusClick(item)} disabled={!isOpen}>
                                  {isOpen ? "Add to Order" : "Closed"}
                                </button>
                              ) : (
                                <div className="lum-stepper">
                                  <button className="lum-step-btn" onClick={() => handleMenuMinusClick(item.id)}>-</button>
                                  <span className="lum-step-num">{qty}</span>
                                  <button className="lum-step-btn" onClick={() => handleMenuPlusClick(item)}>+</button>
                                </div>
                              )
                            ) : (
                              <button className="lum-add-btn" disabled>Sold Out</button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* ── LUXURY FOOTER ── */}
        <footer className="lum-footer">
          <div className="lum-footer-brand">{restaurant?.name || "LUMIÈRE"}</div>
          <div className="lum-footer-sub">The pinnacle of gastronomy in a digital shell.</div>

          <div className="lum-footer-links">
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
            <span>Contact Us</span>
            <span>Allergens Guide</span>
          </div>

          <div className="lum-footer-copy">
            © {new Date().getFullYear()} {restaurant?.name || "Lumière Gastronomy"}. All rights reserved.
          </div>
        </footer>
      </main>

      {/* ── FLOATING CART BUTTON ── */}
      {cartCount > 0 && !drawerOpen && (
        <button className="lum-cart-pill" onClick={() => setDrawerOpen(true)}>
          <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>shopping_bag</span>
          <span>View Order ({cartTotal.toLocaleString()} DZD)</span>
          <div className="lum-cart-count-badge">{cartCount}</div>
        </button>
      )}

      {/* ── CART POP-UP WINDOW MODAL ── */}
      {drawerOpen && (
        <div className="lum-modal-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="lum-popup-window" onClick={e => e.stopPropagation()}>
            <div className="lum-drawer-header">
              <span className="lum-drawer-title">{tl("cart")}</span>
              <button className="lum-drawer-close" onClick={() => setDrawerOpen(false)}>
                <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>close</span>
              </button>
            </div>
            <div className="lum-drawer-body" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {cart.length === 0 ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 0", gap: "12px" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: "48px", color: "var(--lum-text-light)" }}>shopping_bag</span>
                  <p style={{ color: "var(--lum-text-muted)", fontSize: "14px" }}>{tl("cartEmpty")}</p>
                </div>
              ) : cart.map(ci => (
                <div key={ci.id} className="flex items-center gap-3 p-3 bg-[#FAF8F5] rounded-xl border border-[#EAE6DF]">
                  <img src={ci.image || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=200&q=80"} alt={ci.name} className="w-12 h-12 rounded-lg object-cover" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[#1F1A17] truncate">{ci.name}</p>
                    <p className="text-xs font-bold text-[#7A3E1D]">{ci.price.toLocaleString()} DZD</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="lum-step-btn" style={{ width: 30, height: 30 }} onClick={() => decrementCartItem(ci.id)}>-</button>
                    <span className="font-bold text-sm">{ci.qty}</span>
                    <button className="lum-step-btn" style={{ width: 30, height: 30 }} onClick={() => incrementCartItem(ci.id)}>+</button>
                  </div>
                </div>
              ))}
            </div>
            {cart.length > 0 && (
              <div className="lum-drawer-footer">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm font-bold text-gray-500">{tl("total")}</span>
                  <span className="text-xl font-extrabold text-[#7A3E1D]">{cartTotal.toLocaleString()} DZD</span>
                </div>
                <button className="lum-waiter-btn w-full justify-center py-3 text-base rounded-xl" onClick={placeOrder}>
                  {tl("placeOrder")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── BOTTOM NAV ── */}
      <BottomNav cartCount={cartCount} />

      {/* ── WAITER MODAL ── */}
      {isWaiterModalOpen && (
        <div
          style={{
            position: "fixed", inset: 0, zIndex: 9999,
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "24px",
            backgroundColor: "rgba(0,0,0,0.45)",
            backdropFilter: "blur(6px)",
          }}
          onClick={() => setIsWaiterModalOpen(false)}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "24px",
              padding: "32px 28px 24px",
              width: "100%",
              maxWidth: "360px",
              minWidth: "280px",
              textAlign: "center",
              boxShadow: "0 24px 80px rgba(0,0,0,0.2)",
              animation: "fadeInUp 0.2s ease",
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Icon */}
            <div style={{
              width: 72, height: 72, borderRadius: "50%",
              background: "#F4ECE6", color: "#7A3E1D",
              display: "flex", alignItems: "center", justifyContent: "center",
              margin: "0 auto 20px",
            }}>
              <span className="material-symbols-outlined" style={{ fontSize: 36, fontVariationSettings: "'FILL' 1" }}>
                notifications_active
              </span>
            </div>

            {/* Title */}
            <h3 style={{ fontFamily: "serif", fontSize: 22, fontWeight: 700, color: "#1F1A17", marginBottom: 8 }}>
              {menuLang === "AR" ? "استدعاء النادل" : "Call a Waiter"}
            </h3>

            {/* Description */}
            <p style={{ fontSize: 14, color: "#6B7280", marginBottom: 28, lineHeight: 1.6 }}>
              {menuLang === "AR"
                ? "هل ترغب في استدعاء نادل إلى طاولتك؟"
                : "A waiter will come to your table shortly."}
            </p>

            {/* Buttons */}
            <div style={{ display: "flex", gap: 12 }}>
              <button
                style={{
                  flex: 1, padding: "12px 0", borderRadius: 14,
                  border: "1.5px solid #E5E7EB", fontWeight: 700,
                  color: "#374151", fontSize: 14, background: "#fff",
                  cursor: "pointer",
                }}
                onClick={() => setIsWaiterModalOpen(false)}
              >
                {menuLang === "AR" ? "إلغاء" : "Cancel"}
              </button>
              <button
                style={{
                  flex: 1, padding: "12px 0", borderRadius: 14,
                  background: "#7A3E1D", color: "#fff", fontWeight: 700,
                  fontSize: 14, border: "none", cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(122,62,29,0.35)",
                }}
                onClick={handleCallWaiter}
              >
                {menuLang === "AR" ? "تأكيد" : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TOAST ── */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[200]">
          <div className={`px-5 py-3 rounded-xl font-bold text-sm text-white shadow-xl flex items-center gap-2 ${toast.type === "error" ? "bg-red-700" : "bg-emerald-700"}`}>
            <span>{toast.msg}</span>
          </div>
        </div>
      )}
    </div>
  );
}
