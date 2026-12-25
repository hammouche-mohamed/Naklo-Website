"use client";

import { parseIngredients } from "@/lib/ingredients";
import { discounted } from "@/lib/guest/promo";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Link from "next/link";
import MenuItemCard from "@/components/guest/MenuItemCard";
import ItemSheet from "@/components/guest/ItemSheet";
import { Icon, Sheet, useToast, PrimaryButton, GhostButton, SectionTitle } from "@/components/guest/ui";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { NAKLO } from "@/lib/brand";
import type { GuestCategory, GuestFilter, GuestMenuItem } from "@/components/guest/types";
import { useGuestLang, formatPrice, localName, GUEST_LANGS, type GuestLang } from "@/lib/guest/i18n";
import { cart, useCart, cartCount, cartTotal, readCookie, parseJsonArray, myOrders } from "@/lib/guest/cart";
import { reorder, savedOrder, toggleFavorite, useFavorites } from "@/lib/guest/reorder";
import { parseOpeningHours, isOpenNow, getTodayDayName, type OpeningHours } from "@/lib/openingHours";

interface Restaurant {
  id: string;
  name: string;
  logo?: string | null;
  coverPhoto?: string | null;
  cuisine?: string | null;
  address?: string | null;
  phone?: string | null;
}

const LANG_NAME: Record<GuestLang, string> = { fr: "Français", en: "English", ar: "العربية" };
const FEATURED_BADGE = /chef|popular|populaire|signature|best|star|incontournable|special/i;
const two = (n: number) => String(n).padStart(2, "0");

