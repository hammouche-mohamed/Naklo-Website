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
import { AlertsProvider, notificationHref, useAlerts, type StaffNotification } from "@/lib/staff/alerts";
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
  cashierCode?: string | null;
  accessTemp?: boolean; // the management password / codes were made by the platform team
  passwordTemp?: boolean; // the sign-in password was made by the platform team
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
  /** the restaurant could not be read (so a screen waiting for it must not stay on a loading skeleton) */
  failed: boolean;
}
const AdminCtx = createContext<Ctx>({ restaurant: null, sub: null, reload: async () => {}, failed: false });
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
      { href: "/packs", icon: "redeem", key: "packNav" },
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
      { href: "/logins", icon: "devices", key: "loginsNav" },
      { href: "/support", icon: "support_agent", key: "supportNav" },
      { href: "/staff", icon: "badge", key: "team" },
      { href: "/subscription", icon: "workspace_premium", key: "subscription" },
      { href: "/settings", icon: "tune", key: "settings" },
    ],
  },
];

function Sidebar({ onNavigate, supportUnread = 0 }: { onNavigate?: () => void; supportUnread?: number }) {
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
                const badge = n.href === "/support" && supportUnread > 0 ? supportUnread : 0;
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
                      <span className="min-w-0 flex-1 truncate">{t(n.key)}</span>
                      {badge > 0 && (
                        <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-s-accent px-1.5 text-[11px] font-semibold text-s-on-accent">
                          {badge > 99 ? "99+" : badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex flex-wrap items-center gap-2 border-t border-s-line p-3 sm:hidden">
        <Link href="/select-role" onClick={onNavigate} aria-label={t("switchRole")} title={t("switchRole")} className="grid h-10 w-10 place-items-center rounded-[10px] border border-s-line text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
          <Icon name="swap_horiz" size={20} />
        </Link>
        <LangSelect />
        <ThemeToggle className="grid h-10 w-10 place-items-center rounded-[10px] border border-s-line text-s-ink-3 hover:bg-s-hover hover:text-s-ink" labels={{ toLight: "Light", toDark: "Dark" }} />
        <InstallButton showLabel />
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

function Notifications({ onClose, onSelect }: { onClose: () => void; onSelect: (n: StaffNotification) => void }) {
  const { t, time } = useAdminT();
  const { notifications, markRead, unread, remove, clearAll } = useAlerts();
  const confirm = useConfirm();
  // opening the list reads everything (the number disappears); what was new stays marked with a dot until you close it
  const [fresh] = useState(() => new Set(notifications.filter((n) => !n.read).map((n) => n.id)));
  useEffect(() => {
    if (unread > 0) markRead();
  }, [unread, markRead]);
  return (
    <div className="g-rise absolute end-0 top-12 z-50 w-[380px] max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:w-auto overflow-hidden rounded-[14px] border border-s-line bg-s-raised shadow-[0_20px_50px_-20px_rgb(0_0_0/0.5)]">
      <div className="flex items-center justify-between border-b border-s-line px-4 py-3">
        <p className="text-[14px] font-medium">{t("notifications")}</p>
        {notifications.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              if (await confirm({ title: t("clearNotifsTitle"), body: t("clearNotifsBody"), confirmLabel: t("clearNotifs"), danger: true })) clearAll();
            }}
            className="-my-3 py-3 text-[12px] text-s-accent hover:underline"
          >
            {t("clearNotifs")}
          </button>
        )}
      </div>
      <ul className="max-h-[60vh] divide-y divide-s-line overflow-y-auto" style={{ overscrollBehavior: "contain" }}>
        {notifications.length === 0 && <li className="px-4 py-8 text-center text-[13px] text-s-ink-3">{t("noNotifications")}</li>}
        {notifications.slice(0, 30).map((n) => (
          <li key={n.id} className="group relative">
            <button type="button" onClick={() => onSelect(n)} className="flex w-full gap-3 py-3 ps-4 pe-11 text-start hover:bg-s-hover">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${fresh.has(n.id) ? "bg-s-accent" : "bg-transparent"}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-3">
                  <span className={`truncate text-[13px] ${n.read ? "text-s-ink-2" : "font-medium"}`}>{n.title}</span>
                  <span className="tabular shrink-0 text-[11px] text-s-ink-3">{time(n.createdAt)}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 block text-[12px] text-s-ink-3">{n.description}</span>
              </span>
            </button>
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

function TopBar() {
  const router = useRouter();
  const { t, lang, setLang, time } = useAdminT();
  const { unread } = useAlerts();
  const [open, setOpen] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<StaffNotification | null>(null);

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
          {open && (
            <Notifications
              onClose={() => setOpen(false)}
              onSelect={(n) => {
                setOpen(false);
                setSelectedNotif(n);
              }}
            />
          )}
        </div>
        {selectedNotif && (() => {
          const href = notificationHref(selectedNotif, "OWNER");
          return (
            <div className="fixed inset-0 z-[95] grid place-items-center p-4" role="dialog" aria-modal="true">
              <div className="g-fade-in absolute inset-0 bg-black/60" onClick={() => setSelectedNotif(null)} aria-hidden="true" />
              <div className="g-rise relative w-full max-w-[28rem] rounded-[16px] border border-s-line bg-s-surface p-6 shadow-xl">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-dish text-[26px] leading-tight">{selectedNotif.title}</h2>
                    <p className="tabular mt-1 text-[12px] text-s-ink-3">{time(selectedNotif.createdAt)}</p>
                  </div>
                  <button type="button" onClick={() => setSelectedNotif(null)} aria-label={t("close")} className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] hover:bg-s-hover">
                    <Icon name="close" size={18} />
                  </button>
                </div>
                <p className="mt-4 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-s-ink-2">{selectedNotif.description}</p>
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                  <button type="button" onClick={() => setSelectedNotif(null)} className="rounded-[10px] border border-s-line px-4 py-2 text-[14px] text-s-ink-2 hover:bg-s-hover">
                    {t("close")}
                  </button>
                  {href && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNotif(null);
                        router.push(href);
                      }}
                      className="rounded-[10px] bg-s-accent px-4 py-2 text-[14px] font-medium text-s-on-accent hover:opacity-90"
                    >
                      {lang === "ar" ? "فتح الصفحة" : lang === "en" ? "Open page" : "Ouvrir la page"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
        <span className="hidden sm:contents">
          <InstallButton />
        </span>
        <ThemeToggle className={iconBtn} labels={{ toLight: "Light", toDark: "Dark" }} />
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
const TEMP_TXT = {
  fr: { title: "Vos accès sont provisoires", body: "Ils ont été créés par l'équipe Naklo et circulent peut-être encore dans des messages. Choisissez les vôtres maintenant :", pw: "Mot de passe de connexion", admin: "Mot de passe de gestion et codes de l'équipe" },
  en: { title: "Your access is temporary", body: "It was made by the Naklo team and may still be in messages. Choose your own now:", pw: "Sign-in password", admin: "Management password and team codes" },
  ar: { title: "بيانات دخولك مؤقتة", body: "أنشأها فريق Naklo وقد تكون ما زالت في الرسائل. اختر بياناتك الخاصة الآن:", pw: "كلمة مرور الدخول", admin: "كلمة مرور الإدارة ورموز الفريق" },
} as const;

/** Shown on every page until the owner has changed what the Naklo team made for them (sign-in password, management password). */
function TempAccessBanner() {
  const { restaurant } = useAdmin();
  const { lang } = useAdminT();
  if (!restaurant || (!restaurant.passwordTemp && !restaurant.accessTemp)) return null;
  const x = TEMP_TXT[lang];
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-s-danger/40 bg-s-danger-soft px-4 py-3 text-[13px] text-s-ink md:px-8">
      <Icon name="key" size={20} className="text-s-danger" />
      <span className="min-w-0 flex-1">
        <b className="font-medium">{x.title}.</b> {x.body}
      </span>
      <span className="flex flex-wrap gap-2">
        {restaurant.passwordTemp && (
          <Link href="/settings#account" className="rounded-[8px] bg-s-danger px-3 py-1.5 font-medium text-white hover:opacity-90">
            {x.pw}
          </Link>
        )}
        {restaurant.accessTemp && (
          <Link href="/staff" className="rounded-[8px] bg-s-danger px-3 py-1.5 font-medium text-white hover:opacity-90">
            {x.admin}
          </Link>
        )}
      </span>
    </div>
  );
}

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
  const closeToLimit = limited && (near(sub.tables, sub.plan.maxTables) || near(sub.waiters, sub.plan.maxWaiters));
  if (!trialEnding && !closeToLimit) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-s-line bg-s-accent-soft px-4 py-2.5 text-[13px] text-s-ink md:px-8">
      <Icon name="workspace_premium" size={18} className="text-s-accent" />
      <span className="flex-1">
        <b className="font-medium">{trialEnding ? t("trialBannerTitle", { n: sub.daysLeft ?? 0 }) : t("upgradeNudgeTitle")}</b>
        {"  -  "}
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

/**
 * Renewal reminders (owner pages only; kitchen and waiter screens never see them):
 *  - last 7 days: an e-mail (reminders) and a closable notice, shown once a day when the owner opens a page
 *  - the 5 grace days: a red banner that stays, and a popup in the middle of the screen; closing it only delays it by 30 minutes
 */
const RENEW_WINDOW = 7;
const POPUP_DELAY_MS = 30 * 60_000;
const POPUP_KEY = "naklo_renew_popup_closed";

function SubBanner() {
  const { sub } = useAdmin();
  const { t } = useAdminT();
  if (!sub || sub.state === "ACTIVE") return null;
  const blocked = sub.state === "EXPIRED" || sub.state === "SUSPENDED" || sub.state === "PAUSED";
  const grace = sub.state === "GRACE_PERIOD";
  const last = grace && (sub.graceDaysLeft ?? 0) <= 1;
  return (
    <div className={`flex flex-wrap items-center gap-3 border-b px-4 py-2.5 text-[13px] md:px-8 ${blocked || grace ? "border-s-danger/40 bg-s-danger-soft text-s-danger" : "border-s-line bg-s-accent-soft text-s-ink"} ${grace ? "font-medium" : ""}`}>
      <Icon name={blocked || grace ? "warning" : "schedule"} size={18} />
      <span className="flex-1">{sub.state === "PAUSED" ? t("pausedBody", { n: sub.daysLeft ?? 0 }) : blocked ? t("lockedBody") : last ? t("graceLastBanner") : t("graceBanner", { n: sub.graceDaysLeft ?? 0 })}</span>
      <Link href="/subscription" className="rounded-[8px] border border-current px-3 py-1 font-medium hover:opacity-80">
        {t("renew")}
      </Link>
    </div>
  );
}

/** Last 7 days of a paid plan: one closable notice per day, when a page opens. */
function RenewNotice() {
  const { sub } = useAdmin();
  const { t } = useAdminT();
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  const days = sub?.state === "ACTIVE" && !sub.isTrial && sub.daysLeft != null && sub.daysLeft > 0 && sub.daysLeft <= RENEW_WINDOW ? sub.daysLeft : null;

  useEffect(() => {
    if (days === null || pathname.startsWith("/subscription")) return;
    try {
      if (localStorage.getItem("naklo_renew_notice") === `${days}`) return; // already shown today (the day count changes every day)
    } catch {}
    const id = setTimeout(() => setShow(true), 1000);
    return () => clearTimeout(id);
  }, [days, pathname]);

  if (!show || days === null) return null;
  const close = () => {
    try {
      localStorage.setItem("naklo_renew_notice", `${days}`);
    } catch {}
    setShow(false);
  };
  return (
    <div role="status" className="fixed end-4 top-4 z-[70] flex w-[min(24rem,calc(100vw-2rem))] items-start gap-3 rounded-[14px] border border-s-line bg-s-surface p-4 shadow-xl print:hidden">
      <Icon name="schedule" size={20} className="mt-0.5 shrink-0 text-s-accent" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-snug text-s-ink">{t("renewSoonBanner", { n: days })}</p>
        <Link href="/subscription" onClick={close} className="mt-2 inline-block rounded-[8px] bg-s-accent px-3 py-1.5 text-[13px] font-medium text-s-on-accent hover:opacity-90">
          {t("renew")}
        </Link>
      </div>
      <button type="button" aria-label={t("close")} onClick={close} className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] hover:bg-s-hover">
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}

/** The 5 grace days: a popup in the middle of the screen. "Later" only hides it for 30 minutes. */
function RenewalPopup() {
  const { sub } = useAdmin();
  const { t } = useAdminT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const graceDays = sub?.state === "GRACE_PERIOD" ? sub.graceDaysLeft ?? 0 : null;
  const onPay = pathname.startsWith("/subscription");

  useEffect(() => {
    if (graceDays === null || onPay) {
      setOpen(false);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    // show it now, or 30 minutes after it was last closed (also across page loads), and keep coming back
    const schedule = () => {
      let closedAt = 0;
      try {
        closedAt = Number(localStorage.getItem(POPUP_KEY) || 0);
      } catch {}
      const wait = Math.max(1200, closedAt + POPUP_DELAY_MS - Date.now());
      timer = setTimeout(() => setOpen(true), wait);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [graceDays, onPay, open]);

  if (!open || graceDays === null) return null;
  const close = () => {
    try {
      localStorage.setItem(POPUP_KEY, String(Date.now()));
    } catch {}
    setOpen(false);
  };
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center p-4 print:hidden" role="dialog" aria-modal="true" aria-labelledby="renew-popup-title">
      <div className="g-fade-in absolute inset-0 bg-black/60" aria-hidden="true" />
      <div className="relative w-full max-w-[26rem] rounded-[16px] border border-s-danger/40 bg-s-surface p-6 shadow-xl">
        <div className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-s-danger-soft text-s-danger">
          <Icon name="warning" size={24} />
        </div>
        <h2 id="renew-popup-title" className="font-dish text-[26px] leading-tight">
          {t("renewPopupTitle")}
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-s-ink-2">{graceDays <= 1 ? t("renewPopupLast") : t("renewPopupGrace", { n: graceDays })}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={close} className="rounded-[10px] px-4 py-2.5 text-[14px] text-s-ink-2 hover:bg-s-hover">
            {t("renewPopupLater")}
          </button>
          <Link href="/subscription" onClick={close} className="rounded-[10px] bg-s-accent px-5 py-2.5 text-[14px] font-medium text-s-on-accent hover:opacity-90">
            {t("renew")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const { dir, t } = useAdminT();
  const [restaurant, setRestaurant] = useState<AdminRestaurant | null>(null);
  const [sub, setSub] = useState<SubInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [supportUnread, setSupportUnread] = useState(0);
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    const checkSupport = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/admin/support", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => alive && d && typeof d.unread === "number" && setSupportUnread(d.unread))
        .catch(() => {});
    };
    checkSupport();
    const id = setInterval(checkSupport, 15_000);
    document.addEventListener("visibilitychange", checkSupport);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", checkSupport);
    };
  }, [pathname]);

  const reload = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([
        fetch("/api/admin/settings", { cache: "no-store" }),
        fetch("/api/admin/subscription", { cache: "no-store" }),
      ]);
      if (r.ok) {
        setRestaurant((await r.json()).restaurant);
        setFailed(false);
      } else setFailed(true);
      if (s.ok) setSub(await s.json());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // keep the days left true on a page that stays open for hours: refresh every 10 minutes and whenever the owner comes back to the tab
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === "visible" && reload(), 10 * 60_000);
    const onVisible = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);

  useEffect(() => setDrawer(false), [pathname]);

  useEffect(() => {
    if (!drawer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawer(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawer]);

  return (
    <AdminCtx.Provider value={{ restaurant, sub, reload, failed }}>
      <AlertsProvider role="OWNER">
        <div dir={dir} className="staff flex min-h-dvh">
          <aside className="sticky top-0 h-dvh w-14 shrink-0 border-e border-s-line bg-s-bg print:hidden lg:w-[260px]">
            <div className="flex h-full flex-col items-center gap-2 py-3 lg:hidden">
              <Link href="/dashboard" aria-label={t("dashboard")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
                <img src="/brand/naklo-icon.png" alt="" width={30} height={27} className="block" />
              </Link>
              <button
                type="button"
                onClick={() => setDrawer(true)}
                aria-label={t("openMenu")}
                aria-expanded={drawer}
                aria-controls="admin-mobile-nav"
                className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
              >
                <span aria-hidden="true" className="flex flex-col gap-[3px]">
                  <span className="h-1 w-1 rounded-full bg-current" />
                  <span className="h-1 w-1 rounded-full bg-current" />
                  <span className="h-1 w-1 rounded-full bg-current" />
                </span>
              </button>
            </div>
            <div className="hidden h-full lg:block">
              <Sidebar supportUnread={supportUnread} />
            </div>
          </aside>

          {drawer && (
            <div className="fixed inset-0 z-[60] lg:hidden">
              <div className="g-fade-in absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} aria-hidden="true" />
              <div id="admin-mobile-nav" role="dialog" aria-modal="true" aria-label={t("openMenu")} className="g-fade-in absolute inset-y-0 start-0 w-[280px] border-e border-s-line bg-s-bg">
                <button type="button" onClick={() => setDrawer(false)} aria-label={t("close")} className="absolute end-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                  <Icon name="close" size={20} />
                </button>
                <Sidebar onNavigate={() => setDrawer(false)} supportUnread={supportUnread} />
              </div>
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="print:hidden">
              <TopBar />
              <ConnectionBanner />
            <TempAccessBanner />
            <SubBanner />
            <UpgradeBanner />
            </div>
            <RenewNotice />
            <RenewalPopup />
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
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>a]:grow max-sm:[&>a]:justify-center max-sm:[&>button]:grow">{actions}</div>}
    </div>
  );
}

/** Bordered section card with optional title */
export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`a-rise min-w-0 rounded-[16px] border border-s-line bg-s-surface ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-s-line px-5 py-3.5">
          <h2 className="s-label text-s-ink-2">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
