"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, SButton, Tabs } from "@/components/staff/ui";
import FilterBar, { fieldCls, fmtDA, fmtDate, useDebounced } from "@/components/admin-panel/FilterBar";

interface Pay {
  id: string;
  createdAt: string;
  paidAt: string | null;
  restaurantId: string;
  restaurant: string;
  ownerEmail: string | null;
  planId: string;
  cycle: string;
  amount: number;
  status: string;
  provider: string;
  method: string | null;
  checkoutId: string | null;
  checkoutUrl: string | null;
  reason: string | null;
  reference: string | null;
  isUpgrade: boolean;
}
interface Ev {
  id: string;
  createdAt: string;
  restaurant: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string | null;
}
interface Totals {
  paid: { count: number; amount: number };
  failed: { count: number; amount: number };
  pending: { count: number; amount: number };
  rejected: { count: number };
  paidToday: number;
  paidMonth: number;
}
type St = "" | "paid" | "problem" | "pending";

const STATUS: Record<string, { label: string; cls: string; icon: string }> = {
  paid: { label: "Payée", cls: "text-s-free", icon: "check_circle" },
  pending: { label: "En attente", cls: "text-s-busy", icon: "hourglass_top" },
  failed: { label: "Échouée", cls: "text-s-danger", icon: "error" },
  canceled: { label: "Annulée", cls: "text-s-ink-3", icon: "cancel" },
  expired: { label: "Expirée", cls: "text-s-ink-3", icon: "timer_off" },
  rejected: { label: "Refusée", cls: "text-s-ink-3", icon: "block" },
};
const CYCLE: Record<string, string> = { monthly: "1 mois", quarter: "3 mois", semi: "6 mois", yearly: "12 mois" };
const PAGE = 50;

