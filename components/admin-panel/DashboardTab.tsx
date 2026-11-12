"use client";

import { useEffect, useState } from "react";
import { StatTile } from "@/components/admin/charts";
import { Icon } from "@/components/staff/ui";

interface Dash {
  totals: { restaurants: number; mrr: number; states: { trial: number; active: number; grace: number; expired: number; suspended: number; paused: number }; pendingPayments: number; trialConversion: number | null; endedTrials: number };
  weeks: { start: string; signups: number }[];
  months: { month: string; revenue: number }[];
  alerts: { restaurantId: string; name: string; kind: string; severity: "high" | "medium" | "low"; detail: string }[];
  healthDays: number;
}

const da = (n: number) => `${new Intl.NumberFormat("fr-DZ", { numberingSystem: "latn" }).format(n)} DA`;
const SEV = { high: "text-s-danger", medium: "text-s-warn", low: "text-s-ink-3" } as const;

function alertText(a: Dash["alerts"][number], days: number) {
  switch (a.kind) {
    case "no_orders": return a.detail === "never" ? `Aucune commande depuis l’inscription (seuil : ${days} j)` : `Aucune commande depuis ${a.detail} jours`;
    case "trial_ending": return `L’essai se termine dans ${a.detail} j`;
    case "ending_soon": return `L’abonnement se termine dans ${a.detail} j`;
    case "grace": return `En période de grâce (${a.detail} j restants)`;
    case "expired_recent": return `Abonnement expiré il y a ${a.detail} j`;
    case "pending_invoice": return `Paiement en attente depuis ${a.detail} j`;
    default: return a.kind;
  }
}

/** One series, one colour; the values are written on the bars and in the aria-label. */
function Bars({ rows, fmt }: { rows: { label: string; value: number }[]; fmt: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="flex h-40 items-end gap-2" role="img" aria-label={rows.map((r) => `${r.label} : ${fmt(r.value)}`).join(", ")}>
      {rows.map((r) => (
        <div key={r.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${r.label} : ${fmt(r.value)}`}>
          <span className="tabular text-[11px] text-s-ink-3">{r.value ? fmt(r.value) : ""}</span>
          <div className="w-full max-w-9 rounded-t-[6px] bg-s-accent" style={{ height: `${Math.max(r.value ? 4 : 1, (r.value / max) * 100)}%`, opacity: r.value ? 1 : 0.25 }} />
          <span className="tabular text-[11px] text-s-ink-3">{r.label}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardTab({ onOpenRestaurant }: { onOpenRestaurant: (id: string) => void }) {
  const [d, setD] = useState<Dash | null>(null);
  useEffect(() => {
    fetch("/api/admin-panel/dashboard", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then(setD).catch(() => {});
  }, []);
  if (!d) return <div className="mt-5 h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;
  const s = d.totals.states;
  const short = (iso: string) => new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", numberingSystem: "latn" }).format(new Date(iso));
  const month = (m: string) => new Intl.DateTimeFormat("fr-DZ", { month: "short" }).format(new Date(`${m}-01`));
  return (
    <section className="mt-5 space-y-8">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="En essai" value={String(s.trial)} hint={d.totals.trialConversion === null ? "Pas encore de conversion mesurable" : `${d.totals.trialConversion} % passent en payant (${d.totals.endedTrials} essais finis)`} />
        <StatTile label="Abonnés actifs" value={String(s.active)} hint={`${s.grace} en grâce`} />
        <StatTile label="Expirés / suspendus" value={`${s.expired} / ${s.suspended}`} hint={`${s.paused} en pause`} />
        <StatTile label="Revenu mensuel récurrent" value={da(d.totals.mrr)} />
      </div>

      <div>
        <h2 className="font-dish text-[26px] leading-none">À surveiller</h2>
        {d.alerts.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-[14px] text-s-ink-3"><Icon name="check_circle" size={18} />Tout va bien : aucun restaurant ne demande d’attention.</p>
        ) : (
          <ul className="mt-3 divide-y divide-s-line rounded-[14px] border border-s-line">
            {d.alerts.map((a, i) => (
              <li key={i}>
                <button type="button" onClick={() => onOpenRestaurant(a.restaurantId)} className="flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-s-hover">
                  <Icon name={a.severity === "high" ? "error" : "warning"} size={20} className={SEV[a.severity]} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{a.name}</span>
                    <span className="block text-[13px] text-s-ink-3">{alertText(a, d.healthDays)}</span>
                  </span>
                  <Icon name="chevron_right" size={20} className="text-s-ink-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="font-dish text-[26px] leading-none">Inscriptions par semaine</h2>
          <div className="mt-4"><Bars rows={d.weeks.map((w) => ({ label: short(w.start), value: w.signups }))} fmt={(n) => String(n)} /></div>
        </div>
        <div>
          <h2 className="font-dish text-[26px] leading-none">Encaissements par mois</h2>
          <div className="mt-4"><Bars rows={d.months.map((m) => ({ label: month(m.month), value: m.revenue }))} fmt={(n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n))} /></div>
        </div>
      </div>
    </section>
  );
}
