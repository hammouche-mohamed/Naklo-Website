"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import BottomNav from "@/components/shared/BottomNav";

/* ─── Types ─────────────────────────────────────────────── */
type Lang = "FR" | "AR" | "EN";

interface MenuItem {
  id: string;
  name: string;
  nameAr: string;
  nameEn?: string;
  price: number;
  priceLabel: string;
  description?: string;
  img?: string;
  icon?: string;
  badges?: string[];
  tags?: string[];
  stock?: number;
  upsellText?: string;
  upsellItems?: string[];
  available: boolean;
}

interface CartItem {
  item: MenuItem;
  qty: number;
}

/* ─── Data ───────────────────────────────────────────────── */
const menuSections = [
  {
    id: "starters",
    title: { FR: "Entrées", AR: "مقبلات", EN: "Starters" },
    items: [
      {
        id: "chorba-frik",
        name: "Chorba Frik",
        nameAr: "شربة فريك",
        nameEn: "Cracked Wheat Soup",
        price: 450,
        priceLabel: "450 DZD",
        description: "Traditional cracked wheat soup with lamb and fresh coriander.",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuArDYp3xscOciuqSZFpkykV3PkT-iZlaPQtZvDoHEZb1vVi9skt0Wb8UlOg5m3nfyL_eWkApRbu0_pGGKKorSAFietvhGleUOlJ0Shbsa9jxvNxAzxsSPa5Yu8bgSxPp4hDCzFA-w0txX9kySpfg-5Cm2wreqpzeGZTRloXQwJ_NJd2_LvpyPUyKWOMneUiCcKIMiaM3tVWnAlbtR5Sm_IR6VVGPZfK6DwRMtJf4HxAbc0UtOLWTb-uYLXTorxXtWRffbMo_T5Hbbot",
        badges: [],
        tags: ["halal"],
        available: true,
      },
    ] as MenuItem[],
  },
  {
    id: "mains",
    title: { FR: "Plats", AR: "أطباق", EN: "Mains" },
    items: [
      {
        id: "couscous-royal",
        name: "Couscous Royal",
        nameAr: "كسكس ملكي",
        nameEn: "Royal Couscous",
        price: 1500,
        priceLabel: "1,500 DZD",
        description: "Slow-cooked semolina with seven vegetables and tender lamb.",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuCTVw3we7usKq4PVL3Ei5DzjiRosNaDeUFhyuMDRGoAlYhuDQUgucEyzucAOb3YSPMDs7nn_53XqGzdT0bvA1l8oT52pfCUKxgXAXKV_f96ab2Jb_8bJraFUkqU_eBk5cU_SOMK4QUtB1m6juxKrwRtSJwy_ZtZTzYdr2NjPi1AjV3GeuH3p6L6O0RwKhuXh-AoN747q4zG5V_BDpZLTzU_hQUedn2UotSZ4E_KeY1bwsHe-0KMWhzr6Q4SmZGhrWmR14pbu977RLWR",
        badges: ["Popular", "Tradition"],
        tags: ["halal"],
        stock: 2,
        upsellText: "Make it a Royal Meal?",
        upsellItems: ["mint-tea", "qalb-ellouz"],
        available: true,
      },
      {
        id: "tajine-zitoune",
        name: "Tajine Zitoune",
        nameAr: "طاجين زيتون",
        nameEn: "Olive Tajine",
        price: 1200,
        priceLabel: "1,200 DZD",
        description: "Braised chicken with green olives, preserved lemon and spices.",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuBkAed1rp8w9uXFQcCcVSQ3Uwn1jStn6vBTtoqEco0WxYx2mudIOKVCvS8G9B3Pkpp4xLmekgonW28-G7DPZgg7wgzBMQ8WhL03ZCElnAyXWgOa-G6XYeCl2eOcdsd8yvj_vspPjGFLaLUUH1T1JnPcLvJWHqr_g7FFXemuc6Tm_Q0Ny_BPfAdLuochGAHfcZnVC21dX6FcyMsA6bd0RU7XB5iCxhVVzBvKyC3lrvXA7S3Wc_SaXaPqksgZxDEFwLZLVXcAeVXID0Sq",
        badges: [],
        tags: ["halal", "gluten-free"],
        available: true,
      },
      {
        id: "merguez",
        name: "Merguez",
        nameAr: "مرقاز",
        nameEn: "Spiced Lamb Sausage",
        price: 800,
        priceLabel: "800 DZD",
        description: "Grilled spiced lamb sausages with harissa and flatbread.",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuDltSeLMMak6S64yBYtv2s_pucM8QKngOfYDG1UQm6dw1AEX-oZit_jGidVfExntJPPA8PQ85VVt1JeupqpHbpz6hlC3QEz-7mVhpytuoRQcqRGSCI3GYOMh1CDBxA65wECfcKjiGIzI-T5cdHvFQmhR2hYB_TIjog59dOY9nzj5hjV5M9pFszwA8MXc7L09b1ul0lCDVm00FaxD-JzN3r9uU0sxIUp8Rc4Iv5KCdI7wMnWfFVNuElLmRXhuX7xl92nkMu5B_FPkCHl",
        badges: [],
        tags: ["halal", "spicy"],
        available: false,
      },
    ] as MenuItem[],
  },
  {
    id: "specials",
    title: { FR: "Spécialités", AR: "خاص", EN: "Specials" },
    items: [
      {
        id: "mechoui",
        name: "Mechoui",
        nameAr: "مشوي",
        nameEn: "Roasted Lamb",
        price: 2800,
        priceLabel: "2,800 DZD",
        description: "Whole-roasted lamb seasoned with cumin, coriander and butter — a feast.",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuDH6xixZnmzbIRJPTubLAfVPjEI5vriJS7GhMkHVCqncP2hzBwSz7UevwnJtq3WS5evHSBph_YgdLMbNDAsaHnTD2G5-X64AaG0K-wZ3flXkUG8ex9h4mMyW1j4hJQsSbppcg-yHFABRb4_dxJqIlhVx6t_xSVp4bw4pgSstkssREpfP5lakTWnj0yObJ1sBpWsQnIv2Lbp01gWIHjQk7C1kfKc_w5jiVgr3WYsAqb934qTQ03gvkpKOSsnpZYURDBVWJy9xNx9bqRl",
        badges: ["Chef's Special", "Limited"],
        tags: ["halal", "gluten-free"],
        available: true,
      },
      {
        id: "bourak",
        name: "Bourak Plate",
        nameAr: "بوراك",
        nameEn: "Pastry Plate",
        price: 900,
        priceLabel: "900 DZD",
        description: "6 golden fried pastries stuffed with spiced meat and fresh herbs.",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuA3o-QlE3hZBU8471oOMxvEE44TdVkkXMFwN7P24lu0OfPJpg_qA_BGMSJFfio13ShxVvrGJlXzCcaYlbpO0-xdE5RVIJgRx5IQCfMQYvzTLIZO12sjCTthU44ns2lVrOfNUseHnUzarlPvIgNEjhQSMxJ75SRlIVD9-ejUV9tk7LhpU0kDyN6RvMr7caG1cn5Ck0Dg0vmPI-yQBX_SuiwF7GxYMEW3dmH3fSlGCxib9S3YfCvz8micVfxTTQDfU0PKWiIoEwhXOYcW",
        badges: [],
        available: true,
      },
    ] as MenuItem[],
  },
  {
    id: "desserts",
    title: { FR: "Desserts", AR: "حلويات", EN: "Desserts" },
    items: [
      {
        id: "makroud",
        name: "Makroud",
        nameAr: "مقروط",
        nameEn: "Date Semolina Cookie",
        price: 150,
        priceLabel: "150 DZD",
        description: "Deep-fried semolina pastry filled with date paste and soaked in honey.",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuB8eTpllZNIPncHBh5gBmwgbhQB7gY1J8PZu716kzWAMmTZWLUleZmz3MEeGsr2wpI_O0gJuLIZ0b_2ysWypfAS12pjwRLAruXbMnsP9YgdJKnCXQZSfalynUgp0Ybwj9I5gHaVNAkMyN3UL02P73l6_ZQkm1gEyiPSb_49KMzmr6LaLFaNzUedLR8KTJM_CijTLfqWfEodA1-ULe2Vo-8CMq7mZfC_su1Y1uhqhg7Y_u1CTTBS8qK49FqU3A8x34pxgjSnAjYDfoY0",
        badges: [],
        tags: ["vegetarian"],
        available: true,
      },
      {
        id: "qalb-ellouz",
        name: "Qalb Ellouz",
        nameAr: "قلب اللوز",
        nameEn: "Almond Heart",
        price: 200,
        priceLabel: "200 DZD",
        description: "Semolina cake soaked in orange blossom syrup, topped with almonds.",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuAQP_o2YzVStLxQjTZr4_RHGD5tmM2mt6xsGMqh2vXI3SHbvbBLtdQRWEQoxQtP71Idb-tNbutDod6g3rpyBXHVPzrPBiclrhHX6vnLkkj-pGiiE9_alI76eowzZfPORZsOYdAA2hzqC8MXfEsP7GYQbE8BtogYK_7MihooiTjo5aUcFcvieXFUpD1PkvSgg4bjvSexzgkBwlc2KCH5Y7Ng8paUEPYOyTTpaD87oBAR7jYm1J-mR0qXajw4zRXCzrwo8aL8wNeCrE3r",
        badges: [],
        tags: ["vegetarian"],
        available: true,
      },
    ] as MenuItem[],
  },
  {
    id: "drinks",
    title: { FR: "Boissons", AR: "مشروبات", EN: "Drinks" },
    items: [
      {
        id: "coca-cola",
        name: "Coca Cola",
        nameAr: "كوكا كولا",
        nameEn: "Coca Cola",
        price: 150,
        priceLabel: "150 DZD",
        icon: "local_cafe",
        badges: [],
        available: true,
      },
      {
        id: "jus-orange",
        name: "Jus d'Orange",
        nameAr: "عصير برتقال",
        nameEn: "Orange Juice",
        price: 200,
        priceLabel: "200 DZD",
        icon: "local_bar",
        badges: [],
        available: true,
      },
      {
        id: "mint-tea",
        name: "Thé à la Menthe",
        nameAr: "شاي بالنعناع",
        nameEn: "Mint Tea",
        price: 100,
        priceLabel: "100 DZD",
        icon: "emoji_food_beverage",
        badges: [],
        tags: ["vegan"],
        available: true,
      },
      {
        id: "eau",
        name: "Eau Minérale",
        nameAr: "ماء معدني",
        nameEn: "Mineral Water",
        price: 80,
        priceLabel: "80 DZD",
        icon: "water_drop",
        badges: [],
        available: true,
      },
    ] as MenuItem[],
  },
];

