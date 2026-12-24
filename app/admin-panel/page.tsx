"use client";

import { LogoFull } from "@/components/shared/Logo";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { StatTile } from "@/components/admin/charts";
import { Drawer, Empty, Icon, LoadFailed, SButton, Tabs, useStaffToast } from "@/components/staff/ui";
import { useConfirm, useGuardedClose, type ConfirmOptions } from "@/lib/confirm";
import DashboardTab from "@/components/admin-panel/DashboardTab";
import PlatformSettingsTab from "@/components/admin-panel/PlatformSettingsTab";
import MessagesTab from "@/components/admin-panel/MessagesTab";
import ErrorsTab from "@/components/admin-panel/ErrorsTab";
import BackupsTab from "@/components/admin-panel/BackupsTab";
import MoneyTab from "@/components/admin-panel/MoneyTab";
import JournalTab from "@/components/admin-panel/JournalTab";
import TrafficTab from "@/components/admin-panel/TrafficTab";
import SecurityTab from "@/components/admin-panel/SecurityTab";
import BlockTab from "@/components/admin-panel/BlockTab";
import QrIssueTab from "@/components/admin-panel/QrIssueTab";
import AssistantsTab from "@/components/admin-panel/AssistantsTab";
import PlatformAccount from "@/components/admin-panel/PlatformAccount";
import type { Perm } from "@/lib/platformPerms";
import AddressRequestsCard from "@/components/admin-panel/AddressRequestsCard";
import RestaurantAddressBox from "@/components/admin-panel/RestaurantAddressBox";

/* Platform admin (you): every restaurant, every payment, every plan. French UI. */

type State = "ACTIVE" | "GRACE_PERIOD" | "EXPIRED" | "SUSPENDED" | "PAUSED";
interface Restaurant {
  id: string;
  name: string;
  slug: string;
  slugChosenAt?: string | null;
  slugReleaseAt?: string | null;
  slugReleasedAt?: string | null;
  plan: string;
  planName: string;
  active: boolean;
  createdAt: string;
  owner: { name: string; email: string } | null;
  isTrial?: boolean;
  billingEmail?: string | null;
  tables: number;
  orders: number;
  lastOrderAt: string | null;
  sub: { state: State; endDate: string | null; daysLeft: number | null; graceDaysLeft: number | null };
}
interface Plan {
  id: string;
  name: string;
  description?: string | null;
  popular: boolean;
  maxTables: number; // 0 = unlimited
  maxWaiters: number; // 0 = unlimited
  priceDzd: number; // what restaurants pay per month
  listPriceDzd: number | null; // the "normal" price shown crossed out, when there is a promo
  features: string[];
  tags: string[];
}
interface Invoice {
  id: string;
  amount: number;
  planId: string;
  billingCycle: string;
  status: string;
  createdAt: string;
  paymentMethod?: string | null;
  reference?: string | null;
  restaurant: { name: string; slug: string };
}
interface Overview {
  stats: { restaurants: number; active: number; grace: number; blocked: number; mrr: number; pending: number; ordersToday: number; gmvToday: number };
  restaurants: Restaurant[];
  plans: Plan[];
  invoices: Invoice[];
}
type Tab = "dashboard" | "restaurants" | "payments" | "traffic" | "journal" | "security" | "blocked" | "qr" | "plans" | "messages" | "errors" | "backups" | "settings" | "team" | "account";

const TAB_ICONS: Record<Tab, string> = {
  dashboard: "space_dashboard",
  restaurants: "storefront",
  payments: "payments",
  traffic: "monitoring",
  journal: "history",
  security: "verified_user",
  blocked: "block",
  qr: "qr_code_2",
  plans: "redeem",
  messages: "support_agent",
  errors: "error",
  backups: "backup",
  settings: "tune",
  team: "groups",
  account: "person",
};

