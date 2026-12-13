"use client";

import { LogoFull } from "@/components/shared/Logo";
import Link from "next/link";
import { planText } from "@/lib/planText";
import { useEffect, useRef, useState } from "react";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { Icon } from "@/components/staff/ui";
import { useLandingT } from "@/lib/site/landing-i18n";
import { NAKLO, telHref } from "@/lib/brand";
import { QrSvg } from "@/components/admin/Qr";
import Kw from "@/components/shared/Kw";
import StandSpin from "@/components/site/StandSpin";
import type { StaffLang } from "@/lib/staff/i18n";

export interface Plan {
  id: string;
  name: string;
  description?: string | null;
  popular: boolean;
  maxTables: number; // 0 = unlimited
  maxWaiters: number; // 0 = unlimited
  priceDzd: number;
  listPriceDzd: number | null;
  features: string[];
  prices: { quarter: number; semi: number; yearly: number };
}
export type Trial = { days: number; plan: { id: string; name: string } | null };
type Cycle = "quarter" | "semi" | "yearly";
const MONTHS: Record<Cycle, number> = { quarter: 3, semi: 6, yearly: 12 };
const CYCLE_LABEL = { quarter: "cycle3", semi: "cycle6", yearly: "cycle12" } as const;
const DEMO_MENU = "/Rpublicsharelink/dar-zitoun";

/** The 3D table stand (design-taste-frontend product-render), turning slowly on the page ground. */
function StandRender({ view = "three-quarter", live = true, className = "" }: { view?: string; live?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // auto.js mounts every [data-product] frame and watches for frames added later
    if (document.querySelector("script[data-naklo-product]")) return;
    const s = document.createElement("script");
    s.type = "module";
    s.src = "/assets/objects/product-render/auto.js";
    s.dataset.nakloProduct = "1";
    document.body.appendChild(s);
  }, []);
  return (
    <div
      ref={ref}
      className={className}
      role="img"
      aria-label="Naklo QR table stand"
      data-product="/assets/objects/product-render/specs/naklo-stand.json"
      data-product-place="hero"
      data-product-view={view}
      data-product-color="bronze"
      data-product-mode={live ? "live" : "auto"}
      data-product-params={live ? '{"turn":1}' : undefined}
      style={{ ["--bg" as string]: "var(--color-s-bg)", ["--ink" as string]: "var(--color-s-ink)", ["--accent" as string]: "var(--color-s-accent)" }}
    />
  );
}

/** Computers get the live 3D stand; phones get the same motion from ready-made pictures, which is smooth on any of them. */
function HeroStand({ className }: { className: string }) {
  const [phone, setPhone] = useState<boolean | null>(null);
  useEffect(() => setPhone(window.matchMedia("(max-width: 700px), (pointer: coarse)").matches), []);
  if (phone === null) return <div className={className} />;
  return phone ? <StandSpin className={className} /> : <StandRender className={className} />;
}