export default function MenuPage() {
  const { lang, setLang, t, dir } = useGuestLang();
  const toast = useToast();
  const lines = useCart();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [categories, setCategories] = useState<GuestCategory[]>([]);
  const [filters, setFilters] = useState<GuestFilter[]>([]);
  const [hours, setHours] = useState<OpeningHours>({} as OpeningHours);
  const [tableId, setTableId] = useState<string | null>(null);
  const [tableNumber, setTableNumber] = useState<string | null>(null);
  const [tableReserved, setTableReserved] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "unavailable">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [hasOrders, setHasOrders] = useState(false);
  const [liveOrderId, setLiveOrderId] = useState<string | null>(null);
  const favIds = useFavorites();
  const [lastOrder, setLastOrder] = useState<{ id: string; label: string } | null>(null);
  const [reordering, setReordering] = useState(false);
  const [brand, setBrand] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeCat, setActiveCat] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [openItem, setOpenItem] = useState<GuestMenuItem | null>(null);
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [waiterSending, setWaiterSending] = useState(false);
  const [waiterReason, setWaiterReason] = useState<"help" | "bill" | "water">("help");
  const [overHero, setOverHero] = useState(true);

  const heroRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const scrollLock = useRef(false);

  /* ── Load menu ─────────────────────────────────────────── */
  useEffect(() => {
    const tId = readCookie("naklo_table_id");
    setTableId(tId);
    const localOrders = myOrders();
    setHasOrders(localOrders.length > 0);
    // Check if the newest order is still active (new/preparing/ready) so "Track your order" only shows for live orders
    if (localOrders[0]?.id) {
      fetch(`/api/orders/${encodeURIComponent(localOrders[0].id)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const st = d?.order?.status;
          if (st === "new" || st === "preparing" || st === "ready") setLiveOrderId(d.order.id);
          else setLiveOrderId(null);
        })
        .catch(() => {});
    }
    let slug = readCookie("naklo_restaurant_slug");
    try {
      slug = slug || localStorage.getItem("naklo_restaurant_slug");
    } catch {}
    slug = slug || "dar-zitoun";

    setStatus("loading");
    const q = tId ? `?tableId=${encodeURIComponent(tId)}` : "";
    fetch(`/api/restaurants/${encodeURIComponent(slug)}/menu${q}`)
      .then((r) => {
        if (r.status === 403) throw new Error("unavailable");
        return r.ok ? r.json() : Promise.reject();
      })
      .then((data) => {
        setRestaurant(data.restaurant);
        setCategories((data.categories ?? []).filter((c: GuestCategory) => c.items.length > 0));
        setActiveCat(data.categories?.[0]?.id ?? "");
        setHours(parseOpeningHours(data.settings?.openingHours));
        setFilters(parseJsonArray<GuestFilter>(data.settings?.customFilters));
        setBrand(/^#[0-9a-f]{6}$/i.test(data.settings?.brandColor ?? "") ? data.settings.brandColor : null);
        if (data.table?.number) setTableNumber(String(data.table.number));
        setTableReserved(data.table?.status === "reserved");
        try {
          localStorage.setItem("naklo_restaurant_id", data.restaurant.id);
          localStorage.setItem("naklo_restaurant_slug", slug!);
          // A cart belongs to one table: switching tables starts fresh
          const prevTable = localStorage.getItem("naklo_cart_table_id");
          if (tId && prevTable && prevTable !== tId) cart.clear();
          if (tId) localStorage.setItem("naklo_cart_table_id", tId);
          if (data.table?.number) localStorage.setItem("naklo_table_number", String(data.table.number));
        } catch {}
        // when a table is available/cleaning (reset for next guests), hide past client's "Order again"
        const tableReset = !!data.table && (data.table.status === "available" || data.table.status === "cleaning");
        try {
          if (tableReset) {
            setLastOrder(null);
            // If this browser still had past orders recorded for this restaurant and the table is now freed/cleaned, clear them so the next guest starts fresh
            if (myOrders().length > 0 && localStorage.getItem("naklo_table_was_occupied") === "1") {
              localStorage.removeItem("naklo_my_orders");
              localStorage.removeItem("naklo_table_was_occupied");
              cart.clear();
              setHasOrders(false);
              setLiveOrderId(null);
            }
          } else if (data.table && data.table.status === "occupied") {
            localStorage.setItem("naklo_table_was_occupied", "1");
          }
          if (!tableReset) {
            const ref = myOrders().find((o) => savedOrder(o.id)?.slug === slug);
            const saved = ref && savedOrder(ref.id);
            if (ref && saved) {
              const names = new Map<string, string>();
              for (const c of data.categories ?? []) for (const i of c.items ?? []) names.set(i.id, i.name);
              const label = saved.lines.filter((l) => names.has(l.menuItemId)).slice(0, 3).map((l) => `${l.qty}× ${names.get(l.menuItemId)}`).join(", ");
              setLastOrder(label ? { id: ref.id, label } : null);
            }
          }
        } catch {}
        setStatus("ready");
      })
      .catch((e) => setStatus(e instanceof Error && e.message === "unavailable" ? "unavailable" : "error"));
  }, [reloadKey]);

  const isOpen = useMemo(() => isOpenNow(hours), [hours]);
  const todayHours = hours?.[getTodayDayName()];
  const canOrder = isOpen;

  /* ── Search ────────────────────────────────────────────── */
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories
      .map((c) => ({
        ...c,
        items: c.items.filter((it) =>
          [it.name, it.nameAr, it.nameEn, it.description].filter(Boolean).join(" ").toLowerCase().includes(q)
        ),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, query]);

  const featured = useMemo(
    () =>
      categories
        .flatMap((c) => c.items)
        .filter((i) => i.available && i.image && parseJsonArray<string>(i.badges).some((b) => FEATURED_BADGE.test(b)))
        .slice(0, 6),
    [categories]
  );

  /* ── Scroll tracking ───────────────────────────────────── */
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setOverHero(e.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, [status]);

  // Phone back button closes open sheets (dish / call waiter / language) instead of exiting the app
  const anySheetOpen = !!openItem || waiterOpen || langOpen;
  useEffect(() => {
    if (!anySheetOpen) return;
    window.history.pushState({ nakloSheet: true }, "");
    const onPop = () => {
      setOpenItem(null);
      setWaiterOpen(false);
      setLangOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [anySheetOpen]);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        if (scrollLock.current) return;
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActiveCat(hit.target.id.replace("cat-", ""));
      },
      { rootMargin: "-130px 0px -60% 0px" }
    );
    visible.forEach((c) => {
      const el = sectionRefs.current[c.id];
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [visible]);

  useEffect(() => {
    // Scroll only the tab strip horizontally  -  never the page
    const strip = tabsRef.current;
    const tab = strip?.querySelector<HTMLElement>(`[data-cat="${activeCat}"]`);
    if (!strip || !tab) return;
    const s = strip.getBoundingClientRect();
    const r = tab.getBoundingClientRect();
    strip.scrollBy({ left: r.left + r.width / 2 - (s.left + s.width / 2), behavior: "smooth" });
  }, [activeCat]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus({ preventScroll: true });
  }, [searchOpen]);

  const jumpTo = (id: string) => {
    setActiveCat(id);
    scrollLock.current = true;
    sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => (scrollLock.current = false), 800);
  };

  /* ── Actions ───────────────────────────────────────────── */
  const qtyOf = useCallback((id: string) => lines.filter((l) => l.menuItemId === id).reduce((s, l) => s + l.qty, 0), [lines]);

  const favItems = useMemo(() => {
    const byId = new Map(categories.flatMap((c) => c.items).map((i) => [i.id, i]));
    return favIds.map((id) => byId.get(id)).filter((i): i is GuestMenuItem => !!i);
  }, [categories, favIds]);

  const doReorder = async () => {
    if (!lastOrder || reordering) return;
    setReordering(true);
    const r = await reorder(lastOrder.id).catch(() => null);
    setReordering(false);
    if (!r || r.added === 0) return toast.show(t("reorderNone"), "error");
    toast.show(r.skipped ? `${t("reorderAdded", { n: r.added })} · ${t("reorderSkipped", { n: r.skipped })}` : t("reorderAdded", { n: r.added }));
  };

  const quickAdd = (item: GuestMenuItem) => {
    const hasOptions =
      parseJsonArray(item.sizes).length > 0 || parseIngredients(item.ingredients).length > 0;
    if (hasOptions) return setOpenItem(item);
    cart.add({
      menuItemId: item.id,
      name: item.name,
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      image: item.image,
      unitPrice: discounted(item.price, item.promo),
      size: null,
      extras: [],
      without: [],
    });
  };

  const callWaiter = async () => {
    if (!tableId || !restaurant) {
      toast.show(t("waiterNeedsTable"), "error");
      return setWaiterOpen(false);
    }
    setWaiterSending(true);
    try {
      const res = await fetch("/api/kitchen/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "waiter", restaurantId: restaurant.id, tableNumber: tableId, reason: waiterReason }),
      });
      if (!res.ok) throw new Error();
      toast.show(t("waiterCalled"));
    } catch {
      toast.show(t("orderFailed"), "error");
    } finally {
      setWaiterSending(false);
      setWaiterOpen(false);
    }
  };

  const count = cartCount(lines);
  const total = cartTotal(lines);

  /* ── States ────────────────────────────────────────────── */
  if (status === "loading") return <MenuSkeleton dir={dir} />;

  if (status === "unavailable") {
    return (
      <div dir={dir} className="guest grid place-items-center px-8 text-center">
        <p className="font-dish max-w-[18ch] text-[32px] leading-tight">{t("menuUnavailable")}</p>
      </div>
    );
  }

  if (status === "error" || !restaurant) {
    return (
      <div dir={dir} className="guest grid place-items-center px-8 text-center">
        <div className="max-w-[20rem]">
          <p className="font-dish text-[30px] leading-tight">{t("menuError")}</p>
          <PrimaryButton onClick={() => setReloadKey((k) => k + 1)} className="mx-auto mt-8 w-full">
            {t("retry")}
          </PrimaryButton>
        </div>
      </div>
    );
  }

  if (tableReserved) {
    const reservedCopy =
      lang === "ar"
        ? {
            kicker: tableNumber ? `الطاولة ${tableNumber}` : "طاولة محجوزة",
            title: "هذه الطاولة محجوزة",
            body: "يرجى التوجه إلى الاستقبال أو استدعاء النادل إذا كان لديكم حجز أو كنتم بحاجة إلى مساعدة.",
            call: "استدعاء النادل",
            refresh: "تحديث",
          }
        : lang === "en"
          ? {
              kicker: tableNumber ? `Table ${tableNumber}` : "Reserved table",
              title: "This table is reserved",
              body: "Please check with the staff or call a waiter if this table is reserved for you or if you need help.",
              call: "Call waiter",
              refresh: "Refresh",
            }
          : {
              kicker: tableNumber ? `Table ${tableNumber}` : "Table réservée",
              title: "Cette table est réservée",
              body: "Veuillez vous adresser à l’équipe ou appeler un serveur si cette table est réservée à votre nom ou si vous avez besoin d’aide.",
              call: "Appeler le serveur",
              refresh: "Actualiser",
            };

    return (
      <div
        dir={dir}
        className="guest grid min-h-dvh place-items-center px-5 py-10"
        style={brand ? ({ "--color-g-brand": brand, "--color-g-brand-press": `color-mix(in oklab, ${brand}, black 15%)` } as React.CSSProperties) : undefined}
      >
        <main className="g-section-rise w-full max-w-[26rem] rounded-[24px] border border-g-line bg-g-surface p-7 text-center shadow-g-float sm:p-9">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full bg-g-brand-soft text-g-brand">
            <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="3" />
              <path d="M16 2v4M8 2v4M3 10h18" />
              <path d="M12 14v3l2 1" />
            </svg>
          </div>

          {restaurant.logo && (
            <img
              src={restaurant.logo}
              alt=""
              width={48}
              height={48}
              className="mx-auto mb-3 h-12 w-12 rounded-full border border-g-line object-cover"
            />
          )}
          <p translate="no" className="font-dish text-[22px] text-g-ink-2">
            {restaurant.name}
          </p>

          <p className="g-label mt-5 inline-flex items-center rounded-full bg-g-brand-soft px-3.5 py-1.5 text-g-brand">
            {reservedCopy.kicker}
          </p>
          <h1 className="font-dish mt-3 text-[34px] leading-[1.1] text-balance text-g-ink sm:text-[38px]">
            {reservedCopy.title}
          </h1>
          <p className="mx-auto mt-3 max-w-[30ch] text-[14.5px] font-light leading-relaxed text-g-ink-2">
            {reservedCopy.body}
          </p>

          <div className="mt-7 flex flex-col gap-2.5">
            <PrimaryButton onClick={() => setWaiterOpen(true)} className="g-pill-press w-full">
              {reservedCopy.call}
            </PrimaryButton>
            <GhostButton onClick={() => setReloadKey((k) => k + 1)} className="g-pill-press w-full">
              {reservedCopy.refresh}
            </GhostButton>
          </div>

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-g-line pt-5">
            <button
              type="button"
              onClick={() => setLangOpen(true)}
              className="g-pill-press inline-flex h-9 items-center gap-1.5 rounded-full border border-g-line px-3.5 text-[12.5px] font-medium text-g-ink-2 hover:text-g-ink"
            >
              <Icon name="translate" size={16} />
              <span>{LANG_NAME[lang]}</span>
            </button>
            <ThemeToggle
              labels={{ toLight: t("lightMode"), toDark: t("darkMode") }}
              className="grid h-9 w-9 place-items-center rounded-full border border-g-line text-g-ink-2 hover:text-g-ink"
            />
          </div>
        </main>

        <Sheet open={waiterOpen} onClose={() => !waiterSending && setWaiterOpen(false)} label={t("callWaiter")}>
          <div className="px-6 pb-2 pt-7">
            <h2 className="font-dish text-[30px] leading-tight">{t("callWaiter")}</h2>
            {tableNumber && (
              <p className="mt-1 text-[14px] font-light text-g-ink-2">
                {t("table")} <span className="tabular text-g-ink">{tableNumber}</span>
              </p>
            )}
          </div>
          <div className="pb-safe grid grid-cols-2 gap-3 px-6 py-5">
            <GhostButton onClick={() => setWaiterOpen(false)} disabled={waiterSending}>
              {t("back")}
            </GhostButton>
            <PrimaryButton onClick={callWaiter} disabled={waiterSending}>
              {waiterSending ? t("placing") : reservedCopy.call}
            </PrimaryButton>
          </div>
        </Sheet>

        <Sheet open={langOpen} onClose={() => setLangOpen(false)} label={t("language")}>
          <div className="pb-safe px-6 py-7">
            <h2 className="font-dish text-[28px]">{t("language")}</h2>
            <div className="mt-4 divide-y divide-g-line border-y border-g-line">
              {GUEST_LANGS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => {
                    setLang(l);
                    setLangOpen(false);
                  }}
                  className="flex min-h-13 w-full items-center justify-between text-start"
                >
                  <span className="font-dish text-[21px]">{LANG_NAME[l]}</span>
                  {lang === l && <Icon name="check" size={20} className="text-g-brand" />}
                </button>
              ))}
            </div>
          </div>
        </Sheet>

        {toast.node}
      </div>
    );
  }

  const headerIcon = `grid h-10 w-10 place-items-center rounded-full transition-colors ${
    overHero ? "text-white hover:bg-white/15" : "text-g-ink hover:bg-g-sunken"
  }`;
  const showSections = visible.length > 0;
  const hoursText = todayHours?.open && todayHours.from && todayHours.to ? `${todayHours.from}–${todayHours.to}` : null;

  return (
    <div
      dir={dir}
      className="guest pb-[calc(7rem+env(safe-area-inset-bottom))]"
      // Restaurant accent colour (set in admin settings) replaces the Naklo bronze
      style={brand ? ({ "--color-g-brand": brand, "--color-g-brand-press": `color-mix(in oklab, ${brand}, black 15%)` } as React.CSSProperties) : undefined}
    >
      <div className="relative min-h-dvh">
      {/* ── Header: transparent over the cover, ivory once scrolled ── */}
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,color] duration-300 ${
          overHero ? "bg-transparent" : "bg-g-bg/95 shadow-[0_1px_0_var(--color-g-line)] backdrop-blur-xl"
        }`}
      >
        <div className="flex h-16 items-center gap-1 px-3 sm:px-6 lg:px-12">
          <p
            translate="no"
            aria-hidden={overHero}
            className={`font-dish min-w-0 flex-1 truncate text-start text-[22px] transition-opacity duration-300 ${
              overHero ? "opacity-0" : "opacity-100"
            }`}
          >
            {restaurant.name}
          </p>
        </div>
      </header>

      {/* ── Cover ── */}
      <div ref={heroRef} className="relative h-[34svh] min-h-[220px] max-h-[300px] sm:h-[46svh] sm:min-h-[320px] sm:max-h-[460px] a-drift overflow-hidden bg-[radial-gradient(120%_90%_at_50%_0%,#d4580a_0%,#7a2e06_42%,#1a110b_100%)]">
        {restaurant.coverPhoto && (
          <img
            src={restaurant.coverPhoto}
            alt=""
            width={1200}
            height={800}
            fetchPriority="high"
            onError={(e) => { e.currentTarget.style.display = "none"; }}
            className="a-kenburns absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-[linear-gradient(180deg,rgb(12_10_8/0.55)_0%,rgb(12_10_8/0.1)_28%,rgb(12_10_8/0.25)_60%,rgb(12_10_8/0.85)_100%)]"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 px-5 pb-6 text-center text-white sm:px-6 sm:pb-10">
          <p style={{ "--i": 1 } as React.CSSProperties} className="a-rise g-label text-white/80">
            {tableId ? (
              <>
                {t("table")}{" "}
                <span className="tabular">{tableNumber && /^\d+$/.test(tableNumber) ? two(Number(tableNumber)) : tableNumber ?? " - "}</span> ·{" "}
                {t("dineIn")}
              </>
            ) : (
              t("takeaway")
            )}
          </p>
          <h1 translate="no" style={{ "--i": 2 } as React.CSSProperties} className="a-rise font-dish mx-auto mt-2 max-w-[14ch] text-[38px] leading-[0.95] text-balance sm:mt-3 sm:text-[64px]">
            {restaurant.name}
          </h1>
          {restaurant.cuisine && <p style={{ "--i": 3 } as React.CSSProperties} className="a-rise font-dish mt-1.5 text-[16px] italic text-white/85 sm:mt-3 sm:text-[19px]">{restaurant.cuisine}</p>}
          <p style={{ "--i": 4 } as React.CSSProperties} className="a-rise mt-3 flex items-center justify-center gap-2 text-[12px] tracking-[0.04em] text-white/85 sm:mt-5 sm:text-[13px]">
            <span className={`h-1.5 w-1.5 rounded-full ${isOpen ? "bg-[#9fd4a8]" : "bg-[#f0a48f]"}`} aria-hidden="true" />
            {isOpen ? t("openNow") : t("closedNow")}
            {hoursText && (
              <>
                <span aria-hidden="true">·</span>
                <bdi dir="ltr" className="tabular">{hoursText}</bdi>
              </>
            )}
          </p>
        </div>
      </div>

      <main>
        {/* ── Compact controls bar under the cover: Search (expandable) + Language + Theme ── */}
        <div style={{ "--i": 1 } as React.CSSProperties} className="g-section-rise px-5 pt-4 sm:px-8 lg:px-14">
          <div className="flex items-center gap-2 border-b border-g-line/70 pb-3">
            {searchOpen ? (
              <label className="g-fade-in flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-g-line bg-g-surface px-3.5 focus-within:border-g-ink">
                <Icon name="search" size={18} className="shrink-0 text-g-ink-3" />
                <span className="sr-only">{t("searchPlaceholder")}</span>
                <input
                  ref={searchRef}
                  type="search"
                  name="q"
                  autoComplete="off"
                  enterKeyHint="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  className="h-full w-full min-w-0 bg-transparent text-[15px] text-g-ink placeholder:text-g-ink-3 focus:outline-none focus-visible:!outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setQuery("");
                  }}
                  aria-label={t("close")}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-g-ink-3 hover:bg-g-sunken hover:text-g-ink"
                >
                  <Icon name="close" size={16} />
                </button>
              </label>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label={t("searchPlaceholder")}
                aria-expanded={false}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-g-line bg-g-surface text-g-ink transition-colors hover:bg-g-sunken"
              >
                <Icon name="search" size={20} />
              </button>
            )}

            <div className="ms-auto flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setLangOpen(true)}
                aria-label={t("language")}
                title={t("language")}
                className="grid h-10 w-10 place-items-center rounded-full border border-g-line bg-g-surface text-g-ink transition-colors hover:bg-g-sunken"
              >
                <Icon name="translate" size={19} />
              </button>
              <ThemeToggle
                labels={{ toLight: t("lightMode"), toDark: t("darkMode") }}
                className="grid h-10 w-10 place-items-center rounded-full border border-g-line bg-g-surface text-g-ink transition-colors hover:bg-g-sunken"
              />
            </div>
          </div>

          {/* ── Aligned quick actions underneath: Call waiter + Cart (equal width), then Track order + Past orders ── */}
          <div style={{ "--i": 2 } as React.CSSProperties} className="g-section-rise mt-3 flex flex-col gap-2">
            <div className={`grid gap-2 ${tableId ? "grid-cols-2" : "grid-cols-1"}`}>
              {tableId && (
                <button
                  type="button"
                  onClick={() => setWaiterOpen(true)}
                  className="g-pill-press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-g-line bg-g-surface px-4 text-[13px] font-medium text-g-ink hover:border-g-ink hover:bg-g-sunken"
                >
                  <Icon name="room_service" size={18} />
                  {t("callWaiterTitle")}
                </button>
              )}
              <Link
                href="/cart"
                className="g-pill-press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-g-line bg-g-surface px-4 text-[13px] font-medium text-g-ink hover:border-g-ink hover:bg-g-sunken"
              >
                <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                <span>{t("cart")}</span>
                {count > 0 && (
                  <span key={count} className="g-badge-pop tabular grid h-5 min-w-5 place-items-center rounded-full bg-g-brand px-1.5 text-[11px] font-semibold text-white">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </Link>
            </div>
            {(liveOrderId || hasOrders) && (
              <div className={`grid gap-2 ${liveOrderId && hasOrders ? "grid-cols-2" : "grid-cols-1"}`}>
                {liveOrderId && (
                  <Link
                    href={`/order-status?orderId=${encodeURIComponent(liveOrderId)}`}
                    className="g-pill-press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-g-brand/50 bg-g-brand/10 px-4 text-[13px] font-medium text-g-brand hover:bg-g-brand/15"
                  >
                    <Icon name="schedule" size={18} />
                    {lang === "ar" ? "تتبّع طلبك" : lang === "en" ? "Track your order" : "Suivre ma commande"}
                  </Link>
                )}
                {hasOrders && (
                  <Link
                    href="/profile"
                    className="g-pill-press inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-g-line bg-g-surface px-4 text-[13px] font-medium text-g-ink hover:border-g-ink hover:bg-g-sunken"
                  >
                    <Icon name="receipt_long" size={18} />
                    {lang === "ar" ? "الطلبات السابقة" : lang === "en" ? "Past orders" : "Commandes passées"}
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {!isOpen && (
          <p role="status" className="mx-5 mt-5 rounded-[12px] border border-g-danger/40 bg-g-danger/10 px-4 py-3.5 text-center text-[14px] font-medium text-g-danger sm:mx-8 lg:mx-14">{t("closedNotice")}</p>
        )}

        {/* ── Order again ── */}
        {!query && lastOrder && canOrder && (
          <section aria-labelledby="again-h" className="mx-5 mt-10 sm:mx-8 lg:mx-14">
            <div className="flex items-center gap-4 border-y border-g-line py-5">
              <div className="min-w-0 flex-1">
                <p id="again-h" className="g-label text-g-brand">{t("reorderLast")}</p>
                <p className="mt-1.5 truncate text-[15px] font-light text-g-ink-2">{lastOrder.label}</p>
              </div>
              <button type="button" onClick={doReorder} disabled={reordering} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-g-ink px-5 text-[14px] font-medium hover:bg-g-ink hover:text-g-on-ink disabled:opacity-50">
                <Icon name="replay" size={18} />
                {t("reorderBtn")}
              </button>
            </div>
          </section>
        )}

        {/* ── Favorites ── */}
        {!query && favItems.length > 0 && (
          <section aria-labelledby="fav-h" className="pt-12">
            <div className="px-5 sm:px-8 lg:px-14">
              <SectionTitle id="fav-h" kicker={t("favKicker")} title={t("favTitle")} aside={<span className="g-label tabular shrink-0 pb-1.5 text-g-ink-3">{favItems.length}</span>} />
            </div>
            <div className="no-scrollbar mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 sm:px-8 lg:px-14">
              {favItems.map((item, idx) => (
                <div key={item.id} className="grid w-[62%] max-w-[230px] shrink-0 snap-start sm:w-[235px]">
                  <MenuItemCard index={idx} item={item} lang={lang} t={t} qty={qtyOf(item.id)} canOrder={canOrder} filters={filters} onOpen={() => setOpenItem(item)} onQuickAdd={() => quickAdd(item)} fav onToggleFav={() => toggleFavorite(item.id)} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Signatures ── */}
        {!query && featured.length > 0 && (
          <section aria-labelledby="sig-h" className="pt-12">
            <div className="px-5 sm:px-8 lg:px-14">
              <SectionTitle
                id="sig-h"
                kicker={lang === "ar" ? "اختيار الشيف" : lang === "en" ? "Chef's selection" : "Sélection du chef"}
                title={lang === "ar" ? "أطباقنا المميزة" : "Signatures"}
              />
            </div>
            <div className="no-scrollbar mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-2 sm:gap-4 sm:px-8 lg:px-14">
              {featured.map((item, idx) => (
                <div key={item.id} className="grid w-[62%] max-w-[230px] shrink-0 snap-start sm:w-[235px]">
                  <MenuItemCard index={idx}
                    item={item}
                    lang={lang}
                    t={t}
                    qty={qtyOf(item.id)}
                    canOrder={canOrder}
                    filters={filters}
                    onOpen={() => setOpenItem(item)}
                    onQuickAdd={() => quickAdd(item)}
                    fav={favIds.includes(item.id)}
                    onToggleFav={() => toggleFavorite(item.id)}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Category nav (scrolls naturally with the page) ── */}
        {visible.length > 0 && (
          <nav
            aria-label={t("menu")}
            className="mt-8 border-b border-g-line bg-g-bg"
          >
            <div ref={tabsRef} className="no-scrollbar flex gap-2 overflow-x-auto px-5 py-3 sm:px-8 lg:px-14">
              {[{ id: "all", name: t("allDishes") }, ...visible.map((c) => ({ id: c.id, name: localName(c, lang) }))].map((c) => {
                const active = (visible.some((v) => v.id === catFilter) ? catFilter : "all") === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-cat={c.id}
                    aria-pressed={active}
                    onClick={() => {
                      setCatFilter(c.id);
                      setActiveCat(c.id);
                    }}
                    className={`g-pill-press inline-flex h-10 shrink-0 items-center rounded-full px-4 text-[13px] font-medium ${
                      active ? "bg-g-brand text-g-on-brand shadow-sm" : "bg-g-sunken text-g-ink-2 hover:text-g-ink"
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* ── Sections ── */}
        <div className="px-5 sm:px-8 lg:px-14">
          {!showSections && (
            <div className="py-20 text-center">
              <p className="font-dish text-[26px]">{t("noResults")}</p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="g-label mt-4 text-g-ink-2 underline decoration-g-line underline-offset-8 hover:text-g-ink"
              >
                {t("clearFilters")}
              </button>
            </div>
          )}

          {!visible.some((c) => c.id === catFilter) && (
            <section className="pt-8" aria-label={t("allDishes")}>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:[grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
                {visible.flatMap((c) => c.items.map((item) => ({ item, cat: c }))).map(({ item, cat }, idx) => (
                  <MenuItemCard index={idx}
                    key={item.id}
                    item={item}
                    lang={lang}
                    t={t}
                    qty={qtyOf(item.id)}
                    canOrder={canOrder}
                    filters={filters}
                    category={localName(cat, lang)}
                    onOpen={() => setOpenItem(item)}
                    onQuickAdd={() => quickAdd(item)}
                    fav={favIds.includes(item.id)}
                    onToggleFav={() => toggleFavorite(item.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {visible.filter((c) => c.id === catFilter).map((c, i) => (
            <section
              key={c.id}
              id={`cat-${c.id}`}
              ref={(el) => {
                sectionRefs.current[c.id] = el;
              }}
              aria-labelledby={`h-${c.id}`}
              className="scroll-mt-[150px] pt-10"
            >
              <SectionTitle
                id={`h-${c.id}`}
                kicker={two(visible.indexOf(c) + 1)}
                title={localName(c, lang)}
                aside={<span className="g-label tabular shrink-0 pb-1.5 text-g-ink-3">{c.items.length}</span>}
              />
              <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 sm:[grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
                {c.items.map((item, idx) => (
                  <MenuItemCard index={idx}
                    key={item.id}
                    item={item}
                    lang={lang}
                    t={t}
                    qty={qtyOf(item.id)}
                    canOrder={canOrder}
                    filters={filters}
                    onOpen={() => setOpenItem(item)}
                    onQuickAdd={() => quickAdd(item)}
                    fav={favIds.includes(item.id)}
                    onToggleFav={() => toggleFavorite(item.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* ── Colophon ── */}
        <footer className="mx-5 mt-16 sm:mx-8 lg:mx-14 border-t border-g-line pt-10 text-center">
          <p translate="no" className="font-dish text-[28px]">
            {restaurant.name}
          </p>
          {restaurant.address && <p className="mt-2 text-[14px] font-light text-g-ink-2">{restaurant.address}</p>}
          {restaurant.phone && (
            <a href={`tel:${restaurant.phone.replace(/\s/g, "")}`} className="tabular mt-1 block text-[14px] font-light text-g-ink-2 hover:text-g-ink">
              {restaurant.phone}
            </a>
          )}
          <a href={NAKLO.site} target="_blank" rel="noreferrer" translate="no" className="mt-10 inline-flex items-center gap-2 text-g-ink-3 transition-colors hover:text-g-ink">
            <img src="/brand/naklo-icon.png" alt="" width={18} height={16} className="opacity-80" />
            <span className="g-label">{t("poweredBy")}</span>
          </a>
          <p className="mt-4">
            <Link href="/privacy" className="g-label text-g-ink-3 underline-offset-4 hover:text-g-ink hover:underline">{t("privacyLink")}</Link>
          </p>
        </footer>
      </main>
      </div>

      {/* ── Order bar ── */}
      {count > 0 && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-30 px-4 pt-3 [background:linear-gradient(to_top,var(--color-g-bg)_60%,transparent)]">
          <Link
            href="/cart"
            className="g-rise mx-auto mb-4 flex h-14 max-w-[30rem] items-center gap-3 rounded-full bg-g-ink ps-6 pe-6 text-g-on-ink shadow-g-float transition-[opacity,transform,translate,scale] hover:opacity-95 active:scale-[0.99]"
          >
            <span className="text-[15px] font-medium tracking-[0.02em]">{t("viewCart")}</span>
            <span key={count} className="g-pop tabular grid h-6 min-w-6 place-items-center rounded-full border border-g-on-ink/30 px-1.5 text-[12px]">
              {count}
            </span>
            <span className="tabular ms-auto text-[15px]">{formatPrice(total, lang)}</span>
          </Link>
        </div>
      )}

      <ItemSheet
        item={openItem}
        fav={!!openItem && favIds.includes(openItem.id)}
        onToggleFav={() => openItem && toggleFavorite(openItem.id)}
        lang={lang}
        t={t}
        canOrder={canOrder}
        filters={filters}
        onClose={() => setOpenItem(null)}
        onAdded={() => {}}
      />

      {/* ── Language ── */}
      <Sheet open={langOpen} onClose={() => setLangOpen(false)} label={t("language")} maxWidth={420}>
        <div className="px-6 pb-6 pt-7">
          <p className="g-label text-g-ink-3">{t("language")}</p>
          <div role="radiogroup" aria-label={t("language")} className="pb-safe mt-3 divide-y divide-g-line">
            {GUEST_LANGS.map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={lang === l}
                lang={l}
                onClick={() => {
                  setLang(l);
                  setLangOpen(false);
                }}
                className="flex min-h-14 w-full items-center justify-between text-start"
              >
                <span className="font-dish text-[24px]">{LANG_NAME[l]}</span>
                {lang === l && <Icon name="check" size={20} className="text-g-brand" />}
              </button>
            ))}
          </div>
        </div>
      </Sheet>

      {/* ── Waiter ── */}
      <Sheet open={waiterOpen} onClose={() => setWaiterOpen(false)} label={t("callWaiterTitle")} maxWidth={420}>
        <div className="px-6 pb-6 pt-9 text-center">
          <Icon name="room_service" size={34} className="text-g-brand" />
          <h2 className="font-dish mt-4 text-[32px] leading-tight">{t("callWaiterTitle")}</h2>
          <p className="mt-2 text-[15px] font-light text-g-ink-2">{t("callWaiterBody")}</p>
          <div role="radiogroup" aria-label={t("reasonTitle")} className="mt-6 grid grid-cols-3 gap-2">
            {(["help", "bill", "water"] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={waiterReason === r}
                onClick={() => setWaiterReason(r)}
                className={`min-h-12 rounded-[14px] border px-2 text-[14px] transition-colors ${waiterReason === r ? "border-g-ink bg-g-ink text-g-on-ink" : "border-g-line hover:border-g-ink-3"}`}
              >
                {t(r === "help" ? "reasonHelp" : r === "bill" ? "reasonBill" : "reasonWater")}
              </button>
            ))}
          </div>
          {tableNumber && (
            <p className="g-label mt-4 text-g-ink-3">
              {t("table")} <span className="tabular">{tableNumber}</span>
            </p>
          )}
          <div className="pb-safe mt-8 grid grid-cols-2 gap-3">
            <GhostButton onClick={() => setWaiterOpen(false)}>{t("cancel")}</GhostButton>
            <PrimaryButton onClick={callWaiter} disabled={waiterSending}>
              {waiterSending ? t("placing") : t("callWaiterConfirm")}
            </PrimaryButton>
          </div>
        </div>
      </Sheet>

      {toast.node}
    </div>
  );
}

function MenuSkeleton({ dir }: { dir: "ltr" | "rtl" }) {
  return (
    <div dir={dir} className="guest" aria-busy="true">
      <div className="g-skeleton h-[68svh] min-h-[420px] max-h-[640px] w-full" />
      <div className="mx-auto max-w-[76rem] px-5 pt-12">
        <div className="g-skeleton h-3 w-10 rounded" />
        <div className="g-skeleton mt-3 h-9 w-48 rounded" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-5 border-b border-g-line py-6">
            <div className="flex flex-1 flex-col gap-2.5">
              <div className="g-skeleton h-6 w-2/3 rounded" />
              <div className="g-skeleton h-4 w-full rounded" />
              <div className="g-skeleton h-4 w-1/3 rounded" />
            </div>
            <div className="g-skeleton h-[104px] w-[104px] rounded-[6px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