/** Every payment, accepted or not, with who, how and why; searchable, filterable, exportable. */
export default function MoneyTab() {
  const [st, setSt] = useState<St>("");
  const [provider, setProvider] = useState("");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const qNow = useDebounced(q.trim());
  const minNow = useDebounced(min);
  const maxNow = useDebounced(max);
  const [rows, setRows] = useState<Pay[] | null>(null);
  const [total, setTotal] = useState(0);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [showEvents, setShowEvents] = useState(false);

  const params = useCallback(
    (skip: number, extra: Record<string, string> = {}) => {
      const p = new URLSearchParams({ take: String(PAGE), skip: String(skip), ...extra });
      if (st) p.set("status", st);
      if (provider) p.set("provider", provider);
      if (qNow) p.set("q", qNow);
      if (from) p.set("from", from);
      if (to) p.set("to", to);
      if (minNow) p.set("min", minNow);
      if (maxNow) p.set("max", maxNow);
      return p;
    },
    [st, provider, qNow, from, to, minNow, maxNow]
  );

  useEffect(() => {
    let live = true;
    setRows(null);
    fetch(`/api/admin-panel/money?${params(0)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!live) return;
        setRows(d?.rows ?? []);
        setTotal(d?.total ?? 0);
        setTotals(d?.totals ?? null);
        setEvents(d?.events ?? []);
      })
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [params]);

  const loadMore = async () => {
    if (!rows) return;
    setMore(true);
    try {
      const r = await fetch(`/api/admin-panel/money?${params(rows.length)}`, { cache: "no-store" });
      if (r.ok) setRows([...rows, ...(await r.json()).rows]);
    } finally {
      setMore(false);
    }
  };
  const active = !!(st || provider || q || from || to || min || max);
  const reset = () => {
    setSt("");
    setProvider("");
    setQ("");
    setFrom("");
    setTo("");
    setMin("");
    setMax("");
  };

  return (
    <section className="mt-5">
      {totals && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Encaissé aujourd'hui" value={fmtDA(totals.paidToday)} />
          <Tile label="Encaissé ce mois" value={fmtDA(totals.paidMonth)} />
          <Tile label="Paiements réussis" value={fmtDA(totals.paid.amount)} hint={`${totals.paid.count} paiement(s)`} tone="text-s-free" />
          <Tile label="Échoués / annulés" value={String(totals.failed.count)} hint={`${fmtDA(totals.failed.amount)} non encaissés`} tone={totals.failed.count ? "text-s-danger" : ""} />
        </div>
      )}

      <div className="mt-5">
        <Tabs<St>
          label="Statut"
          value={st}
          onChange={setSt}
          options={[
            { value: "", label: "Tous" },
            { value: "paid", label: "Réussis", count: totals?.paid.count || undefined },
            { value: "problem", label: "Échoués / refusés", count: totals ? totals.failed.count + totals.rejected.count || undefined : undefined },
            { value: "pending", label: "En attente", count: totals?.pending.count || undefined },
          ]}
        />
      </div>

      <FilterBar
        q={q}
        setQ={setQ}
        placeholder="Restaurant, e-mail, offre, n° Chargily, n° de facture…"
        from={from}
        setFrom={setFrom}
        to={to}
        setTo={setTo}
        active={active}
        onReset={reset}
        count={total}
        csvHref={`/api/admin-panel/money?${params(0, { format: "csv" })}`}
        extra={
          <>
            <select aria-label="Mode de paiement" value={provider} onChange={(e) => setProvider(e.target.value)} className={fieldCls}>
              <option value="">Chargily + manuel</option>
              <option value="chargily">En ligne (Chargily)</option>
              <option value="manual">Manuel</option>
            </select>
            <input aria-label="Montant minimum" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} placeholder="Min DA" className={`${fieldCls} w-24`} />
            <input aria-label="Montant maximum" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} placeholder="Max DA" className={`${fieldCls} w-24`} />
          </>
        }
      />

      <div className="mt-4">
        {rows === null ? (
          <div className="h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
        ) : rows.length === 0 ? (
          <Empty icon="payments" title="Aucun paiement" body="Rien ne correspond à ces filtres." />
        ) : (
          <>
            <ul className="divide-y divide-s-line rounded-[16px] border border-s-line bg-s-surface">
              {rows.map((p) => {
                const s = STATUS[p.status] ?? { label: p.status, cls: "", icon: "help" };
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-start text-[14px] hover:bg-s-hover">
                      <Icon name={s.icon} size={20} className={s.cls} />
                      <span className="tabular w-36 text-[13px] text-s-ink-3">{fmtDate(p.createdAt)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{p.restaurant}</span>
                        <span className="text-s-ink-3">
                          {" "}
                          · {p.planId} · {CYCLE[p.cycle] ?? p.cycle}
                          {p.isUpgrade ? " · changement d'offre" : ""}
                        </span>
                      </span>
                      <span className="text-[12px] text-s-ink-3">{p.provider === "chargily" ? `Chargily${p.method ? ` · ${p.method}` : ""}` : `Manuel${p.method ? ` · ${p.method}` : ""}`}</span>
                      <span className={`w-24 text-[13px] ${s.cls}`}>{s.label}</span>
                      <span className="tabular w-28 text-end font-medium">{fmtDA(p.amount)}</span>
                    </button>
                    {open === p.id && (
                      <dl className="grid gap-x-8 gap-y-2 border-t border-s-line bg-s-raised px-5 py-4 text-[13px] sm:grid-cols-2">
                        <Info k="Restaurant" v={`${p.restaurant}${p.ownerEmail ? ` · ${p.ownerEmail}` : ""}`} />
                        <Info k="Créée" v={fmtDate(p.createdAt)} />
                        <Info k="Payée le" v={p.paidAt ? fmtDate(p.paidAt) : " - "} />
                        <Info k="Raison de l'échec" v={p.reason ? REASON[p.reason] ?? p.reason : " - "} />
                        <Info k="N° Chargily" v={p.checkoutId ?? " - "} mono />
                        <Info k="N° de facture" v={p.id} mono />
                        {p.reference && <Info k="Référence (ancien virement)" v={p.reference} mono />}
                        {p.checkoutUrl && p.status === "pending" && (
                          <div className="sm:col-span-2">
                            <a href={p.checkoutUrl} target="_blank" rel="noreferrer" className="text-s-accent underline">
                              Page de paiement du client
                            </a>
                          </div>
                        )}
                      </dl>
                    )}
                  </li>
                );
              })}
            </ul>
            {rows.length < total && (
              <div className="mt-4 text-center">
                <SButton onClick={loadMore} disabled={more}>
                  Afficher plus
                </SButton>
              </div>
            )}
          </>
        )}
      </div>

      <div className="mt-8">
        <button type="button" onClick={() => setShowEvents(!showEvents)} aria-expanded={showEvents} className="flex items-center gap-2 text-[14px] font-medium">
          <Icon name={showEvents ? "expand_less" : "expand_more"} size={20} />
          Événements d'argent et de changement d'offre ({events.length})
        </button>
        {showEvents && (
          <ul className="mt-3 divide-y divide-s-line rounded-[16px] border border-s-line bg-s-surface">
            {events.length === 0 && <li className="px-5 py-5 text-[14px] text-s-ink-3">Aucun événement.</li>}
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-5 py-3 text-[13px]">
                <span className="tabular w-36 text-s-ink-3">{fmtDate(e.createdAt)}</span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{e.restaurant ?? " - "}</span> · <span translate="no" className="tabular text-s-accent">{e.action}</span> · {e.actorName}
                  {e.detail && <span className="block break-words text-s-ink-2">{e.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

const REASON: Record<string, string> = { failed: "Paiement refusé (carte / banque)", canceled: "Annulé par le client", expired: "Lien expiré sans paiement", replaced: "Remplacé par une nouvelle demande", gateway: "Chargily n'a pas répondu" };

function Tile({ label, value, hint, tone = "" }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-[16px] border border-s-line bg-s-surface p-4">
      <p className="s-label !text-[10px] text-s-ink-3">{label}</p>
      <p className={`tabular font-dish mt-2 text-[26px] leading-none ${tone}`}>{value}</p>
      {hint && <p className="mt-1.5 text-[12px] text-s-ink-3">{hint}</p>}
    </div>
  );
}

function Info({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-s-ink-3">{k}</dt>
      <dd className={`break-all ${mono ? "tabular" : ""}`}>{v}</dd>
    </div>
  );
}
