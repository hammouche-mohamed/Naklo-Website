"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, PageHeader, useAdmin } from "@/components/admin/AdminShell";
import OnboardingCard from "@/components/admin/OnboardingCard";
import { ColumnChart, StatTile } from "@/components/admin/charts";
import { QrSvg, QrAddressNotice, downloadQrPng } from "@/components/admin/Qr";
import { takeawayUrl } from "@/lib/publicUrl";
import { Icon, LoadFailed, SButton, StatusDot, useStaffToast } from "@/components/staff/ui";
import type { StaffOrder, StaffTable } from "@/components/staff/types";
import { useAdminT, type AdminKey } from "@/lib/admin/i18n";
import { minutesSince } from "@/lib/staff/i18n";

interface Today {
  revenue: number;
  orders: number;
  topItems: { name: string; qty: number; revenue: number }[];
}
interface Analytics {
  metrics: { revenue: number; orders: number; avgTicket: number; revenueTrend: number | null; ordersTrend: number | null; avgTrend: number | null };
  daily: { date: string; revenue: number; orders: number }[];
}
interface StockItem {
  id: string;
  name: string;
  stock: number | null;
  lowThreshold?: number | null;
  unit?: string | null;
}

const STATUS_KEY: Record<string, AdminKey> = { new: "statusNew", preparing: "statusPreparing", ready: "statusReady" };

