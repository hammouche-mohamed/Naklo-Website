"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, SButton, Tabs } from "@/components/staff/ui";
import FilterBar, { fieldCls, fmtDate, fmtNum, useDebounced } from "@/components/admin-panel/FilterBar";

interface Access {
  id: string;
  kind: string;
  restaurantId: string | null;
  restaurantName: string | null;
  email: string | null;
  role: string | null;
  actorName: string | null;
  path: string | null;
  ip: string | null;
  device: string | null;
  detail: string | null;
  createdAt: string;
}
interface Audit {
  id: string;
  restaurantName: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  target: string | null;
  detail: string | null;
  createdAt: string;
}
type View = "signins" | "failed" | "platform" | "audit";

const KIND: Record<string, { label: string; icon: string; bad?: boolean }> = {
  login: { label: "Connexion au compte", icon: "login" },
  login_failed: { label: "Connexion échouée", icon: "gpp_bad", bad: true },
  role: { label: "Accès ouvert", icon: "key" },
  role_failed: { label: "Code / mot de passe refusé", icon: "gpp_bad", bad: true },
  logout: { label: "Déconnexion", icon: "logout" },
  locked: { label: "Bloqué (trop d'essais)", icon: "block", bad: true },
  signup: { label: "Nouveau restaurant", icon: "person_add" },
  reset: { label: "Mot de passe réinitialisé", icon: "lock_reset" },
  platform_access: { label: "Zone plateforme", icon: "admin_panel_settings" },
};
const ROLE: Record<string, string> = { OWNER: "Propriétaire", WAITER: "Serveur", KITCHEN: "Cuisine", SUPER_ADMIN: "Super admin", PLATFORM_ASSISTANT: "Assistant", PLATFORM: "Naklo", GUEST: "Client", CLIENT: "Client" };
const PAGE = 15;

