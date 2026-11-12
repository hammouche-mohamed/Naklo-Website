"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useConfirm } from "@/lib/confirm";
import { Icon } from "@/components/staff/ui";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { LogoFull } from "@/components/shared/Logo";
import Kw from "@/components/shared/Kw";
import BranchSwitcher from "@/components/admin/BranchSwitcher";
import ConnectionBanner from "@/components/staff/ConnectionBanner";
import InstallButton from "@/components/staff/InstallButton";
import { clearOfflineData } from "@/lib/offline/outbox";
import { AlertsProvider, useAlerts } from "@/lib/staff/alerts";
import { useAdminT, type AdminKey } from "@/lib/admin/i18n";
import type { StaffLang } from "@/lib/staff/i18n";

/* ── Context: restaurant profile + subscription, loaded once ── */
export interface AdminRestaurant {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
  coverPhoto?: string | null;
  address?: string | null;
  phone?: string | null;
  cuisine?: string | null;
  plan: string;
  qrBaseUrl?: string | null;
  kitchenCode?: string | null;
  waiterCode?: string | null;
  settings?: Record<string, unknown> | null;
}
interface SubInfo {
  state: "ACTIVE" | "GRACE_PERIOD" | "EXPIRED" | "SUSPENDED" | "PAUSED";
  graceDaysLeft: number | null;
  daysLeft: number | null;
  plan: { name: string; maxTables: number; maxWaiters?: number } | null;
  isTrial?: boolean;
  tables?: number;
  waiters?: number;
}
interface Ctx {
  restaurant: AdminRestaurant | null;
  sub: SubInfo | null;
  reload: () => Promise<void>;
}
const AdminCtx = createContext<Ctx>({ restaurant: null, sub: null, reload: async () => {} });
export const useAdmin = () => useContext(AdminCtx);


