"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { Empty, Icon, SButton, Tabs, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm } from "@/lib/confirm";
import { telLink } from "@/lib/phone";

type Sort = "recent" | "spent" | "orders";
interface Customer {
  id: string;
  phone: string;
  name: string | null;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}
interface Data {
  customers: Customer[];
  summary: { count: number; totalSpent: number; active30: number };
}

/** Customers who left their phone number with a takeaway order. */
export default function CustomersPage() {
  const { t, price, date, num } = useAdminT();
  const { restaurant } = useAdmin();
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [sort, setSort] = useState<Sort>("recent");
  const [q, setQ] = useState("");
  const [data, setData] = useState<Data | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/customers?sort=${sort}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`, { cache: "no-store" });
      setData(r.ok ? await r.json() : { customers: [], summary: { count: 0, totalSpent: 0, active30: 0 } });
    } catch {
      setData({ customers: [], summary: { count: 0, totalSpent: 0, active30: 0 } });
    }
  }, [sort, q]);
  useEffect(() => {
    const id = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(id);
  }, [load, q]);

  const forget = async (c: Customer) => {
    if (!(await confirm({ title: t("custForgetQ", { name: c.name || c.phone }), body: t("custForgetBody"), confirmLabel: t("custForget"), danger: true }))) return;
    const res = await fetch(`/api/admin/customers?id=${c.id}`, { method: "DELETE" });
    toast.show(res.ok ? t("saved") : t("failed"), res.ok ? "ok" : "error");
    load();
  };

  // A spreadsheet-friendly export (semicolons, UTF-8 BOM) so French Excel opens it correctly
  const exportCsv = () => {
    const cell = (v: string | number) => (/[";\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
    const rows = [[t("name"), t("phone"), t("ordersCount"), t("custSpentWord"), t("custLast")].map(cell).join(";")];
    (data?.customers ?? []).forEach((c) => rows.push([c.name ?? "", c.phone, c.ordersCount, c.totalSpent, c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString("fr-FR") : ""].map(cell).join(";")));
    const blob = new Blob(["﻿" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "naklo-clients.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  return (
    <div className="mx-auto max-w-[64rem]">
      <PageHeader
        title={t("customersTitle")}
        sub={data ? t("customersSub", { n: data.summary.count }) : undefined}
        actions={
          <SButton onClick={exportCsv} disabled={!data?.customers.length}>
            <Icon name="download" size={18} />
            {t("custExport")}
          </SButton>
        }
      />

      {data && data.summary.count > 0 && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            [t("customersNav"), num(data.summary.count)],
            [t("custActive30"), num(data.summary.active30)],
            [t("custTotal"), price(data.summary.totalSpent)],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-[14px] border border-s-line bg-s-surface p-4 last:col-span-2 sm:last:col-span-1">
              <p className="s-label !text-[10px] text-s-ink-3">{label}</p>
              <p className="font-dish tabular mt-2 text-[26px] leading-none sm:text-[32px]">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex h-11 w-full items-center gap-2 rounded-[10px] border border-s-line bg-s-surface px-3 focus-within:border-s-line-strong sm:w-[320px]">
          <Icon name="search" size={20} className="text-s-ink-3" />
          <span className="sr-only">{t("custSearch")}</span>
          <input type="search" name="cust-search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("custSearch")} className="h-full w-full bg-transparent text-[14px] focus:outline-none" />
        </label>
        <Tabs<Sort>
          label={t("customersTitle")}
          value={sort}
          onChange={setSort}
          options={[
            { value: "recent", label: t("custSortRecent") },
            { value: "spent", label: t("custSortSpent") },
            { value: "orders", label: t("custSortOrders") },
          ]}
        />
      </div>

      {data === null ? (
        <div className="mt-6 h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : data.customers.length === 0 ? (
        <div className="mt-6">
          {q.trim() ? <Empty icon="search_off" title={t("ingNoMatch")} /> : <Empty icon="groups" title={t("custNone")} body={t("custNoneBody")} />}
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-s-line overflow-hidden rounded-[14px] border border-s-line bg-s-surface">
          {data.customers.map((c) => (
            <li key={c.id} className="flex items-center gap-x-3 sm:gap-x-4 gap-y-2 px-5 py-4">
              <span className="font-dish grid h-11 w-11 shrink-0 max-[419px]:hidden place-items-center rounded-full bg-s-accent-soft text-[22px] text-s-accent">{(c.name || "#").charAt(0).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-medium">{c.name || t("custNoName")}</p>
                <p className="tabular text-[13px] text-s-ink-3">
                  {c.phone} · {t("custOrders", { n: c.ordersCount })} · {price(c.totalSpent)}
                  {c.lastOrderAt && ` · ${t("custLast")} ${date(c.lastOrderAt, { day: "numeric", month: "short" })}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <a href={telLink(c.phone)} aria-label={`${t("custCall")} ${c.name || c.phone}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                  <Icon name="call" size={17} />
                </a>
                <button type="button" onClick={() => forget(c)} aria-label={`${t("custForget")} ${c.name || c.phone}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger">
                  <Icon name="person_remove" size={17} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {toast.node}
    </div>
  );
}