/** The platform journal: every sign-in and failed try, who opened the platform pages, and what people did (payments, cancellations, settings). */
export default function JournalTab({ restaurants }: { restaurants: { id: string; name: string }[] }) {
  const [view, setView] = useState<View>("signins");
  const [q, setQ] = useState("");
  const [ip, setIp] = useState("");
  const [restaurant, setRestaurant] = useState("");
  const [role, setRole] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const qNow = useDebounced(q.trim());
  const ipNow = useDebounced(ip.trim());
  const [rows, setRows] = useState<(Access | Audit)[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [failed24h, setFailed24h] = useState(0);
  const [suspicious, setSuspicious] = useState<{ ip: string; failures: number }[]>([]);

  const params = useCallback(
    (skip: number, extra: Record<string, string> = {}) => {
      const p = new URLSearchParams({ source: view === "audit" ? "audit" : "access", take: String(PAGE), skip: String(skip), ...extra });
      if (view !== "audit") p.set("kind", view);
      if (qNow) p.set("q", qNow);
      if (ipNow && view !== "audit") p.set("ip", ipNow);
      if (restaurant) p.set("restaurant", restaurant);
      if (role) p.set("role", role);
      if (from) p.set("from", from);
      if (to) p.set("to", to);
      return p;
    },
    [view, qNow, ipNow, restaurant, role, from, to]
  );

  useEffect(() => {
    setPage(0);
  }, [view, qNow, ipNow, restaurant, role, from, to]);

  useEffect(() => {
    let live = true;
    setRows(null);
    fetch(`/api/admin-panel/logs?${params(page * PAGE)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!live) return;
        setRows(d?.rows ?? []);
        setTotal(d?.total ?? 0);
        if (d?.source === "access") {
          setFailed24h(d.failed24h ?? 0);
          setSuspicious(d.suspicious ?? []);
        }
      })
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [params, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE));
  const active = !!(q || ip || restaurant || role || from || to);
  const reset = () => {
    setQ("");
    setIp("");
    setRestaurant("");
    setRole("");
    setFrom("");
    setTo("");
  };

  return (
    <section className="mt-5">
      {suspicious.length > 0 && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-[14px] border border-s-danger/40 bg-s-danger-soft p-4">
          <Icon name="warning" size={22} className="mt-0.5 shrink-0 text-s-danger" />
          <div className="text-[14px]">
            <p className="font-medium text-s-danger">Tentatives suspectes dans la dernière heure</p>
            <p className="mt-1 text-s-ink-2">
              {suspicious.map((s, i) => (
                <span key={s.ip}>
                  {i > 0 && " · "}
                  <button type="button" className="tabular underline" dir="ltr" onClick={() => { setView("failed"); setIp(s.ip); }}>
                    {s.ip}
                  </button>{" "}
                  ({s.failures} échecs)
                </span>
              ))}
            </p>
          </div>
        </div>
      )}

      <Tabs<View>
        label="Journal"
        value={view}
        onChange={(v) => { setView(v); setRows(null); }}
        options={[
          { value: "signins", label: "Connexions" },
          { value: "failed", label: "Échecs et blocages", count: failed24h || undefined },
          { value: "platform", label: "Accès super admin" },
          { value: "audit", label: "Actions des restaurants" },
        ]}
      />

      <FilterBar
        q={q}
        setQ={setQ}
        placeholder={view === "audit" ? "Nom, action, détail, restaurant…" : "Nom, e-mail, restaurant, appareil, page…"}
        from={from}
        setFrom={setFrom}
        to={to}
        setTo={setTo}
        active={active}
        onReset={reset}
        count={total}
        csvHref={`/api/admin-panel/logs?${params(0, { format: "csv" })}`}
        extra={
          <>
            {view !== "audit" && <input aria-label="Adresse IP" value={ip} onChange={(e) => setIp(e.target.value)} placeholder="Adresse IP" dir="ltr" className={`${fieldCls} w-36`} />}
            <select aria-label="Restaurant" value={restaurant} onChange={(e) => setRestaurant(e.target.value)} className={`${fieldCls} max-w-[14rem]`}>
              <option value="">Tous les restaurants</option>
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <select aria-label="Rôle" value={role} onChange={(e) => setRole(e.target.value)} className={fieldCls}>
              <option value="">Tous les rôles</option>
              {(view === "audit" ? ["OWNER", "WAITER", "KITCHEN", "PLATFORM", "GUEST"] : ["OWNER", "WAITER", "KITCHEN", "SUPER_ADMIN", "PLATFORM_ASSISTANT"]).map((r) => (
                <option key={r} value={r}>
                  {ROLE[r]}
                </option>
              ))}
            </select>
          </>
        }
      />

      <div className="mt-4">
        {rows === null ? (
          <div className="h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
        ) : rows.length === 0 ? (
          <Empty icon="fact_check" title="Aucune ligne" body="Rien ne correspond à ces filtres." />
        ) : (
          <>
            <ul className="divide-y divide-s-line rounded-[16px] border border-s-line bg-s-surface">
              {view === "audit"
                ? (rows as Audit[]).map((e) => (
                    <li key={e.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-3 text-[13px]">
                      <Icon name="history" size={20} className="mt-0.5 shrink-0 text-s-ink-3" />
                      <span className="tabular w-36 shrink-0 text-s-ink-3">{fmtDate(e.createdAt)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{e.restaurantName ?? "Plateforme"}</span> · {e.actorName} <span className="text-s-ink-3">({ROLE[e.actorRole] ?? e.actorRole})</span> · <span translate="no" className="tabular text-s-accent">{e.action}</span>
                        {e.detail && <span className="block break-words text-s-ink-2">{e.detail}</span>}
                      </span>
                    </li>
                  ))
                : (rows as Access[]).map((e) => {
                    const k = KIND[e.kind] ?? { label: e.kind, icon: "history" };
                    return (
                      <li key={e.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-3 text-[13px]">
                        <Icon name={k.icon} size={20} className={`mt-0.5 shrink-0 ${k.bad ? "text-s-danger" : "text-s-ink-3"}`} />
                        <span className="tabular w-36 shrink-0 text-s-ink-3">{fmtDate(e.createdAt)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="font-medium">{e.actorName || e.email || " - "}</span>
                          {e.role && <span className="text-s-ink-3"> ({ROLE[e.role] ?? e.role})</span>} · <span className={k.bad ? "text-s-danger" : "text-s-accent"}>{k.label}</span>
                          {e.restaurantName && <span className="text-s-ink-2"> · {e.restaurantName}</span>}
                          <span className="block break-words text-[12px] text-s-ink-3">
                            {[e.email && e.actorName ? e.email : null, e.path, e.device].filter(Boolean).join(" · ")}
                            {e.ip && (
                              <>
                                {" · "}
                                <button type="button" dir="ltr" className="tabular underline" onClick={() => setIp(e.ip as string)} title="Filtrer sur cette adresse">
                                  {e.ip}
                                </button>
                              </>
                            )}
                            {e.detail ? `  -  ${e.detail}` : ""}
                          </span>
                        </span>
                      </li>
                    );
                  })}
            </ul>
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <SButton size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  <Icon name="chevron_left" size={16} />
                  Précédent
                </SButton>
                <span className="tabular text-[13px] text-s-ink-3">
                  {page + 1} / {totalPages}
                </span>
                <SButton size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Suivant
                  <Icon name="chevron_right" size={16} />
                </SButton>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