/* ── Navigation ─────────────────────────────────────────── */
const NAV: { group: AdminKey; items: { href: string; icon: string; key: AdminKey }[] }[] = [
  {
    group: "navService",
    items: [
      { href: "/dashboard", icon: "space_dashboard", key: "dashboard" },
      { href: "/orders", icon: "receipt_long", key: "liveOrders" },
      { href: "/history", icon: "history", key: "history" },
    ],
  },
  {
    group: "navCarte",
    items: [
      { href: "/menu-manager", icon: "menu_book", key: "menu" },
      { href: "/ingredients", icon: "nutrition", key: "ingNav" },
      { href: "/promotions", icon: "sell", key: "promoNav" },
      { href: "/stock", icon: "inventory_2", key: "stock" },
    ],
  },
  {
    group: "navSalle",
    items: [
      { href: "/table-manager", icon: "qr_code_2", key: "tables" },
      { href: "/reservations", icon: "event_seat", key: "reservationsNav" },
      { href: "/customers", icon: "groups", key: "customersNav" },
    ],
  },
  {
    group: "navGestion",
    items: [
      { href: "/analytics", icon: "monitoring", key: "analytics" },
      { href: "/reviews", icon: "reviews", key: "reviewsNav" },
      { href: "/cash", icon: "point_of_sale", key: "cashNav" },
      { href: "/audit", icon: "fact_check", key: "auditNav" },
      { href: "/support", icon: "support_agent", key: "supportNav" },
      { href: "/staff", icon: "badge", key: "team" },
      { href: "/subscription", icon: "workspace_premium", key: "subscription" },
      { href: "/settings", icon: "tune", key: "settings" },
    ],
  },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useAdminT();
  const { restaurant } = useAdmin();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[84px] shrink-0 items-center gap-3 px-5">
        <LogoFull height={50} />
      </div>
      <BranchSwitcher />
      <nav className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4" aria-label="Admin">
        {NAV.map((g) => ({ ...g, items: g.items.filter((n) => n.href !== "/stock" || restaurant?.settings?.stockEnabled === true) })).map((g) => (
          <div key={g.group} className="mb-5">
            <p className="s-label mb-1.5 px-3 !text-[10px] text-s-ink-3">{t(g.group)}</p>
            <ul className="flex flex-col gap-0.5">
              {g.items.map((n) => {
                const active = pathname === n.href || pathname.startsWith(n.href + "/");
                return (
                  <li key={n.href}>
                    <Link
                      href={n.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-10 items-center gap-3 rounded-[10px] border px-3 text-[14px] transition-colors ${
                        active ? "border-s-line bg-s-surface text-s-ink" : "border-transparent text-s-ink-2 hover:bg-s-hover hover:text-s-ink"
                      }`}
                    >
                      <Icon name={n.icon} size={20} fill={active} className={active ? "text-s-accent" : ""} />
                      {t(n.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-2 border-t border-s-line p-3 sm:hidden">
        <LangSelect />
        <ThemeToggle className="grid h-10 w-10 place-items-center rounded-[10px] border border-s-line text-s-ink-3 hover:bg-s-hover hover:text-s-ink" labels={{ toLight: "Light", toDark: "Dark" }} />
      </div>
      {restaurant?.slug && (
        <div className="border-t border-s-line p-3">
          <a
            href={`/Rpublicsharelink/${restaurant.slug}`}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] text-s-ink-2 hover:bg-s-hover hover:text-s-ink"
          >
            <Icon name="open_in_new" size={20} />
            {t("viewMenu")}
          </a>
        </div>
      )}
    </div>
  );
}

function LangSelect() {
  const { lang, setLang } = useAdminT();
  return (
    <label className="relative">
      <span className="sr-only">Langue</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as StaffLang)}
        className="h-10 cursor-pointer appearance-none rounded-[10px] border border-s-line bg-s-surface ps-3 pe-8 text-[13px] font-medium tracking-[0.08em] text-s-ink hover:border-s-line-strong"
      >
        <option value="fr">FR</option>
        <option value="en">EN</option>
        <option value="ar">ع</option>
      </select>
      <Icon name="expand_more" size={16} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-s-ink-3" />
    </label>
  );
}

function Notifications({ onClose }: { onClose: () => void }) {
  const { t, time } = useAdminT();
  const { notifications, markRead, unread, remove, clearAll } = useAlerts();
  const confirm = useConfirm();
  // opening the list reads everything (the number disappears); what was new stays marked with a dot until you close it
  const [fresh] = useState(() => new Set(notifications.filter((n) => !n.read).map((n) => n.id)));
  useEffect(() => {
    if (unread > 0) markRead();
  }, [unread, markRead]);
  return (
    <div className="g-rise absolute end-0 top-12 z-50 w-[min(92vw,380px)] overflow-hidden rounded-[14px] border border-s-line bg-s-raised shadow-[0_20px_50px_-20px_rgb(0_0_0/0.5)]">
      <div className="flex items-center justify-between border-b border-s-line px-4 py-3">
        <p className="text-[14px] font-medium">{t("notifications")}</p>
        {notifications.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              if (await confirm({ title: t("clearNotifsTitle"), body: t("clearNotifsBody"), confirmLabel: t("clearNotifs"), danger: true })) clearAll();
            }}
            className="text-[12px] text-s-accent hover:underline"
          >
            {t("clearNotifs")}
          </button>
        )}
      </div>
      <ul className="max-h-[60vh] divide-y divide-s-line overflow-y-auto" style={{ overscrollBehavior: "contain" }}>
        {notifications.length === 0 && <li className="px-4 py-8 text-center text-[13px] text-s-ink-3">{t("noNotifications")}</li>}
        {notifications.slice(0, 30).map((n) => (
          <li key={n.id} className="group relative">
            <div className="flex w-full gap-3 py-3 ps-4 pe-11 text-start">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${fresh.has(n.id) ? "bg-s-accent" : "bg-transparent"}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-3">
                  <span className={`truncate text-[13px] ${n.read ? "text-s-ink-2" : "font-medium"}`}>{n.title}</span>
                  <span className="tabular shrink-0 text-[11px] text-s-ink-3">{time(n.createdAt)}</span>
                </span>
                <span className="block text-[12px] text-s-ink-3">{n.description}</span>
              </span>
            </div>
            <button type="button" onClick={() => remove(n.id)} aria-label={t("removeNotif")} title={t("removeNotif")} className="absolute end-1.5 top-2.5 grid h-8 w-8 place-items-center rounded-[8px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
              <Icon name="close" size={16} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onClose} className="sr-only">
        {t("close")}
      </button>
    </div>
  );
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const { t, lang, setLang } = useAdminT();
  const { unread } = useAlerts();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => !(e.target as HTMLElement).closest("[data-notif]") && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    clearOfflineData();
    router.replace("/login");
  };

  const iconBtn = "relative grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 transition-colors hover:bg-s-hover hover:text-s-ink";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-s-line bg-s-bg/90 px-4 backdrop-blur-xl md:px-8">
      <button type="button" onClick={onMenu} aria-label={t("openMenu")} className={`${iconBtn} lg:hidden`}>
        <Icon name="menu" size={22} />
      </button>
      <LogoFull height={40} taglineFromSm className="lg:hidden" />
      <div className="ms-auto flex items-center gap-1">
        <Link href="/select-role" className={`${iconBtn} hidden sm:grid`} aria-label={t("switchRole")} title={t("switchRole")}>
          <Icon name="swap_horiz" size={20} />
        </Link>
        <div className="relative" data-notif>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-label={t("notifications")} aria-expanded={open} className={iconBtn}>
            <Icon name="notifications" size={20} fill={open} />
            {unread > 0 && (
              <span className="tabular absolute end-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-s-accent px-1 text-[10px] font-semibold text-s-on-accent">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </button>
          {open && <Notifications onClose={() => setOpen(false)} />}
        </div>
        <InstallButton />
        <ThemeToggle className={`${iconBtn} hidden sm:grid`} labels={{ toLight: "Light", toDark: "Dark" }} />
        <label className="relative hidden sm:block">
          <span className="sr-only">Langue</span>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as StaffLang)}
            className="h-10 cursor-pointer appearance-none rounded-[10px] border border-s-line bg-s-surface ps-3 pe-8 text-[13px] font-medium tracking-[0.08em] text-s-ink hover:border-s-line-strong"
          >
            <option value="fr">FR</option>
            <option value="en">EN</option>
            <option value="ar">ع</option>
          </select>
          <Icon name="expand_more" size={16} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-s-ink-3" />
        </label>
        <button type="button" onClick={logout} aria-label="Logout" className={iconBtn}>
          <Icon name="logout" size={20} />
        </button>
      </div>
    </header>
  );
}

/** Gentle nudge towards Pro: the trial is about to end, or the restaurant is close to a limit that Pro does not have. Hidden on the subscription page, once per session. */
function UpgradeBanner() {
  const { sub } = useAdmin();
  const { t } = useAdminT();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      setHidden(sessionStorage.getItem("naklo_upgrade_hidden") === "1" || window.location.pathname.startsWith("/subscription"));
    } catch {
      setHidden(false);
    }
  }, []);
  if (!sub || hidden || sub.state !== "ACTIVE" || !sub.plan) return null;
  const near = (used: number | undefined, max: number | undefined) => !!max && max > 0 && used !== undefined && used >= Math.ceil(max * 0.8);
  const trialEnding = !!sub.isTrial && sub.daysLeft !== null && sub.daysLeft <= 10;
  const limited = (sub.plan.maxTables ?? 0) > 0 || (sub.plan.maxWaiters ?? 0) > 0;
  const closeToLimit = !sub.isTrial && limited && (near(sub.tables, sub.plan.maxTables) || near(sub.waiters, sub.plan.maxWaiters));
  if (!trialEnding && !closeToLimit) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-s-line bg-s-accent-soft px-4 py-2.5 text-[13px] text-s-ink md:px-8">
      <Icon name="workspace_premium" size={18} className="text-s-accent" />
      <span className="flex-1">
        <b className="font-medium">{trialEnding ? t("trialBannerTitle", { n: sub.daysLeft ?? 0 }) : t("upgradeNudgeTitle")}</b>
        {" — "}
        {trialEnding ? t("trialBannerBody") : t("upgradeNudgeBody")}
      </span>
      <Link href="/subscription" className="rounded-[8px] bg-s-accent px-3 py-1 font-medium text-s-on-accent hover:opacity-90">
        {trialEnding ? t("seePlans") : t("upgradeToPro")}
      </Link>
      <button
        type="button"
        aria-label={t("close")}
        onClick={() => {
          try {
            sessionStorage.setItem("naklo_upgrade_hidden", "1");
          } catch {}
          setHidden(true);
        }}
        className="grid h-8 w-8 place-items-center rounded-[8px] hover:bg-s-hover"
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}

function SubBanner() {
  const { sub } = useAdmin();
  const { t } = useAdminT();
  if (!sub || sub.state === "ACTIVE") return null;
  const blocked = sub.state === "EXPIRED" || sub.state === "SUSPENDED" || sub.state === "PAUSED";
  return (
    <div className={`flex flex-wrap items-center gap-3 border-b px-4 py-2.5 text-[13px] md:px-8 ${blocked ? "border-s-danger/40 bg-s-danger-soft text-s-danger" : "border-s-line bg-s-accent-soft text-s-ink"}`}>
      <Icon name={blocked ? "block" : "schedule"} size={18} />
      <span className="flex-1">{sub.state === "PAUSED" ? t("pausedBody", { n: sub.daysLeft ?? 0 }) : blocked ? t("lockedBody") : t("graceBanner", { n: sub.graceDaysLeft ?? 0 })}</span>
      <Link href="/subscription" className="rounded-[8px] border border-current px-3 py-1 font-medium hover:opacity-80">
        {t("renew")}
      </Link>
    </div>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const { dir } = useAdminT();
  const [restaurant, setRestaurant] = useState<AdminRestaurant | null>(null);
  const [sub, setSub] = useState<SubInfo | null>(null);
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();

  const reload = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([
        fetch("/api/admin/settings", { cache: "no-store" }),
        fetch("/api/admin/subscription", { cache: "no-store" }),
      ]);
      if (r.ok) setRestaurant((await r.json()).restaurant);
      if (s.ok) setSub(await s.json());
    } catch {}
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => setDrawer(false), [pathname]);

  return (
    <AdminCtx.Provider value={{ restaurant, sub, reload }}>
      <AlertsProvider role="OWNER">
        <div dir={dir} className="staff flex min-h-dvh">
          <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 border-e border-s-line bg-s-bg lg:block print:hidden">
            <Sidebar />
          </aside>

          {drawer && (
            <div className="fixed inset-0 z-[60] lg:hidden">
              <div className="g-fade-in absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} aria-hidden="true" />
              <div className="g-fade-in absolute inset-y-0 start-0 w-[280px] border-e border-s-line bg-s-bg">
                <Sidebar onNavigate={() => setDrawer(false)} />
              </div>
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="print:hidden">
              <TopBar onMenu={() => setDrawer(true)} />
              <ConnectionBanner />
            <SubBanner />
            <UpgradeBanner />
            </div>
            <main key={pathname} className="page-in flex-1 px-4 pb-16 pt-6 md:px-8 md:pt-8">{children}</main>
          </div>
        </div>
      </AlertsProvider>
    </AdminCtx.Provider>
  );
}

/** Standard page header: serif title, optional subtitle and actions */
export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-dish text-[40px] leading-none text-balance md:text-[46px]">
          <Kw text={title} />
        </h1>
        {sub && <p className="mt-2 text-[14px] text-s-ink-3">{sub}</p>}
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Bordered section card with optional title */
export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`a-rise rounded-[16px] border border-s-line bg-s-surface ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-s-line px-5 py-3.5">
          <h2 className="s-label text-s-ink-2">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