/* ── Live UI fragments (the product's own screens, as HTML) ── */
function PhoneMenu({ tableLabel, orderLabel }: { tableLabel: string; orderLabel: string }) {
  const dishes = [
    { n: "Chorba frik", p: "450 DA", img: "chorba" },
    { n: "Mix grill royal", p: "2 400 DA", img: "grill", q: 1 },
    { n: "Thé à la menthe", p: "150 DA", img: "the" },
  ];
  return (
    <div className="w-[230px] overflow-hidden rounded-[28px] border-[6px] border-[#17130f] bg-[#f7f3ec] text-[#17130f] shadow-[0_30px_60px_-30px_rgb(0_0_0/0.5)]">
      <div className="px-4 pb-2 pt-4">
        <p className="text-[9px] uppercase tracking-[0.2em] text-[#6b6256]">{tableLabel} 07</p>
        <p className="font-dish text-[22px] leading-tight">Dar El Bahdja</p>
      </div>
      <ul className="divide-y divide-[#e3dbce] px-4">
        {dishes.map((d) => (
          <li key={d.n} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="font-dish text-[15px] leading-tight">{d.n}</p>
              <p className="tabular text-[11px] text-[#5f574d]">{d.p}</p>
            </div>
            <span className="relative">
              <img src={`/optimized/${d.img}.webp`} alt={`Exemple de plat au menu : ${d.n}`} width={44} height={44} loading="lazy" className="h-11 w-11 rounded-[4px] object-cover" />
              <span className={`absolute -bottom-1.5 -end-1.5 grid h-5 w-5 place-items-center rounded-full border text-[10px] ${d.q ? "border-[#17130f] bg-[#17130f] text-white" : "border-[#e3dbce] bg-white"}`}>{d.q ?? "+"}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="p-3">
        <div className="flex h-9 items-center justify-between rounded-full bg-[#17130f] px-4 text-[11px] text-[#f7f3ec]">
          <span>{orderLabel}</span>
          <span className="tabular">2 400 DA</span>
        </div>
      </div>
    </div>
  );
}

function Ticket({ table, items, mins, late, action }: { table: string; items: readonly string[]; mins: string; late?: boolean; action: string }) {
  return (
    <div className={`rounded-[12px] border bg-s-surface ${late ? "border-s-danger/50" : "border-s-line-strong"}`}>
      <div className="flex items-center justify-between border-b border-s-line px-3 py-2">
        <span className="font-dish text-[20px] leading-none">{table}</span>
        <span className={`tabular rounded-full px-2 py-0.5 text-[11px] ${late ? "bg-s-danger-soft text-s-danger" : "text-s-ink-3"}`}><bdi dir="ltr">{mins}</bdi></span>
      </div>
      <ul className="space-y-1 px-3 py-2 text-[12px]">
        {items.map((i) => (
          <li key={i}>
            <span className="tabular me-1.5 font-semibold text-s-accent">{i.split(" ")[0]}</span>
            {i.split(" ").slice(1).join(" ")}
          </li>
        ))}
      </ul>
      <div className="px-3 pb-3">
        <div className="grid h-8 place-items-center rounded-[8px] bg-s-accent text-[12px] font-medium text-s-on-accent">{action}</div>
      </div>
    </div>
  );
}

/** `initialPlans` and `initialTrial` come from the server, so prices are in the page itself (search engines, AI assistants, slow phones). */
export default function LandingPage({ initialPlans = [], initialTrial = null }: { initialPlans?: Plan[]; initialTrial?: Trial | null }) {
  const { t, lang, setLang, dir, price } = useLandingT();
  const [plans, setPlans] = useState<Plan[]>(initialPlans);
  const [cycle, setCycle] = useState<Cycle>("yearly");
  const [open, setOpen] = useState<number | null>(0);
  const stage = useRef<HTMLDivElement>(null);
  const [demo, setDemo] = useState(false);
  const [trial, setTrial] = useState<Trial | null>(initialTrial);

  // the free trial as the platform has it set: its length and the plan it opens
  useEffect(() => {
    fetch("/api/auth/signup")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setTrial({ days: d.trialDays, plan: d.trialPlan }))
      .catch(() => {});
  }, []);

  // the demo menu button shows only where the demo restaurant exists (not on a fresh server)
  useEffect(() => {
    fetch("/api/restaurants/dar-zitoun/menu")
      .then((r) => setDemo(r.ok))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/plans")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.plans && setPlans(d.plans))
      .catch(() => {});
  }, []);

  // Dealt moment: a soft light follows the pointer over the hero stage
  useEffect(() => {
    const el = stage.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
      el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    };
    el.addEventListener("pointermove", move);
    return () => el.removeEventListener("pointermove", move);
  }, []);

  // Sections below the hero rise in as they enter the viewport, children slightly staggered.
  // Uses data attributes (React never rewrites them) and is skipped under reduced motion.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const targets: HTMLElement[] = [];
    document.querySelectorAll<HTMLElement>("main > section:not(:first-child)").forEach((section) => {
      Array.from(section.children).forEach((child, i) => {
        const el = child as HTMLElement;
        el.dataset.reveal = "";
        el.style.transitionDelay = `${Math.min(i, 3) * 90}ms`;
        targets.push(el);
      });
      // cards in a grid or numbered list rise one after another
      section.querySelectorAll<HTMLElement>("ol > li, ul[class*='grid'] > li, [data-stagger] > *").forEach((el, i) => {
        el.dataset.reveal = "";
        el.style.transitionDelay = `${120 + (i % 6) * 100}ms`;
        targets.push(el);
      });
    });
    const root = document.documentElement;
    root.classList.add("reveal-ready");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.dataset.reveal = "in";
          io.unobserve(el);
          // once it has landed, give the element back its own hover/press transitions
          window.setTimeout(() => {
            delete el.dataset.reveal;
            el.style.transitionDelay = "";
          }, 1500);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }
    );
    targets.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, []);

  // Hard fact on screen one: the cheapest paid plan (a free tier would read "from 0 DA")
  const paid = plans.map((p) => p.priceDzd).filter((v) => v > 0);
  const from = paid.length ? Math.min(...paid) : null;
  const btnPrimary =
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-s-ink px-6 text-[15px] font-medium text-s-bg transition-[transform,translate,scale,opacity] hover:-translate-y-px hover:opacity-90 active:translate-y-0 active:scale-[0.98]";
  const btnGhost =
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-s-line-strong px-6 text-[15px] font-medium transition-[transform,translate,scale,border-color,background-color] hover:-translate-y-px hover:border-s-ink-3 hover:bg-s-hover active:translate-y-0";
  const wrap = "mx-auto w-full max-w-[80rem] px-5 md:px-10";

  return (
    <div dir={dir} className="staff overflow-x-clip">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-s-line/70 bg-s-bg/85 backdrop-blur-xl">
        <nav aria-label="Naklo" className={`${wrap} flex h-16 items-center gap-1 max-[359px]:px-3 sm:gap-6`}>
          <Link href="/" aria-label="Naklo" className="block shrink-0">
            <span className="block sm:hidden">
              <LogoFull height={32} taglineFromSm />
            </span>
            <span className="hidden sm:block">
              <LogoFull height={56} taglineFromSm />
            </span>
          </Link>
          <ul className="hidden items-center gap-6 whitespace-nowrap text-[14px] text-s-ink-2 lg:flex">
            <li>
              <a href="#how" className="hover:text-s-ink">{t("navHow")}</a>
            </li>
            <li>
              <a href="#prices" className="hover:text-s-ink">{t("navPrices")}</a>
            </li>
            <li>
              <a href="#faq" className="hover:text-s-ink">{t("navFaq")}</a>
            </li>
            <li>
              <Link href="/contact" className="hover:text-s-ink">{t("navContact")}</Link>
            </li>
          </ul>
          <div className="ms-auto flex shrink-0 items-center gap-1 whitespace-nowrap">
            <ThemeToggle className="grid h-10 w-9 place-items-center rounded-full text-s-ink-3 hover:bg-s-hover hover:text-s-ink sm:w-10" labels={{ toLight: "Light", toDark: "Dark" }} />
            <label className="relative">
              <span className="sr-only">Langue</span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as StaffLang)}
                className="h-10 cursor-pointer appearance-none rounded-full bg-transparent ps-2 pe-6 text-[13px] sm:ps-3 sm:pe-7 font-medium tracking-[0.08em] text-s-ink-2 hover:bg-s-hover"
              >
                <option value="fr">FR</option>
                <option value="en">EN</option>
                <option value="ar">ع</option>
              </select>
              <Icon name="expand_more" size={14} className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 text-s-ink-3" />
            </label>
            <Link href="/login" className="hidden min-h-10 items-center whitespace-nowrap rounded-full px-3 text-[14px] text-s-ink-2 hover:bg-s-hover hover:text-s-ink sm:inline-flex md:px-4">
              {t("signIn")}
            </Link>
            <Link href="/signup" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full bg-s-ink px-3.5 text-[13px] font-medium text-s-bg transition-opacity hover:opacity-90 sm:px-4 sm:text-[14px]">
              <span className="md:hidden">{t("trialCtaShort")}</span>
              <span className="hidden md:inline">{t("trialCta")}</span>
            </Link>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero  -  product stage: headline left, lead + buttons right, the stand big below */}
        <section aria-labelledby="hero-h" className="relative flex min-h-[calc(100svh-4rem)] flex-col">
          <div className={`${wrap} grid gap-8 pt-12 md:pt-16 lg:grid-cols-12 lg:items-end`}>
            <h1 id="hero-h" className="g-rise font-dish text-[44px] leading-[1.02] text-balance md:text-[72px] lg:col-span-7">
              <Kw text={t("h1")} />
            </h1>
            <div className="g-rise lg:col-span-4 lg:col-start-9" style={{ animationDelay: "120ms" }}>
              <p className="text-[16px] leading-relaxed text-s-ink-2 text-pretty">{t("lead")}</p>
              <ul className="mt-5 flex flex-wrap gap-2" aria-label={`${t("wayQr")}, ${t("wayNfc")}, ${t("wayLink")}`}>
                {(
                  [
                    ["qr_code_2", "wayQr"],
                    ["contactless", "wayNfc"],
                    ["link", "wayLink"],
                  ] as const
                ).map(([icon, key], i) => (
                  <li key={key} style={{ "--i": i + 1 } as React.CSSProperties} className="a-rise inline-flex items-center gap-1.5 rounded-full border border-s-line-strong px-3.5 py-1.5 text-[13px] text-s-ink-2">
                    <Icon name={icon} size={16} className="text-s-accent" />
                    {t(key)}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link href="/signup" className={btnPrimary}>
                  {t("trialCta")}
                </Link>
                {demo && (
                  <a href={DEMO_MENU} target="_blank" rel="noreferrer" className={btnGhost}>
                    {t("seeMenu")}
                  </a>
                )}
                <Link href="/contact" className={btnGhost}>
                  {t("cta")}
                </Link>
              </div>
              {from !== null && (
                <p className="tabular mt-5 text-[14px] text-s-ink-3">
                  <span className="text-s-ink">{t("fromPrice", { price: price(from) })}</span>
                </p>
              )}
            </div>
          </div>

          <div
            ref={stage}
            className="relative mt-6 min-h-[420px] flex-1 [background:radial-gradient(420px_circle_at_var(--mx,50%)_var(--my,62%),color-mix(in_oklab,var(--color-s-accent)_12%,transparent),transparent_72%)]"
          >
            <div className={`${wrap} relative grid h-full min-h-[420px] grid-cols-1 items-end md:grid-cols-12`}>
              <HeroStand className="relative h-[52svh] min-h-[380px] md:col-span-7 md:col-start-2 md:h-[60svh]" />
              <div className="g-rise absolute bottom-6 end-5 hidden md:block lg:end-16" style={{ animationDelay: "260ms" }}>
                <div className="a-float">
                  <PhoneMenu tableLabel={t("uiTable")} orderLabel={t("uiOrder")} />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How */}
        <section id="how" aria-labelledby="how-h" className="scroll-mt-16 border-t border-s-line py-24 md:py-32">
          <div className={wrap}>
            <h2 id="how-h" className="font-dish max-w-[18ch] text-[40px] leading-[1.05] text-balance md:text-[56px]">
              <Kw text={t("howTitle")} />
            </h2>
            <p className="mt-4 max-w-[46ch] text-[16px] text-s-ink-2">{t("howLine")}</p>
            <ol className="mt-14 grid gap-5 md:grid-cols-3">
              {(
                [
                  ["step1", "step1Body", "qr_code_scanner"],
                  ["step2", "step2Body", "skillet"],
                  ["step3", "step3Body", "payments"],
                ] as const
              ).map(([title, body, icon], i) => (
                <li key={title} className="group rounded-[20px] border border-s-line bg-s-surface p-6 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center gap-3">
                    <span className="font-dish tabular grid h-10 w-10 place-items-center rounded-full border border-s-line-strong text-[20px]">{i + 1}</span>
                    <Icon name={icon} size={22} className="text-s-accent" />
                  </div>
                  <h3 className="font-dish mt-8 text-[26px] leading-tight">{t(title)}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-s-ink-2">{t(body)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Kitchen screen */}
        <section aria-labelledby="kds-h" className="border-t border-s-line bg-s-surface py-24 md:py-32">
          <div className={`${wrap} grid gap-12 lg:grid-cols-12 lg:items-center`}>
            <div className="lg:col-span-4">
              <h2 id="kds-h" className="font-dish text-[40px] leading-[1.05] text-balance md:text-[52px]">
                <Kw text={t("kitchenTitle")} />
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-s-ink-2">{t("kitchenLine")}</p>
            </div>
            <div className="rounded-[18px] border border-s-line-strong bg-s-bg p-4 shadow-[0_40px_80px_-50px_rgb(0_0_0/0.45)] lg:col-span-8" aria-hidden="true">
              <div className="mb-3 flex items-center gap-2 px-1">
                <span className="h-2.5 w-2.5 rounded-full bg-s-line-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-s-line-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-s-line-strong" />
                <span className="font-dish ms-3 text-[18px]">Naklo</span>
                <span className="s-label ms-1 !text-[9px] text-s-ink-3">{t("uiCooking")}</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-3">
                {(
                  [
                    ["uiNew", [{ table: `${t("uiTable")} 7`, items: ["4× Bourek", "2× Thé"], mins: "2 min", action: t("uiStart") }]],
                    [
                      "uiCooking",
                      [
                        { table: `${t("uiTable")} 2`, items: ["2× Couscous royal"], mins: "24 min", late: true, action: t("uiDone") },
                        { table: `${t("uiTable")} 5`, items: ["1× Tajine zitoune", "3× Chorba"], mins: "9 min", action: t("uiDone") },
                      ],
                    ],
                    ["uiReady", [{ table: `${t("uiTable")} 4`, items: ["1× Mix grill royal"], mins: "18 min", action: t("uiServe") }]],
                  ] as const
                ).map(([col, tickets]) => (
                  <div key={col} className="space-y-3">
                    <p className="s-label !text-[9px] text-s-ink-3">{t(col)}</p>
                    {tickets.map((k) => (
                      <Ticket key={k.table} {...k} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Owner: tables, QR, numbers */}
        <section aria-labelledby="owner-h" className="border-t border-s-line py-24 md:py-32">
          <div className={`${wrap} grid gap-12 lg:grid-cols-12 lg:items-center`}>
            <div className="order-last grid grid-cols-2 gap-4 lg:order-none lg:col-span-7" aria-hidden="true">
              <div className="col-span-2 rounded-[18px] border border-s-line bg-s-surface p-5 sm:col-span-1">
                <p className="s-label !text-[9px] text-s-ink-3">{t("uiRevenue")}</p>
                <p className="tabular font-dish mt-3 text-[38px] leading-none"><bdi dir="ltr">46 900 DA</bdi></p>
                <div className="mt-6 flex h-24 items-end gap-2">
                  {[38, 41, 30, 52, 62, 74, 47].map((v, i) => (
                    <span key={i} className={`flex-1 rounded-t-[4px] ${i === 6 ? "bg-s-data-1" : "bg-s-data-1/60"}`} style={{ height: `${(v / 74) * 100}%` }} />
                  ))}
                </div>
              </div>
              <div className="col-span-2 grid grid-cols-3 gap-3 rounded-[18px] border border-s-line bg-s-surface p-5 sm:col-span-1">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="flex flex-col items-center gap-1.5">
                    <QrSvg value={`https://naklo.app/scan/demo-table-${n}`} size={84} className="max-w-full" />
                    <span className="font-dish tabular text-[16px] leading-none">{n}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-4 lg:col-start-9">
              <h2 id="owner-h" className="font-dish text-[40px] leading-[1.05] text-balance md:text-[52px]">
                <Kw text={t("ownerTitle")} />
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-s-ink-2">{t("ownerLine")}</p>
            </div>
          </div>
        </section>

        {/* Languages + photograph */}
        <section aria-labelledby="lang-h" className="border-t border-s-line">
          <div className="grid lg:grid-cols-2">
            <div className="relative min-h-[360px] overflow-hidden lg:min-h-[640px]">
              <img
                src="/optimized/salle.webp"
                alt="Salle de restaurant aménagée pour accueillir les clients"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 hover:scale-[1.02]"
              />
            </div>
            <div className="flex flex-col justify-center px-5 py-20 md:px-16">
              <h2 id="lang-h" className="font-dish max-w-[16ch] text-[40px] leading-[1.05] text-balance md:text-[52px]">
                <Kw text={t("langTitle")} />
              </h2>
              <p className="mt-4 max-w-[44ch] text-[16px] leading-relaxed text-s-ink-2">{t("langLine")}</p>
              <ul className="mt-10 divide-y divide-s-line border-y border-s-line" aria-hidden="true">
                {[
                  ["FR", "Tajine aux olives", "ltr"],
                  ["EN", "Olive tagine", "ltr"],
                  ["ع", "طاجين الزيتون", "rtl"],
                ].map(([code, name, d]) => (
                  <li key={code} className="flex items-center gap-5 py-4">
                    <span className="s-label w-8 text-s-ink-3">{code}</span>
                    <span dir={d} className="font-dish flex-1 text-[26px]">
                      {name}
                    </span>
                    <bdi dir="ltr" className="tabular text-[14px] text-s-ink-2">1 850 DA</bdi>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Prices */}
        <section id="prices" aria-labelledby="prices-h" className="scroll-mt-16 border-t border-s-line py-24 md:py-32">
          <div className={wrap}>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <h2 id="prices-h" className="font-dish text-[40px] leading-none md:text-[56px]">
                  {t("pricesTitle")}
                </h2>
                <p className="mt-4 max-w-[52ch] text-[16px] text-s-ink-2">{t("pricesLine")}</p>
                {trial?.plan && trial.days > 0 && <p className="mt-2 max-w-[52ch] text-[14px] font-medium text-s-accent">{t("pricesTrial", { n: trial.days, plan: trial.plan.name })}</p>}
              </div>
              <div role="radiogroup" aria-label={t("pricesTitle")} className="flex gap-1 rounded-full border border-s-line p-1">
                {(["quarter", "semi", "yearly"] as Cycle[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={cycle === c}
                    onClick={() => setCycle(c)}
                    className={`min-h-10 rounded-full px-4 text-[14px] transition-colors ${cycle === c ? "bg-s-ink text-s-bg" : "text-s-ink-2 hover:text-s-ink"}`}
                  >
                    {t(CYCLE_LABEL[c])}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-14 grid items-stretch gap-5 md:grid-cols-3">
              {plans.map((p) => {
                const list = p.listPriceDzd;
                const pct = list ? Math.round((1 - p.priceDzd / list) * 100) : 0;
                return (
                  <article key={p.id} className={`relative flex flex-col rounded-[22px] border p-7 transition-transform hover:-translate-y-0.5 ${p.popular ? "border-2 border-s-accent bg-s-surface md:-my-3 md:py-10" : "border-s-line bg-s-surface"}`}>
                    {p.popular && <span className="absolute -top-3 start-7 rounded-full bg-s-accent px-3 py-1 text-[12px] font-medium text-s-on-accent">{t("recommended")}</span>}
                    <h3 className="font-dish text-[32px] leading-none">{p.name}</h3>
                    {p.description && <p className="mt-2 text-[14px] text-s-ink-3">{p.description}</p>}
                    <div className="mt-6">
                      {list && (
                        <p className="flex items-center gap-2">
                          <span className="tabular text-[17px] text-s-ink-3 line-through">{price(list)}</span>
                          <span className="tabular rounded-full bg-s-accent-soft px-2 py-0.5 text-[12px] font-medium text-s-accent">−{pct}%</span>
                        </p>
                      )}
                      <p>
                        <span className="tabular font-dish text-[44px] leading-none">{price(p.priceDzd)}</span>
                        <span className="ms-1 text-[13px] text-s-ink-3">{t("perMonth")}</span>
                      </p>
                      <p className="tabular mt-1 text-[12px] text-s-ink-3">{t("billedFor", { p: price(p.prices[cycle]), m: MONTHS[cycle] })}</p>
                    </div>
                    <ul className="mt-6 flex-1 space-y-2.5 border-t border-s-line pt-6 text-[14px]">
                      <li className="flex gap-2.5">
                        <Icon name="check" size={18} className="shrink-0 text-s-accent" />
                        {p.maxTables > 0 ? t("upTo", { n: p.maxTables }) : t("unlimitedTables")}
                      </li>
                      <li className="flex gap-2.5">
                        <Icon name="check" size={18} className="shrink-0 text-s-accent" />
                        {p.maxWaiters > 0 ? t("upToWaiters", { n: p.maxWaiters }) : t("unlimitedWaiters")}
                      </li>
                      {p.features.map((f) => (
                        <li key={f} className="flex gap-2.5 text-s-ink-2">
                          <Icon name="check" size={18} className="shrink-0 text-s-accent" />
                          {planText(f, lang)}
                        </li>
                      ))}
                    </ul>
                    {/* choosing any plan starts the same free trial as the button at the top; without a trial, ask us */}
                    <Link href={trial?.days === 0 ? `/contact?plan=${p.id}` : "/signup"} className={`${p.popular ? btnPrimary : btnGhost} mt-8 w-full`}>
                      {trial?.days === 0 ? t("choosePaid") : t("choose")}
                    </Link>
                    {trial?.plan && trial.days > 0 && p.id !== trial.plan.id && <p className="mt-3 text-center text-[12px] text-s-ink-3">{t("chooseNote", { plan: trial.plan.name, chosen: p.name })}</p>}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-h" className="scroll-mt-16 border-t border-s-line py-24 md:py-32">
          <div className={`${wrap} grid gap-10 lg:grid-cols-12`}>
            <h2 id="faq-h" className="font-dish text-[40px] leading-none md:text-[56px] lg:col-span-4">
              {t("faqTitle")}
            </h2>
            <ul className="divide-y divide-s-line border-y border-s-line lg:col-span-8">
              {(
                [
                  ["q1", "a1"],
                  ["q2", "a2"],
                  ["q3", "a3"],
                  ["q4", "a4"],
                  ["q5", "a5"],
                ] as const
              ).map(([q, a], i) => (
                <li key={q}>
                  <h3>
                    <button
                      type="button"
                      aria-expanded={open === i}
                      aria-controls={`faq-${i}`}
                      onClick={() => setOpen(open === i ? null : i)}
                      className="flex w-full items-center justify-between gap-6 py-5 text-start text-[18px]"
                    >
                      {t(q).replace(/ ([?!:;])/g, " $1") /* French punctuation never starts a line */}
                      <Icon name="add" size={22} className={`shrink-0 text-s-ink-3 transition-transform ${open === i ? "rotate-45" : ""}`} />
                    </button>
                  </h3>
                  <p id={`faq-${i}`} hidden={open !== i} className="max-w-[60ch] pb-6 text-[15px] leading-relaxed text-s-ink-2">
                    {t(a)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Close: the stand again, its face-on view */}
        <section aria-labelledby="close-h" className="border-t border-s-line bg-s-surface">
          <div className={`${wrap} grid items-center gap-8 py-20 md:grid-cols-12`}>
            <div className="md:col-span-6">
              <h2 id="close-h" className="font-dish text-[40px] leading-[1.05] text-balance md:text-[60px]">
                <Kw text={t("closeTitle")} />
              </h2>
              <p className="mt-4 text-[16px] text-s-ink-2">{t("closeLine")}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link href="/contact" className={btnPrimary}>
                  {t("cta")}
                </Link>
                <a href={telHref(NAKLO.phone)} className={`${btnGhost} tabular`}>
                  <Icon name="call" size={18} />
                  {NAKLO.phone}
                </a>
              </div>
            </div>
            <StandRender view="side" live={false} className="relative h-[420px] md:col-span-5 md:col-start-8" />
          </div>
        </section>
      </main>

      <footer className="border-t border-s-line py-12 md:py-10">
        <div className={`${wrap} flex flex-col items-center gap-8 text-center text-[13px] text-s-ink-3 lg:flex-row lg:justify-between lg:text-start`}>
          <div className="flex flex-col items-center gap-4 lg:flex-row lg:gap-5">
            <LogoFull height={64} />
            <p className="max-w-[34ch] text-balance">{t("footerLine", { city: NAKLO.city })}</p>
          </div>
          <div className="flex w-full flex-col items-center gap-4 lg:w-auto lg:flex-row lg:flex-wrap lg:justify-end lg:gap-5">
            <nav aria-label={t("footerLine", { city: NAKLO.city })} className="flex flex-wrap justify-center gap-x-2 lg:gap-x-5">
              {(
                [
                  ["/login", "signIn"],
                  ["/contact", "navContact"],
                  ["/terms", "termsLink"],
                  ["/privacy", "privacyLink"],
                ] as const
              ).map(([href, key]) => (
                <Link key={href} href={href} className="inline-flex min-h-11 items-center px-3 text-[14px] text-s-ink-2 hover:text-s-ink lg:min-h-0 lg:px-0 lg:text-[13px] lg:text-s-ink-3">
                  {t(key)}
                </Link>
              ))}
            </nav>
            <a href={`mailto:${NAKLO.email}`} translate="no" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-s-line px-4 text-[14px] text-s-ink-2 hover:text-s-ink lg:min-h-0 lg:border-0 lg:px-0 lg:text-[13px] lg:text-s-ink-3">
              {NAKLO.email}
            </a>
            <p className="w-full border-t border-s-line pt-5 text-[12px] lg:w-auto lg:border-0 lg:pt-0 lg:text-[13px]">
              © {new Date().getFullYear()} Naklo · {t("credits")}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
