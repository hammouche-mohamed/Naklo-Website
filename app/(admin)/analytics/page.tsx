"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { BarList, ColumnChart, HeatGrid, SplitBar, StatTile } from "@/components/admin/charts";
import { Empty, Icon, Tabs } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";

type Range = "1" | "7" | "30" | "90" | "custom";
type Sort = "qty" | "revenue";
interface Data {
  days: number;
  range: { from: string; to: string };
  metrics: {
    revenue: number;
    orders: number;
    avgTicket: number;
    itemsPerOrder: number;
    cancelled: number;
    cancelRate: number;
    revenueTrend: number | null;
    ordersTrend: number | null;
    avgTrend: number | null;
    peakHour: number | null;
    bestDay: { date: string; revenue: number } | null;
  };
  daily: { date: string; revenue: number; orders: number }[];
  hourly: { hour: number; orders: number }[];
  heat: number[][];
  categories: { name: string; qty: number; revenue: number }[];
  items: { name: string; qty: number; revenue: number }[];
  slowItems: { name: string; category: string; qty: number; revenue: number }[];
  tables: { name: string; orders: number; revenue: number }[];
  mix: { dineIn: number; takeaway: number };
  prep: null | { count: number; avgMins: number; p90Mins: number; lateRate: number; late: number; byHour: { hour: number; avg: number; n: number }[]; slow: { name: string; avgMins: number; n: number }[] };
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return iso(d);
};

const toolBtn =
  "inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-s-line bg-s-surface px-3.5 text-[14px] text-s-ink hover:border-s-line-strong hover:bg-s-hover";
const dateField =
  "h-10 rounded-[10px] border border-s-line bg-s-surface px-3 text-[14px] text-s-ink focus:border-s-accent focus:outline-none";

