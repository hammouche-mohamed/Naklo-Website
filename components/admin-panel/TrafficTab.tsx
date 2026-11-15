"use client";

import { useEffect, useMemo, useState } from "react";
import { Empty, Icon, Tabs } from "@/components/staff/ui";
import { fieldCls, fmtDate, fmtNum, useDebounced } from "@/components/admin-panel/FilterBar";

interface Row {
  id: string;
  name: string;
  plan: string;
  trial: boolean;
  active: boolean;
  menuViews: number;
  orders: number;
  signIns: number;
  lastOrder: string | null;
  lastSignIn: string | null;
}
interface Day {
  day: string;
  menuViews: number;
  orders: number;
  signIns: number;
}
type Sort = "menuViews" | "orders" | "signIns" | "lastOrder" | "lastSignIn";

/** How busy each restaurant is: guests opening the menu, orders, staff sign-ins, and who has gone quiet. */
export default function TrafficTab() {
  const [days, setDays] = useState<"7" | "30" | "90">("7");
  const [q, setQ] = useState("");
  const qNow = useDebounced(q.trim());
  const [sort, setSort] = useState<Sort>("menuViews");
  const [data, setData] = useState<{ rows: Row[]; series: Day[]; total: { menuViews: number; orders: number; signIns: number }; silent: number } | null>(null);

  useEffect(() => {
    let live = true;
    setData(null);
    fetch(`/api/admin-panel/traffic?days=${days}${qNow ? `&q=${encodeURIComponent(qNow)}` : ""}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && setData(d))
      .catch(() => live && setData(null));
    return () => {
      live = false;
    };
  }, [days, qNow]);

  const rows = useMemo(() => {
    if (!data) return [];
    const val = (r: Row) => (sort === "lastOrder" || sort === "lastSignIn" ? (r[sort] ? new Date(r[sort] as string).getTime() : 0) : r[sort]);
    return [...data.rows].sort((a, b) => val(b) - val(a));
  }, [data, sort]);
  const peak = Math.max(1, ...(data?.series.map((d) => d.menuViews) ?? [1]));

  const Th = ({ k, children }: { k: Sort; children: string }) => (
    <th scope="col" className="px-3 py-2.5 text-end font-normal">
      <button type="button" onClick={() => setSort(k)} className={`inline-flex items-center gap-1 ${sort === k ? "text-s-ink" : "text-s-ink-3"} hover:text-s-ink`}>
        {children}
        {sort === k && <Icon name="arrow_downward" size={14} />}
      </button>
    </th>
  );

  return (
    <section className="mt-5">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs<"7" | "30" | "90"> label="Période" value={days} onChange={setDays} options={[{ value: "7", label: "7 jours" }, { value: "30", label: "30 jours" }, { value: "90", label: "90 jours" }]} />
        <span className="flex-1" />
        <div className="relative min-w-[14rem]">
          <Icon name="search" size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-s-ink-3" />
          <input aria-label="Chercher un restaurant" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un restaurant…" autoComplete="off" className={`${fieldCls} w-full ps-10`} />
        </div>
      </div>

      {!data ? (
        <div className="mt-5 h-64 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Menus ouverts" value={fmtNum(data.total.menuViews)} />
            <Tile label="Commandes" value={fmtNum(data.total.orders)} />
            <Tile label="Connexions du personnel" value={fmtNum(data.total.signIns)} />
            <Tile label="Restaurants silencieux" value={String(data.silent)} hint="aucun menu ouvert, aucune commande" tone={data.silent ? "text-s-busy" : ""} />
          </div>

          <figure className="mt-5 rounded-[16px] border border-s-line bg-s-surface p-5">
            <figcaption className="s-label mb-3 text-s-ink-3">Menus ouverts par jour</figcaption>
            <div className="flex h-28 items-end gap-1" role="img" aria-label="Menus ouverts par jour">
              {data.series.map((d) => (
                <div key={d.day} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${d.day} · ${d.menuViews} menus · ${d.orders} commandes`}>
                  <div className="w-full rounded-t-[4px] bg-s-data-1" style={{ height: `${Math.max(2, (d.menuViews / peak) * 100)}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-s-ink-3">
              <span>{data.series[0]?.day}</span>
              <span>{data.series[data.series.length - 1]?.day}</span>
            </div>
          </figure>

          {rows.length === 0 ? (
            <div className="mt-5">
              <Empty icon="monitoring" title="Aucun restaurant" body="Rien ne correspond à cette recherche." />
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto rounded-[16px] border border-s-line bg-s-surface">
              <table className="w-full min-w-[40rem] text-[14px]">
                <thead className="border-b border-s-line text-[12px]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-start font-normal text-s-ink-3">
                      Restaurant
                    </th>
                    <Th k="menuViews">Menus</Th>
                    <Th k="orders">Commandes</Th>
                    <Th k="signIns">Connexions</Th>
                    <Th k="lastOrder">Dernière commande</Th>
                    <Th k="lastSignIn">Dernière connexion</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-s-line">
                  {rows.map((r) => (
                    <tr key={r.id} className={r.active ? "" : "opacity-50"}>
                      <td className="px-4 py-2.5">
                        <span className="font-medium">{r.name}</span>
                        <span className="ms-2 text-[12px] text-s-ink-3">
                          {r.plan}
                          {r.trial ? " · essai" : ""}
                          {r.active ? "" : " · suspendu"}
                        </span>
                      </td>
                      <td className="tabular px-3 py-2.5 text-end">{fmtNum(r.menuViews)}</td>
                      <td className="tabular px-3 py-2.5 text-end">{fmtNum(r.orders)}</td>
                      <td className="tabular px-3 py-2.5 text-end">{fmtNum(r.signIns)}</td>
                      <td className="tabular px-3 py-2.5 text-end text-[13px] text-s-ink-2">{fmtDate(r.lastOrder)}</td>
                      <td className="tabular px-3 py-2.5 text-end text-[13px] text-s-ink-2">{fmtDate(r.lastSignIn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Tile({ label, value, hint, tone = "" }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-[16px] border border-s-line bg-s-surface p-4">
      <p className="s-label !text-[10px] text-s-ink-3">{label}</p>
      <p className={`tabular font-dish mt-2 text-[26px] leading-none ${tone}`}>{value}</p>
      {hint && <p className="mt-1.5 text-[12px] text-s-ink-3">{hint}</p>}
    </div>
  );
}