const da = (n: number) => `${new Intl.NumberFormat("fr-DZ", { numberingSystem: "latn" }).format(n)} DA`;
const day = (iso: string | null) => (iso ? new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", year: "numeric", numberingSystem: "latn" }).format(new Date(iso)) : " - ");
const STATE: Record<State, { label: string; cls: string }> = {
  ACTIVE: { label: "Actif", cls: "text-s-free" },
  GRACE_PERIOD: { label: "Grâce", cls: "text-s-busy" },
  EXPIRED: { label: "Expiré", cls: "text-s-danger" },
  SUSPENDED: { label: "Suspendu", cls: "text-s-danger" },
  PAUSED: { label: "En pause", cls: "text-s-ink-3" },
};
const CYCLE: Record<string, string> = { monthly: "Mensuel", semi: "6 mois", yearly: "Annuel" };
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

function Credentials({ c, onCopy }: { c: Record<string, string | null | undefined>; onCopy: () => void }) {
  const text = Object.entries(c)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  return (
    <div className="rounded-[12px] border border-s-accent/40 bg-s-accent-soft p-4">
      <p className="text-[13px] text-s-ink-2">À transmettre au restaurant  -  affiché une seule fois.</p>
      <pre className="tabular mt-3 whitespace-pre-wrap break-all text-[14px] text-s-ink">{text}</pre>
      <SButton
        size="sm"
        className="mt-3"
        onClick={async () => {
          await navigator.clipboard.writeText(text).catch(() => {});
          onCopy();
        }}
      >
        <Icon name="content_copy" size={16} />
        Copier
      </SButton>
    </div>
  );
}

export default function PlatformAdminPage() {
  const router = useRouter();
  const toast = useStaffToast();
  const [data, setData] = useState<Overview | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  // who is here and what they may do (an assistant only gets what the super admin ticked; the APIs check it again)
  const [me, setMe] = useState<{ role: string; email: string; permissions: Perm[]; passwordTemp: boolean } | null>(null);
  const loadMe = useCallback(() => fetch("/api/admin-panel/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setMe(d)).catch(() => {}), []);
  useEffect(() => {
    loadMe();
  }, [loadMe]);
  const isSuper = me?.role === "SUPER_ADMIN";
  const can = (p: Perm) => !!me?.permissions.includes(p);
  // the first section this person may open (an assistant does not start on the money dashboard)
  useEffect(() => {
    if (!me || me.role === "SUPER_ADMIN") return;
    const mine: [Tab, Perm | null][] = [["dashboard", "money"], ["restaurants", "restaurants"], ["payments", "money"], ["traffic", "traffic"], ["journal", "logs"], ["security", "security"], ["blocked", "blocking"], ["qr", "qr"], ["messages", "support"], ["errors", "errors"], ["account", null]];
    const ok = (t: Tab) => mine.some(([x, p]) => x === t && (p === null || me.permissions.includes(p)));
    if (!ok(tab)) setTab((me.passwordTemp ? "account" : mine.find(([, p]) => p === null || me.permissions.includes(p))?.[0]) ?? "account");
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  const [backupWarn, setBackupWarn] = useState<{ ageDays: number | null; warn: number } | null>(null); // the newest backup is too old
  const [sec, setSec] = useState({ open: 0, critical: 0, high: 0 });
  useEffect(() => {
    if (!can("security")) return;
    const load = () =>
      fetch("/api/admin-panel/security?summary=1", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.counts && setSec(d.counts))
        .catch(() => {});
    load();
    const poll = () => document.visibilityState === "visible" && load();
    const id = setInterval(poll, 60_000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<"all" | State>("all");
  const [open, setOpen] = useState<Restaurant | null>(null);
  const [creating, setCreating] = useState(false);
  const [newR, setNewR] = useState({ name: "", ownerName: "", ownerEmail: "", planId: "", trialDays: "14" });
  const [creds, setCreds] = useState<Record<string, string | null> | null>(null);
  const [planEdit, setPlanEdit] = useState<Plan | "new" | null>(null);
  const [pf, setPf] = useState({ name: "", description: "", normalPrice: "", promoPrice: "", maxTables: "10", maxWaiters: "2", features: "", tags: "", popular: false });
  const [del, setDel] = useState<Restaurant | null>(null);
  const [delText, setDelText] = useState("");
  const [pfInitial, setPfInitial] = useState("");
  const [busy, setBusy] = useState(false);
  const [kits, setKits] = useState(0);
  // restaurants that moved to a plan with more tables: kits to make (shown on the QR codes tab, checked every minute)
  useEffect(() => {
    if (!can("qr")) return;
    const check = () => fetch("/api/admin-panel/kits", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setKits(d.open)).catch(() => {});
    check();
    const poll = () => document.visibilityState === "visible" && check();
    const id = setInterval(poll, 60_000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const [recentErrors, setRecentErrors] = useState(0);
  interface Limits {
    plan: { id: string; name: string; maxTables: number; maxWaiters: number } | null;
    extraTables: number;
    extraWaiters: number;
    effective: { tables: number; waiters: number };
    usage: { tables: number; waiters: number };
  }
  const [limits, setLimits] = useState<Limits | null>(null);
  const [extraT, setExtraT] = useState("0");
  const [extraW, setExtraW] = useState("0");
  const [access, setAccess] = useState<{ ownerEmail: string | null; staff: { id: string; name: string; active: boolean }[] } | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [contact, setContact] = useState({ billingEmail: "", trialDays: "" });

  // a reminder on every tab when the newest backup is too old (re-checked when the tab changes, so it clears after a backup)
  useEffect(() => {
    fetch("/api/admin-panel/backups", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setBackupWarn(d?.health?.overdue ? { ageDays: d.health.ageDays, warn: d.health.warn } : null))
      .catch(() => {});
  }, [tab]);

  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin-panel/overview", { cache: "no-store" });
      if (r.status === 401) return router.replace("/login?expired=1");
      if (r.ok) {
        const d: Overview = await r.json();
        setData(d);
        setFailed(false);
        setOpen((o) => (o ? d.restaurants.find((x) => x.id === o.id) ?? null : null));
      } else setFailed(true);
    } catch {
      setFailed(true);
    }
  }, [router]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (can("support")) fetch("/api/admin-panel/support", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setUnreadMsgs(d.unread)).catch(() => {});
    if (can("errors")) fetch("/api/admin-panel/errors", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setRecentErrors(d.recent)).catch(() => {});
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirm = useConfirm();
  useEffect(() => {
    setAccess(null);
    setNewEmail("");
    if (!open) return;
    setLimits(null);
    fetch(`/api/admin-panel/restaurants/${open.id}/limits`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Limits | null) => {
        if (!d) return;
        setLimits(d);
        setExtraT(String(d.extraTables));
        setExtraW(String(d.extraWaiters));
      })
      .catch(() => {});
    fetch(`/api/admin-panel/restaurants/${open.id}/access`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setAccess(d))
      .catch(() => {});
  }, [open?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open) setContact({ billingEmail: open.billingEmail ?? "", trialDays: "" });
  }, [open?.id, open?.billingEmail]); // eslint-disable-line react-hooks/exhaustive-deps
  const newBlank = useMemo(() => JSON.stringify({ name: "", ownerName: "", ownerEmail: "", planId: data?.plans[0]?.id ?? "", trialDays: "14" }), [data]);
  const closeCreate = useGuardedClose(creating && !creds && JSON.stringify(newR) !== newBlank, () => { setCreating(false); setCreds(null); });
  const closePlan = useGuardedClose(planEdit !== null && JSON.stringify(pf) !== pfInitial, () => setPlanEdit(null));
  /** Every change goes through here: ask first (deletes ask for themselves), then send. */
  const call = async (url: string, method: string, body?: unknown, ask?: ConfirmOptions | false) => {
    if (ask !== false && (ask || method !== "DELETE")) {
      const ok = await confirm(ask ?? { title: method === "POST" ? "Confirmer l'ajout ?" : "Enregistrer les modifications ?", body: "Elles seront appliquées tout de suite.", confirmLabel: method === "POST" ? "Ajouter" : "Enregistrer" });
      if (!ok) return null;
    }
    setBusy(true);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Échec");
      await load();
      return json;
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Échec", "error");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.restaurants ?? []).filter(
      (r) =>
        (stateFilter === "all" || r.sub.state === stateFilter) &&
        (!q || [r.name, r.slug, r.owner?.email, r.owner?.name].join(" ").toLowerCase().includes(q))
    );
  }, [data, query, stateFilter]);
  const pending = (data?.invoices ?? []).filter((i) => i.status === "pending");
  const planName = (id: string) => data?.plans.find((p) => p.id === id)?.name ?? id;

  const openPlan = (p: Plan | "new") => {
    const next =
      p === "new"
        ? { name: "", description: "", normalPrice: "", promoPrice: "", maxTables: "10", maxWaiters: "2", features: "", tags: "", popular: false }
        : {
            name: p.name,
            description: p.description ?? "",
            normalPrice: String(p.listPriceDzd ?? p.priceDzd),
            promoPrice: p.listPriceDzd ? String(p.priceDzd) : "",
            maxTables: String(p.maxTables),
            maxWaiters: String(p.maxWaiters),
            features: p.features.join("\n"),
            tags: p.tags.join(", "),
            popular: p.popular,
          };
    setPf(next);
    setPfInitial(JSON.stringify(next));
    setPlanEdit(p);
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  };

  const navItems: { value: Tab; label: string; count?: number; ok: boolean }[] = data
    ? ([
        { value: "dashboard", label: "Tableau de bord", ok: can("money") },
        { value: "restaurants", label: "Restaurants", count: data.restaurants.length, ok: can("restaurants") },
        { value: "payments", label: "Argent", count: pending.length || undefined, ok: can("money") },
        { value: "traffic", label: "Trafic", ok: can("traffic") },
        { value: "journal", label: "Journal", ok: can("logs") },
        { value: "security", label: "Sécurité", count: sec.open || undefined, ok: can("security") },
        { value: "blocked", label: "Blocage", ok: can("blocking") },
        { value: "qr", label: "QR codes", count: kits || undefined, ok: can("qr") },
        { value: "plans", label: "Offres", count: data.plans.length, ok: isSuper },
        { value: "messages", label: "Messages", count: unreadMsgs || undefined, ok: can("support") },
        { value: "errors", label: "Erreurs", count: recentErrors || undefined, ok: can("errors") },
        { value: "backups", label: "Sauvegardes", ok: isSuper },
        { value: "settings", label: "Réglages", ok: isSuper },
        { value: "team", label: "Assistants", ok: isSuper },
        { value: "account", label: "Mon compte", count: me?.passwordTemp ? 1 : undefined, ok: true },
      ] as { value: Tab; label: string; count?: number; ok: boolean }[]).filter((option) => option.ok)
    : [];

  return (
    <div className="staff flex min-h-dvh w-full">
      {/* Desktop full-height sidebar anchored at the top-left */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[260px] lg:shrink-0 lg:flex-col lg:border-e lg:border-s-line lg:bg-s-surface">
        <div className="flex shrink-0 flex-col items-start gap-1.5 border-b border-s-line px-5 py-4">
          <LogoFull height={36} taglineFromSm />
          <span className="s-label text-[10px] text-s-ink-3">Plateforme</span>
        </div>
        <nav aria-label="Sections" className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="flex flex-col gap-0.5">
            {navItems.map(({ value, label, count }) => {
              const active = tab === value;
              return (
                <li key={value}>
                  <button
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setTab(value)}
                    className={`flex min-h-10 w-full items-center gap-3 rounded-[10px] border px-3 text-start text-[14px] transition-colors ${
                      active
                        ? "border-s-accent/30 bg-s-accent-soft font-medium text-s-accent"
                        : "border-transparent text-s-ink-2 hover:bg-s-hover hover:text-s-ink"
                    }`}
                  >
                    <Icon name={TAB_ICONS[value]} size={18} fill={active} className="shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    {typeof count === "number" && (
                      <span className={`tabular rounded-full px-1.5 py-0.5 text-[11px] ${active ? "bg-s-bg/60 text-s-accent" : "bg-s-raised text-s-ink-3"}`}>
                        {count}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center justify-between border-t border-s-line px-4 py-3">
          <ThemeToggle className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink" labels={{ toLight: "Mode clair", toDark: "Mode sombre" }} />
          <button type="button" onClick={logout} className="inline-flex h-10 items-center gap-2 rounded-[10px] px-3 text-[13px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
            <Icon name="logout" size={18} />
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-s-line bg-s-bg/90 backdrop-blur-xl lg:hidden">
          <div className="flex h-16 items-center gap-3 px-4 md:px-6">
            <LogoFull height={38} taglineFromSm />
            <span className="s-label text-s-ink-3">Plateforme</span>
            <div className="ms-auto flex items-center gap-1">
              <ThemeToggle className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink" labels={{ toLight: "Mode clair", toDark: "Mode sombre" }} />
              <button type="button" onClick={logout} aria-label="Déconnexion" className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                <Icon name="logout" size={20} />
              </button>
            </div>
          </div>
          {navItems.length > 0 && (
            <nav aria-label="Sections mobile" className="no-scrollbar flex gap-1 overflow-x-auto border-t border-s-line/60 px-4 py-2">
              {navItems.map(({ value, label, count }) => {
                const active = tab === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setTab(value)}
                    className={`flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] border px-3 text-[13px] ${
                      active
                        ? "border-s-accent/30 bg-s-accent-soft text-s-accent"
                        : "border-transparent text-s-ink-3 hover:bg-s-hover hover:text-s-ink-2"
                    }`}
                  >
                    <span>{label}</span>
                    {typeof count === "number" && <span className="tabular rounded-full bg-s-surface px-1.5 py-0.5 text-[11px] text-s-ink-3">{count}</span>}
                  </button>
                );
              })}
            </nav>
          )}
        </header>

        <main className="w-full min-w-0 flex-1 px-4 pb-16 pt-7 md:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-dish text-[44px] leading-none">Vue d’ensemble</h1>
              <p className="mt-2 text-[14px] text-s-ink-3">Restaurants, paiements et offres de la plateforme.</p>
            </div>
            {can("restaurants_create") && <SButton variant="primary" onClick={() => {
              setNewR({ name: "", ownerName: "", ownerEmail: "", planId: data?.plans[0]?.id ?? "", trialDays: "14" });
              setCreds(null);
              setCreating(true);
            }}>
              <Icon name="add_business" size={18} />
              Nouveau restaurant
            </SButton>}
          </div>

          <div className="min-w-0">
            {!data && failed ? (
              <LoadFailed onRetry={load} />
            ) : !data ? (
              <div className="grid gap-3 lg:grid-cols-4" aria-busy="true">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-32 animate-pulse rounded-[16px] bg-s-surface" />
                ))}
              </div>
            ) : (
              <>
            {backupWarn && (
              <button type="button" onClick={() => setTab("backups")} className="mb-4 flex w-full items-center gap-3 rounded-[14px] border border-s-accent/50 bg-s-accent-soft p-4 text-start">
                <Icon name="backup" size={24} className="shrink-0 text-s-accent" />
                <span className="flex-1 text-[14px] font-medium">
                  {backupWarn.ageDays === null ? "Aucune sauvegarde n'existe encore." : `La dernière sauvegarde date d'il y a ${backupWarn.ageDays} jour(s) (seuil : ${backupWarn.warn} jours).`} Lancez-en une et téléchargez-la.
                </span>
                <span className="text-[13px] underline">Sauvegardes</span>
              </button>
            )}
            {sec.critical + sec.high > 0 && (
              <button type="button" onClick={() => setTab("security")} className="mb-4 flex w-full items-center gap-3 rounded-[14px] border border-s-danger/50 bg-s-danger-soft p-4 text-start text-s-danger">
                <Icon name="gpp_maybe" size={24} className="shrink-0" />
                <span className="flex-1 text-[14px] font-medium">
                  Alerte de sécurité : {sec.critical > 0 ? `${sec.critical} critique(s)` : ""}
                  {sec.critical > 0 && sec.high > 0 ? " et " : ""}
                  {sec.high > 0 ? `${sec.high} élevée(s)` : ""} à traiter
                </span>
                <span className="text-[13px] underline">Voir</span>
              </button>
            )}
            {can("restaurants") && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {can("money") && <StatTile label="Revenu mensuel récurrent" value={da(data.stats.mrr)} hint={`${data.stats.active} actifs`} />}
              <StatTile label="Restaurants" value={String(data.stats.restaurants)} hint={`${data.stats.grace} en grâce · ${data.stats.blocked} bloqués`} />
              {can("money") && <StatTile label="Paiements à valider" value={String(data.stats.pending)} />}
              <StatTile label="Commandes aujourd’hui" value={String(data.stats.ordersToday)} hint={can("money") ? da(data.stats.gmvToday) : undefined} />
            </div>}

            {tab === "dashboard" && (
              <DashboardTab onOpenRestaurant={(id) => { const r = data.restaurants.find((x) => x.id === id); if (r) setOpen(r); }} />
            )}
            {tab === "team" && isSuper && <AssistantsTab />}
            {tab === "account" && me && <PlatformAccount email={me.email} temp={me.passwordTemp} onChanged={loadMe} />}
            {tab === "messages" && (
              <MessagesTab
                onUnread={setUnreadMsgs}
                onOpenRestaurant={(id) => {
                  const r = data.restaurants.find((x) => x.id === id);
                  if (r) setOpen(r);
                }}
              />
            )}
            {tab === "errors" && <ErrorsTab onRecent={setRecentErrors} />}
            {tab === "backups" && <BackupsTab />}
            {tab === "settings" && <PlatformSettingsTab />}

            {tab === "restaurants" && (
              <section className="mt-5">
                <AddressRequestsCard />
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <label className="flex h-11 min-w-[240px] flex-1 items-center gap-2 rounded-[10px] border border-s-line bg-s-surface px-3 focus-within:border-s-line-strong">
                    <Icon name="search" size={20} className="text-s-ink-3" />
                    <span className="sr-only">Rechercher</span>
                    <input type="search" name="r-search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, e-mail, slug…" className="h-full w-full bg-transparent text-[14px] placeholder:text-s-ink-3 focus:outline-none" />
                  </label>
                  <Tabs<"all" | State>
                    label="État"
                    value={stateFilter}
                    onChange={setStateFilter}
                    options={[
                      { value: "all", label: "Tous" },
                      { value: "ACTIVE", label: "Actifs" },
                      { value: "GRACE_PERIOD", label: "Grâce" },
                      { value: "EXPIRED", label: "Expirés" },
                      { value: "SUSPENDED", label: "Suspendus" },
                    ]}
                  />
                </div>
                {shown.length === 0 ? (
                  <Empty icon="storefront" title="Aucun restaurant" />
                ) : (
                  <div className="overflow-x-auto rounded-[16px] border border-s-line bg-s-surface">
                    <table className="w-full min-w-[760px] text-[14px]">
                      <thead className="border-b border-s-line text-[11px] uppercase tracking-[0.12em] text-s-ink-3">
                        <tr>
                          <th scope="col" className="px-5 py-3 text-start font-medium">Restaurant</th>
                          <th scope="col" className="px-3 py-3 text-start font-medium">Offre</th>
                          <th scope="col" className="px-3 py-3 text-start font-medium">État</th>
                          <th scope="col" className="px-3 py-3 text-start font-medium">Payé jusqu’au</th>
                          <th scope="col" className="px-3 py-3 text-end font-medium">Tables</th>
                          <th scope="col" className="px-5 py-3 text-end font-medium">Dernière commande</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-s-line">
                        {shown.map((r) => (
                          <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer hover:bg-s-hover">
                            <td className="px-5 py-3">
                              <button type="button" onClick={() => setOpen(r)} className="text-start">
                                <span className="block font-medium hover:underline">{r.name}</span>
                                <span className="block text-[12px] text-s-ink-3">{r.owner?.email ?? r.slug}</span>
                              </button>
                            </td>
                            <td className="px-3 py-3">{r.planName}</td>
                            <td className={`px-3 py-3 ${STATE[r.sub.state].cls}`}>● {STATE[r.sub.state].label}</td>
                            <td className="tabular px-3 py-3 text-s-ink-2">{day(r.sub.endDate)}</td>
                            <td className="tabular px-3 py-3 text-end">{r.tables}</td>
                            <td className="tabular px-5 py-3 text-end text-s-ink-3">{day(r.lastOrderAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {tab === "payments" && (
              <section className="mt-5 grid gap-6">
                <div className="rounded-[16px] border border-s-line bg-s-surface">
                  <h2 className="s-label border-b border-s-line px-5 py-3.5 text-s-ink-2">À valider</h2>
                  {pending.length === 0 ? (
                    <p className="px-5 py-8 text-center text-[14px] text-s-ink-3">Aucune demande en attente.</p>
                  ) : (
                    <ul className="divide-y divide-s-line">
                      {pending.map((i) => (
                        <li key={i.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium">{i.restaurant.name}</p>
                            <p className="text-[13px] text-s-ink-3">
                              {planName(i.planId)} · {CYCLE[i.billingCycle] ?? i.billingCycle} · {i.paymentMethod?.toUpperCase() ?? " - "}
                              {i.reference && <> · réf. <span className="tabular text-s-ink-2">{i.reference}</span></>} · {day(i.createdAt)}
                            </p>
                          </div>
                          <span className="tabular font-dish text-[26px]">{da(i.amount)}</span>
                          <div className="flex gap-2">
                            <SButton size="sm" variant="quiet" disabled={busy} onClick={() => call(`/api/admin-panel/invoices/${i.id}`, "POST", { action: "reject" }, { title: "Refuser cette demande de paiement ?", body: "Le restaurant devra en faire une nouvelle.", confirmLabel: "Refuser", danger: true })}>
                              Refuser
                            </SButton>
                            <SButton
                              size="sm"
                              variant="primary"
                              disabled={busy}
                              onClick={async () => {
                                const r = await call(`/api/admin-panel/invoices/${i.id}`, "POST", { action: "approve" }, { title: "Valider ce paiement ?", body: "L'abonnement sera activé ou prolongé.", confirmLabel: "Valider" });
                                if (r) toast.show(`Activé jusqu’au ${day(r.endDate)}`);
                              }}
                            >
                              <Icon name="check" size={16} />
                              Paiement reçu
                            </SButton>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <MoneyTab />
              </section>
            )}

            {tab === "traffic" && <TrafficTab />}
            {tab === "security" && <SecurityTab onCounts={setSec} />}
            {tab === "blocked" && <BlockTab />}
            {tab === "qr" && <QrIssueTab restaurants={data.restaurants.map((r) => ({ id: r.id, name: r.name }))} onKits={setKits} />}
            {tab === "journal" && <JournalTab restaurants={data.restaurants.map((r) => ({ id: r.id, name: r.name }))} />}

            {tab === "plans" && (
              <section className="mt-5">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {data.plans.map((p) => (
                    <article key={p.id} className={`flex flex-col rounded-[18px] border bg-s-surface p-6 ${p.popular ? "border-s-accent" : "border-s-line"}`}>
                      <div className="flex items-center justify-between">
                        <h3 className="font-dish text-[30px] leading-none">{p.name}</h3>
                        <span className="text-[12px] text-s-ink-3">{data.restaurants.filter((r) => r.plan === p.id).length} restaurant(s)</span>
                      </div>
                      {p.listPriceDzd && <p className="tabular mt-4 text-[15px] text-s-ink-3 line-through">{da(p.listPriceDzd)}</p>}
                      <p className={`tabular font-dish ${p.listPriceDzd ? "" : "mt-4"} text-[34px] leading-none`}>
                        {da(p.priceDzd)} <span className="font-sans text-[13px] text-s-ink-3">/ mois</span>
                      </p>
                      <p className="tabular mt-1 text-[12px] text-s-ink-3">
                        3 mois {da(p.priceDzd * 3)} · 6 mois {da(p.priceDzd * 6)} · 12 mois {da(p.priceDzd * 12)}
                      </p>
                      <p className="mt-1 text-[13px] text-s-ink-3">
                        {p.maxTables > 0 ? `Jusqu’à ${p.maxTables} tables` : "Tables illimitées"} · {p.maxWaiters > 0 ? `${p.maxWaiters} serveurs` : "serveurs illimités"}
                      </p>
                      <ul className="mt-4 flex-1 space-y-1.5 text-[13px] text-s-ink-2">
                        {p.features.map((f) => (
                          <li key={f}> -  {f}</li>
                        ))}
                      </ul>
                      <SButton className="mt-5" onClick={() => openPlan(p)}>
                        <Icon name="edit" size={16} />
                        Modifier
                      </SButton>
                    </article>
                  ))}
                  <button type="button" onClick={() => openPlan("new")} className="flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-s-line-strong text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                    <Icon name="add" size={28} />
                    Nouvelle offre
                  </button>
                </div>
              </section>
            )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Restaurant detail */}
      <Drawer open={!!open} onClose={() => setOpen(null)} label={open?.name ?? ""} width={520}>
        {open && (
          <>
            <div className="flex items-start justify-between border-b border-s-line px-6 py-5">
              <div className="min-w-0">
                <p className={`text-[13px] ${STATE[open.sub.state].cls}`}>● {STATE[open.sub.state].label}</p>
                <h2 className="font-dish mt-1 truncate text-[34px] leading-none">{open.name}</h2>
                <p className="mt-1 text-[13px] text-s-ink-3">
                  {open.owner?.name} · {open.owner?.email}
                </p>
              </div>
              <button type="button" onClick={() => setOpen(null)} aria-label="Fermer" className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
                <Icon name="close" size={22} />
              </button>
            </div>
            <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
              <dl className="grid grid-cols-2 gap-4 text-[14px]">
                <div>
                  <dt className="text-[12px] text-s-ink-3">Payé jusqu’au</dt>
                  <dd className="tabular mt-0.5">{day(open.sub.endDate)}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-s-ink-3">Créé le</dt>
                  <dd className="tabular mt-0.5">{day(open.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-s-ink-3">Tables</dt>
                  <dd className="tabular mt-0.5">{open.tables}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-s-ink-3">Commandes</dt>
                  <dd className="tabular mt-0.5">{open.orders}</dd>
                </div>
              </dl>

              {can("grants") && (<>
              <div>
                <p className="s-label mb-2 text-s-ink-3">Prolonger l’abonnement</p>
                <div className="flex flex-wrap gap-2">
                  {[1, 6, 12].map((m) => (
                    <SButton key={m} disabled={busy} onClick={() => call(`/api/admin-panel/restaurants/${open.id}`, "PATCH", { extendMonths: m }, { title: `Prolonger de ${m} mois ?`, body: "La date de fin de l'abonnement sera repoussée.", confirmLabel: "Prolonger" })}>
                      + {m} mois
                    </SButton>
                  ))}
                </div>
              </div>

              <div>
                <p className="s-label mb-2 text-s-ink-3">{open.isTrial ? "Prolonger l’essai (jours)" : "Ajouter des jours"}</p>
                <div className="flex flex-wrap gap-2">
                  {[7, 14, 30].map((n) => (
                    <SButton key={n} disabled={busy} onClick={() => call(`/api/admin-panel/restaurants/${open.id}`, "PATCH", { extendDays: n }, { title: `Ajouter ${n} jours ?`, body: "La date de fin sera repoussée de ce nombre de jours.", confirmLabel: "Ajouter" })}>
                      + {n} j
                    </SButton>
                  ))}
                </div>
              </div>

              <div>
                <p className="s-label mb-2 text-s-ink-3">Annuler des jours ajoutés</p>
                <div className="flex flex-wrap gap-2">
                  {[7, 14, 30].map((n) => (
                    <SButton
                      key={n}
                      disabled={busy || !open.sub.endDate}
                      onClick={() => call(`/api/admin-panel/restaurants/${open.id}`, "PATCH", { reduceDays: n }, {
                        title: `Retirer ${n} jours ?`,
                        body: "La date de fin sera avancée de ce nombre de jours. Si elle devient passée, l’accès au restaurant sera désactivé.",
                        confirmLabel: "Retirer",
                        danger: true,
                      })}
                    >
                      -{n} j
                    </SButton>
                  ))}
                </div>
              </div>
              </>)}

              {can("restaurants_edit") && (
              <div className="space-y-3">
                <p className="s-label text-s-ink-3">E-mail de facturation</p>
                <input type="email" value={contact.billingEmail} onChange={(e) => setContact({ ...contact, billingEmail: e.target.value })} placeholder={`E-mail de facturation (par défaut : ${open.owner?.email ?? " - "})`} className={field} />
                <SButton disabled={busy || (contact.billingEmail === (open.billingEmail ?? ""))} onClick={() => call(`/api/admin-panel/restaurants/${open.id}`, "PATCH", { billingEmail: contact.billingEmail }, { title: "Enregistrer ces coordonnées ?", body: "Les factures et rappels seront envoyés à cette adresse.", confirmLabel: "Enregistrer" })}>
                  Enregistrer
                </SButton>
              </div>
              )}

              {can("money") && <label className="block">
                <span className="s-label mb-2 block text-s-ink-3">Offre</span>
                <select
                  value={open.plan}
                  disabled={busy}
                  onChange={(e) => call(`/api/admin-panel/restaurants/${open.id}`, "PATCH", { plan: e.target.value }, { title: "Changer l'offre de ce restaurant ?", body: "Les limites de la nouvelle offre s'appliquent tout de suite.", confirmLabel: "Changer" })}
                  className={field}
                >
                  {data?.plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}  -  {da(p.priceDzd)} / mois
                    </option>
                  ))}
                </select>
              </label>}

              <div className="flex flex-wrap gap-2">
                {can("restaurants_edit") && <SButton disabled={busy} onClick={() => call(`/api/admin-panel/restaurants/${open.id}`, "PATCH", { active: !open.active }, open.active ? { title: "Suspendre ce restaurant ?", body: "Ses clients ne pourront plus commander et son équipe n'aura plus accès.", confirmLabel: "Suspendre", danger: true } : { title: "Réactiver ce restaurant ?", confirmLabel: "Réactiver" })} variant={open.active ? "danger" : "primary"}>
                  <Icon name={open.active ? "block" : "check_circle"} size={18} />
                  {open.active ? "Suspendre" : "Réactiver"}
                </SButton>}
                {can("restaurants_access") && <SButton
                  disabled={busy}
                  onClick={async () => {
                    const r = await call(`/api/admin-panel/restaurants/${open.id}`, "PATCH", { resetPassword: true }, { title: "Générer un nouveau mot de passe ?", body: "L'ancien mot de passe ne fonctionnera plus.", confirmLabel: "Générer", danger: true });
                    if (r?.credentials) setCreds({ "E-mail": r.credentials.email, "Mot de passe": r.credentials.password });
                  }}
                >
                  <Icon name="key" size={18} />
                  Nouveau mot de passe
                </SButton>}
                <a href={`/Rpublicsharelink/${open.slug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-[14px] text-s-accent hover:bg-s-hover">
                  Menu public
                  <Icon name="open_in_new" size={16} />
                </a>
              </div>

              {can("addresses") && <RestaurantAddressBox r={open} onChanged={load} />}

              {/* Per-restaurant limits: extra tables / waiters on top of the plan, by hand */}
              {can("grants") && limits && limits.plan && (
                <div className="space-y-3 border-t border-s-line pt-6">
                  <p className="s-label text-s-ink-3">Limites de cette offre pour ce restaurant</p>
                  {limits.plan.maxTables === 0 && limits.plan.maxWaiters === 0 ? (
                    <p className="text-[13px] text-s-ink-3">L’offre {limits.plan.name} est illimitée : rien à étendre.</p>
                  ) : (
                    <>
                      <p className="tabular text-[13px] text-s-ink-2">
                        Offre {limits.plan.name} : {limits.plan.maxTables > 0 ? `${limits.plan.maxTables} tables` : "tables illimitées"} · {limits.plan.maxWaiters > 0 ? `${limits.plan.maxWaiters} serveurs` : "serveurs illimités"}.
                        <br />
                        Actuellement : {limits.usage.tables} table(s), {limits.usage.waiters} serveur(s) utilisés. Limite réelle :{" "}
                        <b className="font-medium text-s-ink">
                          {limits.effective.tables > 0 ? limits.effective.tables : "∞"} tables · {limits.effective.waiters > 0 ? limits.effective.waiters : "∞"} serveurs
                        </b>
                        {limits.extraTables + limits.extraWaiters > 0 && <span className="text-s-accent"> (+{limits.extraTables} tables, +{limits.extraWaiters} serveurs ajoutés)</span>}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        {limits.plan.maxTables > 0 && (
                          <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                            Tables en plus
                            <input type="number" inputMode="numeric" min={0} max={500} value={extraT} onChange={(e) => setExtraT(e.target.value)} className={`${field} tabular`} />
                          </label>
                        )}
                        {limits.plan.maxWaiters > 0 && (
                          <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                            Serveurs en plus
                            <input type="number" inputMode="numeric" min={0} max={500} value={extraW} onChange={(e) => setExtraW(e.target.value)} className={`${field} tabular`} />
                          </label>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <SButton
                          variant="primary"
                          disabled={busy || (Number(extraT) === limits.extraTables && Number(extraW) === limits.extraWaiters)}
                          onClick={async () => {
                            const r = await call(`/api/admin-panel/restaurants/${open.id}/limits`, "POST", { extraTables: Number(extraT), extraWaiters: Number(extraW) }, { title: "Étendre les limites de ce restaurant ?", body: `+${Number(extraT) || 0} table(s) et +${Number(extraW) || 0} serveur(s), pour ce restaurant seulement. Cela reste tant qu’il renouvelle la même offre à temps ; un changement d’offre ou un abonnement non renouvelé remet les valeurs par défaut.`, confirmLabel: "Appliquer" });
                            if (r?.plan) { setLimits(r); setExtraT(String(r.extraTables)); setExtraW(String(r.extraWaiters)); toast.show("Limites mises à jour"); }
                          }}
                        >
                          <Icon name="add_circle" size={18} />
                          Appliquer
                        </SButton>
                        <SButton
                          disabled={busy || limits.extraTables + limits.extraWaiters === 0}
                          onClick={async () => {
                            const r = await call(`/api/admin-panel/restaurants/${open.id}/limits`, "POST", { reset: true }, { title: "Revenir aux limites par défaut ?", body: "Les tables et serveurs ajoutés pour ce restaurant sont retirés. Ce qui existe déjà reste, mais il ne pourra plus en ajouter au-delà de l’offre.", confirmLabel: "Revenir au défaut", danger: true });
                            if (r?.plan) { setLimits(r); setExtraT("0"); setExtraW("0"); toast.show("Limites par défaut rétablies"); }
                          }}
                        >
                          <Icon name="restart_alt" size={18} />
                          Défaut
                        </SButton>
                      </div>
                      <p className="text-[12px] text-s-ink-3">Seul vous pouvez le faire. Les ajouts disparaissent si le restaurant change d’offre ou ne renouvelle pas à temps.</p>
                    </>
                  )}
                </div>
              )}

              {/* Access recovery: the owner forgot a password or a code */}
              {can("restaurants_access") && <div className="space-y-3 border-t border-s-line pt-6">
                <p className="s-label text-s-ink-3">Accès et mots de passe oubliés</p>
                <div className="flex flex-wrap gap-2">
                  <SButton
                    disabled={busy}
                    onClick={async () => {
                      const r = await call(`/api/admin-panel/restaurants/${open.id}/access`, "POST", { action: "adminPassword" }, { title: "Nouveau mot de passe « Gestion » ?", body: "L'ancien ne fonctionnera plus. Le nouveau s'affiche une seule fois.", confirmLabel: "Générer", danger: true });
                      if (r?.credentials) setCreds(r.credentials);
                    }}
                  >
                    <Icon name="admin_panel_settings" size={18} />
                    Mot de passe Gestion
                  </SButton>
                  <SButton
                    disabled={busy}
                    onClick={async () => {
                      const r = await call(`/api/admin-panel/restaurants/${open.id}/access`, "POST", { action: "codes", which: "kitchen" }, { title: "Nouveau code cuisine ?", body: "L'ancien code ne fonctionnera plus.", confirmLabel: "Générer", danger: true });
                      if (r?.credentials) setCreds(r.credentials);
                    }}
                  >
                    <Icon name="soup_kitchen" size={18} />
                    Code cuisine
                  </SButton>
                </div>

                <div>
                  <p className="mb-1.5 text-[12px] text-s-ink-3">E-mail de connexion{access?.ownerEmail ? ` : ${access.ownerEmail}` : ""}</p>
                  <div className="flex gap-2">
                    <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="nouvelle@adresse.dz" autoComplete="off" className={field} />
                    <SButton
                      disabled={busy || !newEmail.trim()}
                      onClick={async () => {
                        const r = await call(`/api/admin-panel/restaurants/${open.id}/access`, "POST", { action: "ownerEmail", email: newEmail }, { title: "Changer l'e-mail de connexion ?", body: "Le propriétaire devra se connecter avec cette nouvelle adresse.", confirmLabel: "Changer" });
                        if (r?.credentials) {
                          setCreds(r.credentials);
                          setNewEmail("");
                          setAccess((a) => (a ? { ...a, ownerEmail: r.credentials["Nouvel e-mail"] } : a));
                        }
                      }}
                    >
                      Changer
                    </SButton>
                  </div>
                </div>

                {access && access.staff.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[12px] text-s-ink-3">Comptes serveurs</p>
                    <ul className="divide-y divide-s-line rounded-[12px] border border-s-line">
                      {access.staff.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 px-3.5 py-2.5">
                          <span className={`min-w-0 flex-1 truncate text-[14px] ${m.active ? "" : "text-s-ink-3 line-through"}`}>{m.name}</span>
                          <SButton
                            size="sm"
                            disabled={busy}
                            onClick={async () => {
                              const r = await call(`/api/admin-panel/restaurants/${open.id}/access`, "POST", { action: "staffCode", staffId: m.id }, { title: `Nouveau code pour ${m.name} ?`, body: "L'ancien code ne fonctionnera plus.", confirmLabel: "Générer", danger: true });
                              if (r?.credentials) setCreds(r.credentials);
                            }}
                          >
                            Nouveau code
                          </SButton>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>}

              {creds && !creating && <Credentials c={creds} onCopy={() => toast.show("Copié")} />}

              {isSuper && <div className="border-t border-s-line pt-6">
                <SButton variant="danger" onClick={() => { setDel(open); setDelText(""); }}>
                  <Icon name="delete_forever" size={18} />
                  Supprimer le restaurant
                </SButton>
              </div>}
            </div>
          </>
        )}
      </Drawer>

      {/* Create restaurant */}
      <Drawer open={creating} onClose={closeCreate} label="Nouveau restaurant" width={480}>
        <form
          className="flex h-full flex-col"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await call("/api/admin-panel/restaurants", "POST", newR, { title: "Créer ce restaurant ?", body: "Le compte du propriétaire sera créé et ses identifiants affichés.", confirmLabel: "Créer" });
            if (r?.credentials) {
              setCreds({
                "E-mail": r.credentials.email,
                "Mot de passe": r.credentials.password,
                "Mot de passe admin": r.credentials.adminPassword,
                "Code cuisine": r.credentials.kitchenCode,
                Lien: `${window.location.origin}/Rpublicsharelink/${r.restaurant.slug}`,
              });
            }
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">Nouveau restaurant</h2>
            <button type="button" onClick={() => { setCreating(false); setCreds(null); }} aria-label="Fermer" className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
            {creds ? (
              <Credentials c={creds} onCopy={() => toast.show("Copié")} />
            ) : (
              <>
                {(
                  [
                    ["name", "Nom du restaurant", "organization", "text"],
                    ["ownerName", "Nom du gérant", "name", "text"],
                    ["ownerEmail", "E-mail du gérant", "email", "email"],
                  ] as const
                ).map(([k, label, ac, type]) => (
                  <label key={k} className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                    {label}
                    <input
                      name={k}
                      type={type}
                      autoComplete={ac}
                      spellCheck={type === "email" ? false : undefined}
                      required
                      value={newR[k]}
                      onChange={(e) => setNewR({ ...newR, [k]: e.target.value })}
                      className={field}
                    />
                  </label>
                ))}
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                    Offre
                    <select value={newR.planId} onChange={(e) => setNewR({ ...newR, planId: e.target.value })} className={field}>
                      {data?.plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                    Essai (jours)
                    <input type="number" inputMode="numeric" min={0} max={90} value={newR.trialDays} onChange={(e) => setNewR({ ...newR, trialDays: e.target.value })} className={`${field} tabular`} />
                  </label>
                </div>
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={() => { setCreating(false); setCreds(null); }}>{creds ? "Terminé" : "Annuler"}</SButton>
            {!creds && (
              <SButton type="submit" variant="primary" disabled={busy}>
                {busy ? "Création…" : "Créer"}
              </SButton>
            )}
          </div>
        </form>
      </Drawer>

      {/* Plan editor */}
      <Drawer open={planEdit !== null} onClose={closePlan} label="Offre" width={480}>
        <form
          className="flex h-full flex-col"
          onSubmit={async (e) => {
            e.preventDefault();
            const body = { ...pf, features: pf.features.split("\n"), tags: pf.tags.split(",") };
            const ok = planEdit === "new" ? await call("/api/plans", "POST", body) : await call("/api/plans", "PATCH", { id: (planEdit as Plan).id, ...body });
            if (ok) setPlanEdit(null);
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{planEdit === "new" ? "Nouvelle offre" : pf.name}</h2>
            <button type="button" onClick={closePlan} aria-label="Fermer" className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-6">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              Nom
              <input name="plan-name" autoComplete="off" required value={pf.name} onChange={(e) => setPf({ ...pf, name: e.target.value })} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              Description
              <input name="plan-desc" autoComplete="off" value={pf.description} onChange={(e) => setPf({ ...pf, description: e.target.value })} className={field} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                Prix normal / mois (DA)
                <input type="number" inputMode="numeric" min={0} value={pf.normalPrice} onChange={(e) => setPf({ ...pf, normalPrice: e.target.value })} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                Prix promo / mois (optionnel)
                <input type="number" inputMode="numeric" min={0} value={pf.promoPrice} onChange={(e) => setPf({ ...pf, promoPrice: e.target.value })} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                Tables max (0 = illimité)
                <input type="number" inputMode="numeric" min={0} value={pf.maxTables} onChange={(e) => setPf({ ...pf, maxTables: e.target.value })} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                Serveurs max (0 = illimité)
                <input type="number" inputMode="numeric" min={0} value={pf.maxWaiters} onChange={(e) => setPf({ ...pf, maxWaiters: e.target.value })} className={`${field} tabular`} />
              </label>
            </div>
            {(() => {
              const normal = Math.max(0, Math.round(Number(pf.normalPrice) || 0));
              const promo = Math.max(0, Math.round(Number(pf.promoPrice) || 0));
              const promoOn = promo > 0 && promo < normal;
              const pay = promoOn ? promo : normal;
              return (
                <div className="rounded-[12px] border border-s-line bg-s-bg p-4 text-[13px]">
                  <p className="text-s-ink-3">Ce que le restaurant paie (le prix promo s’il existe, sinon le prix normal) :</p>
                  <p className="tabular mt-2 flex flex-wrap items-baseline gap-x-2">
                    {promoOn && <span className="text-s-ink-3 line-through">{da(normal)}</span>}
                    <span className="font-dish text-[26px] text-s-ink">{da(pay)}</span>
                    <span className="text-s-ink-3">/ mois{promoOn ? ` · −${Math.round((1 - promo / normal) * 100)} %` : ""}</span>
                  </p>
                  {promo > 0 && !promoOn && <p className="mt-1 text-s-danger">Le prix promo doit être plus bas que le prix normal : il est ignoré.</p>}
                  <ul className="tabular mt-3 grid gap-1 text-s-ink-2">
                    {[3, 6, 12].map((m) => (
                      <li key={m} className="flex justify-between">
                        <span>{m} mois</span>
                        <span>
                          {promoOn && <span className="me-2 text-s-ink-3 line-through">{da(normal * m)}</span>}
                          {da(pay * m)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              Fonctionnalités (une par ligne)
              <textarea rows={6} value={pf.features} onChange={(e) => setPf({ ...pf, features: e.target.value })} className="rounded-[10px] border border-s-line bg-s-bg px-3 py-2.5 text-[14px] focus:border-s-accent focus:outline-none" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              Étiquettes (séparées par des virgules)
              <input name="plan-tags" autoComplete="off" value={pf.tags} onChange={(e) => setPf({ ...pf, tags: e.target.value })} placeholder="Populaire" className={field} />
            </label>
            <label className="flex items-center gap-3 text-[14px]">
              <input type="checkbox" checked={pf.popular} onChange={(e) => setPf({ ...pf, popular: e.target.checked })} className="h-5 w-5 accent-[var(--color-s-accent)]" />
              Mettre en avant
            </label>
          </div>
          <div className="flex items-center gap-2.5 border-t border-s-line px-6 py-4">
            {planEdit !== "new" && planEdit && (
              <SButton variant="danger" disabled={busy} onClick={async () => {
                const ok = await call("/api/plans", "DELETE", { id: planEdit.id }, { title: "Supprimer cette offre ?", body: "Les restaurants déjà abonnés ne sont pas affectés.", confirmLabel: "Supprimer", danger: true });
                if (ok) setPlanEdit(null);
              }}>
                <Icon name="delete" size={18} />
              </SButton>
            )}
            <SButton className="ms-auto" onClick={closePlan}>
              Annuler
            </SButton>
            <SButton type="submit" variant="primary" disabled={busy || !pf.name.trim()}>
              Enregistrer
            </SButton>
          </div>
        </form>
      </Drawer>

      {/* Delete restaurant: type the slug */}
      {del && (
        <div className="fixed inset-0 z-[90] grid place-items-center p-4">
          <div className="absolute inset-0 bg-black/65" onClick={() => setDel(null)} aria-hidden="true" />
          <form
            role="alertdialog"
            aria-modal="true"
            aria-label="Supprimer"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await call(`/api/admin-panel/restaurants/${del.id}`, "DELETE", { confirm: delText });
              if (ok) {
                setDel(null);
                setOpen(null);
              }
            }}
            className="g-rise relative w-full max-w-[26rem] rounded-[16px] border border-s-line bg-s-raised p-6"
          >
            <h2 className="font-dish text-[28px] leading-tight">Supprimer {del.name} ?</h2>
            <p className="mt-2 text-[14px] text-s-ink-2">
              Toutes ses données (menu, tables, commandes, comptes) seront effacées définitivement. Tapez <b className="tabular">{del.slug}</b> pour confirmer.
            </p>
            <input name="confirm" autoComplete="off" spellCheck={false} value={delText} onChange={(e) => setDelText(e.target.value)} className={`${field} mt-4`} />
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <SButton onClick={() => setDel(null)}>Annuler</SButton>
              <SButton type="submit" variant="danger" disabled={busy || delText !== del.slug} className="!bg-s-danger !text-s-bg">
                Supprimer
              </SButton>
            </div>
          </form>
        </div>
      )}
      {toast.node}
    </div>
  );
}