const categoryIds = menuSections.map((s) => s.id);

/* ─── Component ──────────────────────────────────────────── */
export default function MenuPage() {
  const [lang, setLang] = useState<Lang>("FR");
  const [activeSection, setActiveSection] = useState(categoryIds[0]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const navRef = useRef<HTMLDivElement>(null);

  const [tableId, setTableId] = useState<string | null>(null);
  const [isWaiterModalOpen, setIsWaiterModalOpen] = useState(false);
  const [waiterRequestSent, setWaiterRequestSent] = useState(false);

  // Pro Features State
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [upsellItem, setUpsellItem] = useState<MenuItem | null>(null);

  /* -- Check cookie on mount -- */
  useEffect(() => {
    // Read cookie directly using document.cookie
    const match = document.cookie.match(/(^| )naklo_table_id=([^;]+)/);
    if (match) {
      setTableId(match[2]);
    }
  }, []);

  /* ── Cart helpers ── */
  const cartTotal = cart.reduce((s, c) => s + c.item.price * c.qty, 0);
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const getQty = (id: string) => cart.find((c) => c.item.id === id)?.qty ?? 0;

  const addToCart = useCallback((item: MenuItem) => {
    setCart((prev) => {
      const exists = prev.find((c) => c.item.id === item.id);
      if (exists) return prev.map((c) => c.item.id === item.id ? { ...c, qty: c.qty + 1 } : c);
      return [...prev, { item, qty: 1 }];
    });
  }, []);

  const handleItemAddClick = (item: MenuItem) => {
    if (item.upsellItems && item.upsellItems.length > 0 && getQty(item.id) === 0) {
      setUpsellItem(item);
    } else {
      addToCart(item);
    }
  };

  const toggleTag = (tag: string) => {
    setActiveTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => {
      const exists = prev.find((c) => c.item.id === id);
      if (!exists) return prev;
      if (exists.qty === 1) return prev.filter((c) => c.item.id !== id);
      return prev.map((c) => c.item.id === id ? { ...c, qty: c.qty - 1 } : c);
    });
  }, []);

  /* ── Scroll spy ── */
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    categoryIds.forEach((id) => {
      const el = sectionRefs.current[id];
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActiveSection(id);
        },
        { rootMargin: "-50% 0px -40% 0px", threshold: 0 }
      );
      obs.observe(el);
      observers.push(obs);
    });
    return () => observers.forEach((o) => o.disconnect());
  }, []);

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

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen"
      style={{ userSelect: "none" }}>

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
            style={{
              backgroundImage: "url('https://lh3.googleusercontent.com/aida-public/AB6AXuAAkGfxP2f2ygBcscBBkFx6HpN4HPPxlyV_QacaUAhf2v81AFbCtLdapsGccctKWUqELPpyWNRZfxEzXGEdJnfh-Flr_bTPVKQODU4uCc9rklkWVdWq9HiPCx45Wr7SqckyGivhZFiBR_7I6e-YtdcWADc1dvyaj16UNMji9ZLVnSOHyrKc74bdTurfQpZezkXyvunQm-SXpPaKw7Y_j2ltZlsbXXIZFP1Duo9X3NPyT5N4nctoxNsTPLV12ienTY4n-PPrG6jJdDav')",
            }}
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
              Dar Zitoun
            </h1>
            <p className="text-white font-body-md max-w-md" style={{ opacity: 0.8 }}>
              Authentic Algerian flavors passed down through generations.
            </p>
            {/* Rating pill */}
            <div className="flex items-center gap-md mt-sm">
              <div className="flex items-center gap-xs px-sm py-xs rounded-full"
                style={{ backgroundColor: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)" }}>
                <span className="material-symbols-outlined text-yellow-400" style={{ fontSize: "14px", fontVariationSettings: "'FILL' 1" }}>star</span>
                <span className="text-white font-bold" style={{ fontSize: "13px" }}>4.3</span>
                <span className="text-white" style={{ fontSize: "11px", opacity: 0.7 }}>(248)</span>
              </div>
              <div className="flex items-center gap-xs px-sm py-xs rounded-full"
                style={{ backgroundColor: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)" }}>
                <span className="material-symbols-outlined text-green-400" style={{ fontSize: "14px", fontVariationSettings: "'FILL' 1" }}>schedule</span>
                <span className="text-white" style={{ fontSize: "12px", fontWeight: 600 }}>15–25 min</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Sticky Category Nav ── */}
        <nav className="sticky z-40 flex flex-col" style={{ top: "64px", backgroundColor: "rgba(247,249,255,0.96)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", borderBottom: "1px solid var(--color-outline-variant)" }}>
          <div ref={navRef} className="flex overflow-x-auto hide-scrollbar px-lg pt-sm gap-sm items-center">
            {menuSections.map((sec) => {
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
                  {sec.title[lang]}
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
          {menuSections.map((section) => {
            const filteredItems = section.items.filter(item => {
              if (activeTags.length === 0) return true;
              return activeTags.every(tag => item.tags?.includes(tag));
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
                    {section.title[lang]}
                  </h2>
                  <span className="text-label-md px-sm py-xs rounded-full"
                    style={{ backgroundColor: "var(--color-surface-container)", color: "var(--color-on-surface-variant)", fontSize: "11px" }}>
                    {filteredItems.length} items
                  </span>
                </div>

                {/* Grid */}
                <div className={`grid gap-md ${
                  section.id === "drinks"
                    ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                    : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                }`}>
                  {filteredItems.map((item) => {
                    const qty = getQty(item.id);
                    const isLowStock = item.stock !== undefined && item.stock <= 3 && item.stock > 0;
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
                      {item.img && (
                        <div className="overflow-hidden" style={{ aspectRatio: "4/3" }}>
                          <img
                            src={item.img}
                            alt={getItemName(item)}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                      )}

                      {/* Icon-only card (drinks) */}
                      {!item.img && item.icon && (
                        <div className="flex items-center justify-center"
                          style={{
                            height: "100px",
                            background: "linear-gradient(135deg, rgba(158,61,0,0.06), rgba(254,165,32,0.08))",
                          }}>
                          <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
                            style={{ backgroundColor: "rgba(158,61,0,0.1)" }}>
                            <span className="material-symbols-outlined"
                              style={{ fontSize: "32px", color: "var(--color-primary)", fontVariationSettings: "'FILL' 1" }}>
                              {item.icon}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Card body */}
                      <div className="p-md">
                        <div className="flex justify-between items-start gap-sm mb-xs">
                          <div className="flex-1 min-w-0">
                            <h3 className="font-headline-md leading-tight truncate" style={{ fontSize: "16px" }}>
                              {getItemName(item)}
                            </h3>
                            <p className="italic mt-[2px]" style={{ fontSize: "12px", color: "var(--color-on-surface-variant)" }}>
                              {lang === "FR" ? item.nameAr : lang === "EN" ? item.nameAr : item.name}
                            </p>
                          </div>
                          <span className="font-bold flex-shrink-0"
                            style={{ fontFamily: "var(--font-geist), monospace", fontSize: "15px", color: "var(--color-primary)" }}>
                            {item.priceLabel}
                          </span>
                        </div>

                        {/* Badges */}
                        {item.badges && item.badges.length > 0 && (
                          <div className="flex flex-wrap gap-xs mb-sm">
                            {item.badges.map((badge) => (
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
          <div className="max-w-[1280px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-lg pb-lg mb-lg"
            style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
            <div>
              <h4 className="font-headline-md mb-sm" style={{ color: "var(--color-primary)" }}>Dar Zitoun</h4>
              <p style={{ color: "var(--color-on-surface-variant)", fontSize: "14px", maxWidth: "320px" }}>
                Bringing the art of Algerian hospitality to your table.
              </p>
            </div>
            <div className="flex gap-xl md:justify-end">
              <div>
                <h5 className="font-bold mb-xs" style={{ fontSize: "13px" }}>Location</h5>
                <p style={{ color: "var(--color-on-surface-variant)", fontSize: "12px" }}>
                  12 Rue Didouche Mourad<br />Algiers, Algeria
                </p>
              </div>
              <div>
                <h5 className="font-bold mb-xs" style={{ fontSize: "13px" }}>Contact</h5>
                <p style={{ color: "var(--color-on-surface-variant)", fontSize: "12px" }}>
                  +213 (0) 21 00 00 00<br />contact@darzitoun.dz
                </p>
              </div>
            </div>
          </div>
          <div className="max-w-[1280px] mx-auto flex justify-between items-center"
            style={{ opacity: 0.5, fontSize: "11px" }}>
            <p>© 2025 Dar Zitoun. Powered by Naklo Food Tech.</p>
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
            className="fixed left-0 right-0 z-50 rounded-t-3xl animate-drawer-up overflow-hidden"
            style={{
              bottom: 0,
              maxHeight: "80vh",
              backgroundColor: "var(--color-surface-container-lowest)",
              boxShadow: "0 -8px 32px rgba(0,0,0,0.15)",
            }}
          >
            {/* Handle */}
            <div className="flex justify-center pt-md pb-sm">
              <div className="w-10 h-1 rounded-full" style={{ backgroundColor: "var(--color-outline-variant)" }} />
            </div>

            {/* Header */}
            <div className="flex justify-between items-center px-lg pb-md" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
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
            <div className="overflow-y-auto custom-scrollbar px-lg" style={{ maxHeight: "45vh" }}>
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
                      {item.img ? (
                        <img src={item.img} alt={getItemName(item)} className="rounded-xl object-cover flex-shrink-0"
                          style={{ width: "52px", height: "52px" }} />
                      ) : (
                        <div className="flex-shrink-0 w-[52px] h-[52px] rounded-xl flex items-center justify-center"
                          style={{ backgroundColor: "var(--color-surface-container)" }}>
                          <span className="material-symbols-outlined" style={{ color: "var(--color-primary)", fontVariationSettings: "'FILL' 1" }}>
                            {item.icon}
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate" style={{ fontSize: "14px" }}>{getItemName(item)}</p>
                        <p style={{ fontSize: "13px", color: "var(--color-primary)", fontFamily: "var(--font-geist), monospace", fontWeight: 700 }}>
                          {item.priceLabel}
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
              <div className="px-lg py-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                <div className="flex justify-between items-center mb-md">
                  <span className="font-label-md" style={{ color: "var(--color-on-surface-variant)" }}>Total</span>
                  <span className="font-bold" style={{ fontFamily: "var(--font-geist), monospace", fontSize: "20px", color: "var(--color-on-surface-variant)" }}>
                    {cartTotal.toLocaleString()} <span style={{ fontSize: "13px", fontWeight: 400, color: "var(--color-on-surface-variant)" }}>DZD</span>
                  </span>
                </div>
                {/* Floating Actions */}
                <div className="absolute right-0 bottom-full mb-md flex flex-col gap-sm">
                  <button 
                    onClick={() => { setIsWaiterModalOpen(true); setWaiterRequestSent(false); }}
                    className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-[0_8px_30px_rgba(0,0,0,0.12)] transition-transform hover:scale-105 active:scale-95"
                    style={{ color: "var(--color-primary)" }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>notifications_active</span>
                  </button>
                  <button className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-[0_8px_30px_rgba(0,0,0,0.12)] transition-transform hover:scale-105 active:scale-95"
                    style={{ color: "var(--color-primary)" }}>
                    <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>receipt_long</span>
                  </button>
                </div>
                <button className="w-full py-md rounded-2xl font-bold text-white transition-all hover:opacity-90 active:scale-95 flex items-center justify-center gap-sm"
                  style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))", fontSize: "16px" }}>
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>send</span>
                  Place Order — {cartTotal.toLocaleString()} DZD
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Smart Upsell Modal ── */}
      {upsellItem && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 backdrop-blur-sm animate-fade-up" style={{ animationDuration: "200ms" }}>
          <div className="bg-background w-full max-w-[600px] rounded-t-3xl p-xl shadow-2xl relative animate-slide-in-up">
            <button 
              onClick={() => {
                addToCart(upsellItem);
                setUpsellItem(null);
              }}
              className="absolute top-md right-md w-10 h-10 rounded-full flex items-center justify-center bg-surface-container-low text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="material-symbols-outlined">close</span>
            </button>

            <h2 className="font-display-md text-2xl font-bold mb-xs">{upsellItem.upsellText || "Wait, complete your order!"}</h2>
            <p className="text-on-surface-variant mb-xl">Add these perfect pairings for the ultimate experience.</p>

            <div className="flex flex-col gap-sm mb-xl">
              {upsellItem.upsellItems?.map(upsellId => {
                // Find item in menu
                let uItem: MenuItem | undefined;
                for (const sec of menuSections) {
                  const found = sec.items.find(i => i.id === upsellId);
                  if (found) { uItem = found; break; }
                }
                
                if (!uItem) return null;

                return (
                  <div key={uItem.id} className="flex items-center gap-md p-md rounded-2xl border border-outline-variant bg-surface-container-lowest">
                    {uItem.img ? (
                      <img src={uItem.img} alt={uItem.name} className="w-16 h-16 rounded-xl object-cover" />
                    ) : (
                      <div className="w-16 h-16 rounded-xl flex items-center justify-center bg-surface-container">
                        <span className="material-symbols-outlined text-primary">{uItem.icon}</span>
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="font-bold text-sm">{uItem.name}</p>
                      <p className="text-xs text-primary font-bold mt-1 font-price-display">+{uItem.priceLabel}</p>
                    </div>
                    <button 
                      onClick={() => {
                        addToCart(uItem);
                        // Optional UX choice: keep modal open to add more, or close it. We'll let them add more.
                      }}
                      className="w-10 h-10 rounded-full flex items-center justify-center bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                    >
                      <span className="material-symbols-outlined">add</span>
                    </button>
                  </div>
                )
              })}
            </div>

            <button 
              onClick={() => {
                addToCart(upsellItem);
                setUpsellItem(null);
              }}
              className="w-full py-md rounded-2xl font-bold text-white shadow-md transition-all active:scale-95"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
            >
              Continue to Cart
            </button>
            <button 
              onClick={() => {
                addToCart(upsellItem);
                setUpsellItem(null);
              }}
              className="w-full py-sm mt-sm rounded-2xl font-bold text-on-surface-variant transition-colors hover:bg-surface-container-lowest"
            >
              No thanks, just the {upsellItem.name}
            </button>
          </div>
        </div>
      )}

      {/* ── Bottom Nav ── */}
      <BottomNav cartCount={cartCount} />
    </div>
  );
}
