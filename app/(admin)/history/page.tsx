"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, PageHeader } from "@/components/admin/AdminShell";
import { Drawer, Empty, Icon, SButton, StatusDot, Tabs } from "@/components/staff/ui";
import type { StaffOrder } from "@/components/staff/types";
import { useAdminT, type AdminKey } from "@/lib/admin/i18n";

type Status = "all" | "completed" | "cancelled";
const STATUS_KEY: Record<string, AdminKey> = {
  new: "statusNew",
  preparing: "statusPreparing",
  ready: "statusReady",
  completed: "statusCompleted",
  cancelled: "statusCancelled",
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function HistoryPage() {
  const { t, price, date, time } = useAdminT();
  const [from, setFrom] = useState(() => iso(new Date(Date.now() - 6 * 86400000)));
  const [to, setTo] = useState(() => iso(new Date()));
  const [status, setStatus] = useState<Status>("all");
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState<StaffOrder[] | null>(null);
  const [open, setOpen] = useState<StaffOrder | null>(null);

  const load = useCallback(async () => {
    setOrders(null);
    const p = new URLSearchParams({ from, to });
    if (status !== "all") p.set("status", status);
    try {
      const r = await fetch(`/api/orders?${p}`, { cache: "no-store" });
      setOrders(r.ok ? (await r.json()).orders ?? [] : []);
    } catch {
      setOrders([]);
    }
  }, [from, to, status]);

  useEffect(() => {
    load();
  }, [load]);

  const q = query.trim().toLowerCase();
  const rows = useMemo(
    () =>
      (orders ?? []).filter(
        (o) =>
          !q ||
          o.id.toLowerCase().includes(q) ||
          (o.table?.number ?? "").toLowerCase().includes(q) ||
          o.items.some((i) => i.name.toLowerCase().includes(q))
      ),
    [orders, q]
  );
  const revenue = rows.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);

  const exportCsv = () => {
    const head = ["date", "time", "order", "type", "table", "items", "total_dzd", "status", "paid"];
    const lines = rows.map((o) => [
      o.createdAt.slice(0, 10),
      time(o.createdAt),
      o.id.slice(-6).toUpperCase(),
      o.orderType ?? "",
      o.table?.number ?? "",
      o.items.map((i) => `${i.qty}x ${i.name}`).join(" | "),
      o.total,
      o.status,
      o.paidAt ? "yes" : "no",
    ]);
    const csv = [head, ...lines].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `naklo-orders-${from}_${to}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const input = "h-11 rounded-[10px] border border-s-line bg-s-surface px-3 text-[14px] text-s-ink focus:border-s-line-strong focus:outline-none";

  return (
    <div className="mx-auto max-w-[80rem]">
      <PageHeader
        title={t("history")}
        sub={
          orders ? (
            <span className="tabular">
              {t("orders", { n: rows.length })} · {price(revenue)}
            </span>
          ) : (
            t("loading")
          )
        }
        actions={
          <SButton onClick={exportCsv} disabled={!rows.length}>
            <Icon name="download" size={18} />
            {t("export")}
          </SButton>
        }
      />

      <div className="mb-5 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[12px] text-s-ink-3">
          {t("from")}
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={`${input} tabular`} />
        </label>
        <label className="flex flex-col gap-1 text-[12px] text-s-ink-3">
          {t("to")}
          <input type="date" value={to} min={from} max={iso(new Date())} onChange={(e) => setTo(e.target.value)} className={`${input} tabular`} />
        </label>
        <label className="flex h-11 min-w-[220px] flex-1 items-center gap-2 rounded-[10px] border border-s-line bg-s-surface px-3 focus-within:border-s-line-strong">
          <Icon name="search" size={20} className="text-s-ink-3" />
          <span className="sr-only">{t("search")}</span>
          <input
            type="search"
            name="history-search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
            className="h-full w-full bg-transparent text-[14px] placeholder:text-s-ink-3 focus:outline-none"
          />
        </label>
        <Tabs<Status>
          label={t("status")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: t("all") },
            { value: "completed", label: t("statusCompleted") },
            { value: "cancelled", label: t("statusCancelled") },
          ]}
        />
      </div>

      {orders === null ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-[12px] bg-s-surface" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty icon="history" title={t("noOrders")} />
      ) : (
        <Card>
          <table className="w-full text-[14px]">
            <thead className="hidden border-b border-s-line text-start text-[11px] uppercase tracking-[0.12em] text-s-ink-3 md:table-header-group">
              <tr>
                <th scope="col" className="px-5 py-3 text-start font-medium">{t("date")}</th>
                <th scope="col" className="px-3 py-3 text-start font-medium">#</th>
                <th scope="col" className="px-3 py-3 text-start font-medium">{t("type")}</th>
                <th scope="col" className="px-3 py-3 text-start font-medium">{t("details")}</th>
                <th scope="col" className="px-3 py-3 text-start font-medium">{t("status")}</th>
                <th scope="col" className="px-5 py-3 text-end font-medium">{t("total")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-s-line">
              {rows.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => setOpen(o)}
                  className="grid cursor-pointer grid-cols-[1fr_auto] gap-x-3 px-5 py-3 hover:bg-s-hover md:table-row md:p-0"
                >
                  <td className="tabular text-s-ink-2 md:px-5 md:py-3">
                    {date(o.createdAt, { day: "numeric", month: "short" })} · {time(o.createdAt)}
                  </td>
                  <td className="tabular hidden text-s-ink-3 md:table-cell md:px-3">#{o.id.slice(-4).toUpperCase()}</td>
                  <td className="order-3 md:order-none md:px-3">{o.table ? `${t("table")} ${o.table.number}` : t("takeaway")}</td>
                  <td className="order-5 col-span-2 truncate text-s-ink-3 md:order-none md:max-w-[320px] md:px-3">
                    <button type="button" className="text-start hover:underline" onClick={() => setOpen(o)}>
                      {o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                    </button>
                  </td>
                  <td className="order-4 md:order-none md:px-3">
                    <span className="inline-flex items-center gap-1.5 text-[13px] text-s-ink-2">
                      <StatusDot status={o.status} />
                      {t(STATUS_KEY[o.status] ?? "statusNew")}
                      {o.paidAt && <Icon name="payments" size={15} className="text-s-free" />}
                    </span>
                  </td>
                  <td className={`tabular order-2 text-end md:order-none md:px-5 ${o.status === "cancelled" ? "text-s-ink-3 line-through" : ""}`}>
                    {price(o.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Drawer open={!!open} onClose={() => setOpen(null)} label={t("details")} width={480}>
        {open && (
          <>
            <div className="flex items-start justify-between border-b border-s-line px-6 py-5">
              <div>
                <p className="tabular text-[12px] text-s-ink-3">
                  #{open.id.slice(-6).toUpperCase()} · {date(open.createdAt, { day: "numeric", month: "long", year: "numeric" })} · {time(open.createdAt)}
                </p>
                <h2 className="font-dish mt-1 text-[34px] leading-none">{open.table ? `${t("table")} ${open.table.number}` : t("takeaway")}</h2>
              </div>
              <button type="button" onClick={() => setOpen(null)} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
                <Icon name="close" size={22} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <p className="flex items-center gap-2 text-[13px] text-s-ink-2">
                <StatusDot status={open.status} />
                {t(STATUS_KEY[open.status] ?? "statusNew")} · {open.paidAt ? t("paid") : t("unpaid")}
              </p>
              <ul className="mt-4 divide-y divide-s-line border-y border-s-line">
                {open.items.map((it) => (
                  <li key={it.id} className="flex justify-between gap-3 py-3 text-[14px]">
                    <span className="min-w-0">
                      <span className="tabular me-2 text-s-ink-3">{it.qty}×</span>
                      {it.name}
                      {it.notes && <span className="block ps-6 text-[12px] text-s-ink-3">{it.notes}</span>}
                    </span>
                    <span className="tabular shrink-0">{price(it.price * it.qty)}</span>
                  </li>
                ))}
              </ul>
              {open.specialInstructions && <p className="mt-4 rounded-[10px] bg-s-raised px-3 py-2 text-[13px] text-s-ink-2">{open.specialInstructions}</p>}
              <div className="mt-5 flex items-baseline justify-between">
                <span className="s-label text-s-ink-3">{t("total")}</span>
                <span className="tabular font-dish text-[30px]">{price(open.total)}</span>
              </div>
            </div>
            <div className="border-t border-s-line px-6 py-4">
              <SButton className="w-full" onClick={() => window.open(`/receipt/${open.id}`, "_blank")}>
                <Icon name="receipt_long" size={18} />
                {t("receipt")}
              </SButton>
            </div>
          </>
        )}
      </Drawer>
    </div>
  );
}