export default function DashboardPage() {
  const { t, price, date, lang } = useAdminT();
  const { restaurant } = useAdmin();
  const toast = useStaffToast();
  const [today, setToday] = useState<Today | null>(null);
  const [week, setWeek] = useState<Analytics | null>(null);
  const [tables, setTables] = useState<StaffTable[]>([]);
  const [live, setLive] = useState<StaffOrder[]>([]);
  const [stock, setStock] = useState<StockItem[]>([]);

  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const get = (u: string) => fetch(u, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [d, a, tb, o, s] = await Promise.all([
      get("/api/admin/dashboard"),
      get("/api/admin/dashboard/analytics?days=7"),
      get("/api/admin/tables"),
      get("/api/kitchen/orders?status=active"),
      restaurant?.settings?.stockEnabled === true ? get("/api/admin/inventory") : Promise.resolve(null),
    ]);
    // the first load gave nothing at all: say so, instead of showing dashes and a grey chart for ever
    setFailed(!d && !a);
    if (d?.stats) setToday(d.stats);
    if (a?.metrics) setWeek(a);
    if (tb?.tables) setTables(tb.tables);
    if (o?.orders) setLive(o.orders);
    if (s?.items) setStock(s.items);
  }, [restaurant?.settings?.stockEnabled]);

  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 15000);
    return () => clearInterval(id);
  }, [load]);

  const busy = tables.filter((x) => x.status === "occupied").length;
  const low = stock.filter((i) => i.stock !== null && i.stock <= (i.lowThreshold ?? 3));
  const hour = new Date().getHours();
  const shareUrl = restaurant?.slug ? takeawayUrl(restaurant.slug, restaurant.qrBaseUrl) : "";

  const chart = useMemo(
    () =>
      (week?.daily ?? []).map((d, i, arr) => ({
        label: new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-DZ", { weekday: "short" }).format(new Date(d.date)),
        title: date(d.date, { weekday: "long", day: "numeric", month: "short" }),
        value: d.revenue,
        highlight: i === arr.length - 1,
      })),
    [week, lang, date]
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.show(t("copied"));
    } catch {
      toast.show(t("failed"), "error");
    }
  };

  return (
    <div className="mx-auto max-w-[80rem]">
      <PageHeader
        title={`${hour < 17 ? t("goodMorning") : t("goodEvening")}${restaurant ? `, *${restaurant.name.replaceAll("*", "")}*` : ""}`}
        sub={date(new Date(), { weekday: "long", day: "numeric", month: "long" })}
        actions={
          <Link href="/orders" className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-s-accent px-4 text-[14px] font-medium text-s-on-accent hover:brightness-110">
            <Icon name="receipt_long" size={18} />
            {t("liveOrders")}
            {live.length > 0 && <span className="tabular rounded-full bg-black/15 px-2 text-[12px]">{live.length}</span>}
          </Link>
        }
      />

      <OnboardingCard />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t("revenueToday")} value={today ? price(today.revenue) : " - "} />
        <StatTile label={t("ordersToday")} value={today ? String(today.orders) : " - "} />
        <StatTile
          label={t("avgTicket")}
          value={week ? price(week.metrics.avgTicket) : " - "}
          trend={week?.metrics.avgTrend}
          hint={t("last7")}
        />
        <StatTile label={t("tablesBusy")} value={`${busy} / ${tables.length}`} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card
            title={t("last7")}
            action={
              week && (
                <span className="tabular text-[13px] text-s-ink-2">
                  {price(week.metrics.revenue)}
                  {week.metrics.revenueTrend !== null && (
                    <span className={`ms-2 ${week.metrics.revenueTrend >= 0 ? "text-s-free" : "text-s-danger"}`}>
                      {week.metrics.revenueTrend >= 0 ? "↑" : "↓"} {Math.abs(Math.round(week.metrics.revenueTrend))}%
                    </span>
                  )}
                </span>
              )
            }
          >
            <div className="px-5 pb-4 pt-6">
              {week ? <ColumnChart data={chart} format={price} caption={t("revenueByDay")} /> : failed ? <LoadFailed onRetry={load} /> : <div className="h-[220px] animate-pulse rounded-[10px] bg-s-raised" />}
            </div>
          </Card>

          <Card
            title={t("rightNow")}
            action={
              <Link href="/orders" className="-my-2 py-2 text-[13px] text-s-accent hover:underline">
                {t("seeAll")}
              </Link>
            }
          >
            {live.length === 0 ? (
              <p className="px-5 py-8 text-center text-[14px] text-s-ink-3">{t("nothingLive")}</p>
            ) : (
              <ul className="divide-y divide-s-line">
                {live.slice(0, 6).map((o) => (
                  <li key={o.id} className="flex items-center gap-4 px-5 py-3">
                    <span className="font-dish w-24 shrink-0 text-[20px]">
                      {o.table ? `${t("table")} ${o.table.number}` : t("takeaway")}
                    </span>
                    <span className="min-w-0 flex-1 text-[13px] leading-snug text-s-ink-2 line-clamp-2">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-s-ink-2">
                      <StatusDot status={o.status} pulse={o.status === "ready"} />
                      {t(STATUS_KEY[o.status] ?? "statusNew")}
                    </span>
                    <span className="tabular hidden w-14 shrink-0 text-end text-[12px] text-s-ink-3 sm:block">{t("minutes", { n: minutesSince(o.createdAt) })}</span>
                    <span className="tabular hidden w-24 shrink-0 text-end text-[13px] sm:block">{price(o.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card title={t("shareTitle")}>
            {shareUrl && <div className="px-5 pt-5"><QrAddressNotice url={shareUrl} /></div>}
            <div className="flex gap-4 p-5">
              {shareUrl && <QrSvg value={shareUrl} size={104} className="shrink-0 border border-s-line" />}
              <div className="min-w-0">
                <p className="text-[13px] leading-relaxed text-s-ink-2">{t("shareBody")}</p>
                <p className="mt-2 break-all text-[13px] text-s-ink" translate="no">
                  {shareUrl.replace(/^https?:\/\//, "")}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-s-line px-5 py-3">
              <SButton size="sm" onClick={copy} disabled={!shareUrl}>
                <Icon name="content_copy" size={16} />
                {t("copy")}
              </SButton>
              <SButton size="sm" onClick={() => downloadQrPng(shareUrl, `naklo-${restaurant?.slug}-takeaway.png`)} disabled={!shareUrl}>
                <Icon name="download" size={16} />
                QR
              </SButton>
              <a href={shareUrl} target="_blank" rel="noreferrer" className="ms-auto inline-flex min-h-9 items-center gap-1.5 px-2 text-[13px] text-s-accent hover:underline">
                {t("openMenu")}
                <Icon name="open_in_new" size={15} />
              </a>
            </div>
          </Card>

          <Card title={t("topToday")}>
            {!today || today.topItems.length === 0 ? (
              <p className="px-5 py-6 text-[14px] text-s-ink-3">{t("noSalesYet")}</p>
            ) : (
              <ol className="divide-y divide-s-line">
                {today.topItems.map((it, i) => (
                  <li key={it.name} className="flex items-center gap-3 px-5 py-2.5 text-[14px]">
                    <span className="tabular w-5 text-s-ink-3">{i + 1}</span>
                    <span className="min-w-0 flex-1 break-words">{it.name}</span>
                    <span className="tabular text-s-ink-3">×{it.qty}</span>
                    <span className="tabular w-24 text-end text-s-ink-2">{price(it.revenue)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          {restaurant?.settings?.stockEnabled === true && (
            <Card
              title={t("lowStock")}
              action={
                <Link href="/stock" className="text-[13px] text-s-accent hover:underline">
                  {t("stock")}
                </Link>
              }
            >
              {low.length === 0 ? (
                <p className="flex items-center gap-2 px-5 py-5 text-[14px] text-s-ink-3">
                  <Icon name="check_circle" size={18} className="text-s-free" />
                  {t("allGood")}
                </p>
              ) : (
                <ul className="divide-y divide-s-line">
                  {low.map((i) => (
                    <li key={i.id} className="flex items-center justify-between px-5 py-2.5 text-[14px]">
                      <span>{i.name}</span>
                      <span className="tabular text-s-danger">
                        {i.stock} {i.unit ?? ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>
      {toast.node}
    </div>
  );
}