export default function AnalyticsPage() {
  const { t, price, date, num, lang } = useAdminT();
  const { restaurant } = useAdmin();
  const [range, setRange] = useState<Range>("7");
  const [copied, setCopied] = useState(false);
  const [from, setFrom] = useState(daysAgo(13));
  const [to, setTo] = useState(daysAgo(0));
  const [sort, setSort] = useState<Sort>("qty");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  const validCustom = range !== "custom" || (!!from && !!to && from <= to);
  const query = range === "custom" ? `from=${from}&to=${to}` : `days=${range}`;

  useEffect(() => {
    if (!validCustom) return;
    setData(null);
    setFailed(false);
    fetch(`/api/admin/dashboard/analytics?${query}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setFailed(true));
  }, [query, validCustom]);

  const loc = lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-DZ";
  const short = (d: string) => new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", numberingSystem: "latn" }).format(new Date(d));
  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc, { weekday: "short" }).format(new Date(2024, 0, 1 + i))), // 2024-01-01 is a Monday
    [loc]
  );

  const daily = useMemo(
    () =>
      (data?.daily ?? []).map((d, i, arr) => ({
        label: (data?.days ?? 7) <= 7 ? new Intl.DateTimeFormat(loc, { weekday: "short" }).format(new Date(d.date)) : short(d.date),
        title: date(d.date, { weekday: "long", day: "numeric", month: "long" }),
        value: d.revenue,
        highlight: i === arr.length - 1,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, loc, date]
  );

  const span = useMemo(() => {
    const h = data?.hourly ?? [];
    const first = h.findIndex((x) => x.orders > 0);
    const last = h.length - 1 - [...h].reverse().findIndex((x) => x.orders > 0);
    return { lo: first === -1 ? 10 : Math.min(first, 10), hi: first === -1 ? 22 : Math.max(last, 22) };
  }, [data]);

  const hourly = useMemo(
    () =>
      (data?.hourly ?? []).slice(span.lo, span.hi + 1).map((x) => ({
        label: `${x.hour}h`,
        title: `${x.hour}:00 – ${x.hour + 1}:00`,
        value: x.orders,
        highlight: x.hour === data?.metrics.peakHour,
      })),
    [data, span]
  );

  const topItems = useMemo(() => [...(data?.items ?? [])].sort((a, b) => (sort === "qty" ? b.qty - a.qty : b.revenue - a.revenue)).slice(0, 10), [data, sort]);

  const periodLabel = data ? (data.range.from === data.range.to ? date(data.range.from, { weekday: "long", day: "numeric", month: "long" }) : `${short(data.range.from)} → ${short(data.range.to)}`) : "";

  const shareSummary = () => {
    if (!data) return;
    const top = data.items[0];
    const lines = [
      `${t("summaryHead", { name: restaurant?.name ?? "Naklo" })} · ${periodLabel}`,
      `${t("revenue")} : ${price(data.metrics.revenue)}`,
      `${t("ordersCount")} : ${num(data.metrics.orders)}`,
      `${t("avgTicket")} : ${price(data.metrics.avgTicket)}`,
      data.metrics.peakHour !== null ? `${t("peakHour")} : ${data.metrics.peakHour}:00` : "",
      top ? `${t("summaryTop")} : ${top.name} (×${num(top.qty)})` : "",
    ].filter(Boolean);
    // copied to the clipboard: paste it wherever you like (e-mail, notes...)
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  const empty = data && data.metrics.orders === 0;
  const th = "px-3 py-3 font-medium";

  return (
    <div className="mx-auto max-w-[80rem]">
      <PageHeader
        title={t("analytics")}
        sub={data ? `${periodLabel} · ${t("vsPrev")}` : t("vsPrev")}
        actions={
          <Tabs<Range>
            label={t("analytics")}
            value={range}
            onChange={setRange}
            options={[
              { value: "1", label: t("range1") },
              { value: "7", label: t("range7") },
              { value: "30", label: t("range30") },
              { value: "90", label: t("range90") },
              { value: "custom", label: t("rangeCustom") },
            ]}
          />
        }
      />

      <div className="-mt-2 mb-6 flex min-w-0 flex-wrap items-center gap-2 print:hidden">
        {range === "custom" && (
          <>
            <label className="flex items-center gap-2 text-[13px] text-s-ink-2">
              {t("rangeFrom")}
              <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={dateField} />
            </label>
            <label className="flex items-center gap-2 text-[13px] text-s-ink-2">
              {t("rangeTo")}
              <input type="date" value={to} min={from || undefined} max={daysAgo(0)} onChange={(e) => setTo(e.target.value)} className={dateField} />
            </label>
          </>
        )}
        <span className="flex-1" />
        <button type="button" onClick={shareSummary} disabled={!data} className={`${toolBtn} disabled:opacity-50`}>
          <Icon name={copied ? "check" : "content_copy"} size={18} />
          {copied ? t("copied") : t("shareSummary")}
        </button>
        <a href={validCustom ? `/api/admin/dashboard/analytics/export?${query}&lang=${lang}` : undefined} className={`${toolBtn} ${validCustom ? "" : "pointer-events-none opacity-50"}`}>
          <Icon name="download" size={18} />
          {t("exportExcel")}
        </a>
        <button type="button" onClick={() => window.print()} className={toolBtn}>
          <Icon name="print" size={18} />
          {t("print")}
        </button>
      </div>

      {failed ? (
        <Empty icon="cloud_off" title={t("failed")} />
      ) : !data ? (
        <div className="grid gap-3 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-[16px] bg-s-surface" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatTile label={t("revenue")} value={price(data.metrics.revenue)} trend={data.metrics.revenueTrend} />
            <StatTile label={t("ordersCount")} value={num(data.metrics.orders)} trend={data.metrics.ordersTrend} hint={data.metrics.orders ? `${data.metrics.itemsPerOrder} ${t("itemsPerOrder").toLowerCase()}` : undefined} />
            <StatTile label={t("avgTicket")} value={price(data.metrics.avgTicket)} trend={data.metrics.avgTrend} />
            <StatTile label={t("peakHour")} value={data.metrics.peakHour === null ? " - " : `${data.metrics.peakHour}:00`} />
            <StatTile
              label={t("bestDay")}
              value={data.metrics.bestDay ? short(data.metrics.bestDay.date) : " - "}
              hint={data.metrics.bestDay ? price(data.metrics.bestDay.revenue) : undefined}
            />
            <StatTile label={t("cancelledOrders")} value={num(data.metrics.cancelled)} hint={data.metrics.cancelled ? t("cancelRateHint", { n: data.metrics.cancelRate }) : undefined} />
          </div>

          {empty ? (
            <div className="mt-6">
              <Empty icon="monitoring" title={t("noData")} />
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card title={t("revenueByDay")} className="lg:col-span-2">
                <div className="px-5 pb-4 pt-6">
                  <ColumnChart data={daily} format={price} caption={t("revenueByDay")} height={240} labelEvery={data.days <= 7 ? 1 : Math.ceil(data.days / 7)} />
                </div>
              </Card>

              <Card title={t("busyTimes")} className="lg:col-span-2">
                <div className="px-5 pb-4 pt-5">
                  <HeatGrid
                    grid={data.heat}
                    rowLabels={weekdays}
                    fromHour={span.lo}
                    toHour={span.hi}
                    caption={t("busyTimes")}
                    readout={(row, h, n) => `${row} ${h}:00 – ${h + 1}:00 · ${t("orders", { n })}`}
                    legend={{ less: t("heatLess"), more: t("heatMore") }}
                  />
                </div>
              </Card>

              <Card title={t("ordersByHour")}>
                <div className="px-5 pb-4 pt-6">
                  <ColumnChart data={hourly} format={(n) => t("orders", { n })} caption={t("ordersByHour")} height={200} labelEvery={2} />
                </div>
              </Card>

              <Card title={t("orderMix")}>
                <div className="p-5">
                  <SplitBar a={{ label: t("dineIn"), value: data.mix.dineIn }} b={{ label: t("takeaway"), value: data.mix.takeaway }} format={price} />
                </div>
                <div className="border-t border-s-line p-5">
                  <h3 className="s-label mb-4 text-s-ink-3">{t("byCategory")}</h3>
                  <BarList caption={t("byCategory")} data={data.categories.slice(0, 6).map((c) => ({ label: c.name, value: c.revenue }))} format={price} />
                </div>
              </Card>

              <Card
                title={t("topDishes")}
                className="lg:col-span-2"
                action={
                  <Tabs<Sort>
                    label={t("sortBy")}
                    value={sort}
                    onChange={setSort}
                    options={[
                      { value: "qty", label: t("qtySold") },
                      { value: "revenue", label: t("revenue") },
                    ]}
                  />
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-[14px]">
                    <thead className="border-b border-s-line text-[11px] uppercase tracking-[0.12em] text-s-ink-3">
                      <tr>
                        <th scope="col" className="w-10 px-5 py-3 text-start font-medium">#</th>
                        <th scope="col" className={`${th} text-start`}>{t("name")}</th>
                        <th scope="col" className={`${th} text-end`}>{t("qtySold")}</th>
                        <th scope="col" className={`${th} text-end`}>{t("revenue")}</th>
                        <th scope="col" className="hidden px-5 py-3 text-end font-medium sm:table-cell">{t("share")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-s-line">
                      {topItems.map((it, i) => (
                        <tr key={it.name}>
                          <td className="tabular px-5 py-3 text-s-ink-3">{i + 1}</td>
                          <td className="px-3 py-3">{it.name}</td>
                          <td className="tabular px-3 py-3 text-end">{num(it.qty)}</td>
                          <td className="tabular px-3 py-3 text-end">{price(it.revenue)}</td>
                          <td className="tabular hidden px-5 py-3 text-end text-s-ink-3 sm:table-cell">{data.metrics.revenue ? Math.round((it.revenue / data.metrics.revenue) * 100) : 0}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {data.prep && (
                <Card title={t("prepTime")} className="lg:col-span-2">
                  <div className="grid grid-cols-3 divide-x divide-s-line border-b border-s-line text-center rtl:divide-x-reverse">
                    {[
                      [t("prepAvg"), `${data.prep.avgMins} min`],
                      [t("prepP90"), `${data.prep.p90Mins} min`],
                      [t("prepLateRate", { n: data.prep.late }), `${data.prep.lateRate}%`],
                    ].map(([label, value]) => (
                      <div key={label} className="px-3 py-5">
                        <p className="s-label !text-[10px] text-s-ink-3">{label}</p>
                        <p className="font-dish tabular mt-2 text-[28px] leading-none sm:text-[34px]">{value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-6 p-5 lg:grid-cols-2">
                    <div>
                      <h3 className="s-label mb-3 text-s-ink-3">{t("prepByHour")}</h3>
                      <ColumnChart
                        data={data.prep.byHour.map((h) => ({ label: `${h.hour}h`, title: `${h.hour}:00 · ${h.n}`, value: h.avg, highlight: h.avg === Math.max(...data.prep!.byHour.map((x) => x.avg)) }))}
                        format={(n) => `${n} min`}
                        caption={t("prepByHour")}
                        height={170}
                        labelEvery={2}
                      />
                    </div>
                    <div>
                      <h3 className="s-label mb-3 text-s-ink-3">{t("prepSlow")}</h3>
                      {data.prep.slow.length === 0 ? (
                        <p className="text-[14px] text-s-ink-3">{t("noData")}</p>
                      ) : (
                        <BarList caption={t("prepSlow")} data={data.prep.slow.map((s) => ({ label: s.name, value: s.avgMins, sub: `×${s.n}` }))} format={(n) => `${n} min`} />
                      )}
                    </div>
                  </div>
                </Card>
              )}

              <Card title={t("slowDishes")}>
                <p className="px-5 pt-4 text-[13px] text-s-ink-3">{t("slowHint")}</p>
                <ul className="divide-y divide-s-line px-5 pb-2 pt-2">
                  {data.slowItems.map((it) => (
                    <li key={it.name} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                      <span className="min-w-0">
                        <span className="block truncate">{it.name}</span>
                        <span className="block truncate text-[12px] text-s-ink-3">{it.category}</span>
                      </span>
                      <span className={`tabular shrink-0 ${it.qty === 0 ? "text-s-danger" : "text-s-ink-2"}`}>{it.qty === 0 ? t("soldNone") : `×${num(it.qty)}`}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card title={t("byTable")}>
                <div className="p-5">
                  {data.tables.length === 0 ? (
                    <p className="text-[14px] text-s-ink-3">{t("noData")}</p>
                  ) : (
                    <BarList caption={t("byTable")} data={data.tables.map((x) => ({ label: `${t("table")} ${x.name}`, value: x.revenue, sub: t("orders", { n: x.orders }) }))} format={price} />
                  )}
                </div>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
