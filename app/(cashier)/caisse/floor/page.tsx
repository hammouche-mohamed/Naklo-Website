"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, StatusDot } from "@/components/staff/ui";
import { CASHIER_TXT } from "@/components/cashier/text";
import { useStaffT } from "@/lib/staff/i18n";

interface TableRow {
  id: string;
  number: string;
  capacity: number;
  status: string;
}
interface UnpaidTable {
  tableId: string;
  label: string;
  payable: number;
  waiting: number;
}

/** Read-only room overview for the cashier: shows each table's status & bill without waiter ordering controls. */
export default function CashierFloorPage() {
  const { lang, price } = useStaffT();
  const x = CASHIER_TXT[lang];
  const [tables, setTables] = useState<TableRow[] | null>(null);
  const [bills, setBills] = useState<Map<string, UnpaidTable>>(new Map());

  const load = useCallback(async () => {
    try {
      const [tr, cr] = await Promise.all([
        fetch("/api/admin/tables", { cache: "no-store" }),
        fetch("/api/caisse", { cache: "no-store" }),
      ]);
      if (tr.ok) {
        const td = await tr.json();
        setTables((td.tables ?? []).filter((t: TableRow & { activation?: string }) => t.activation !== "hidden"));
      }
      if (cr.ok) {
        const cd = await cr.json();
        const m = new Map<string, UnpaidTable>();
        for (const g of cd.tables ?? []) m.set(g.tableId, g);
        setBills(m);
      }
    } catch {
      setTables((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 10_000);
    return () => clearInterval(id);
  }, [load]);

  const statusText = (s: string) => {
    if (lang === "ar") return s === "occupied" ? "مشغولة" : s === "cleaning" ? "تنظيف" : s === "reserved" ? "محجوزة" : "متاحة";
    if (lang === "en") return s === "occupied" ? "Occupied" : s === "cleaning" ? "Cleaning" : s === "reserved" ? "Reserved" : "Available";
    return s === "occupied" ? "Occupée" : s === "cleaning" ? "Nettoyage" : s === "reserved" ? "Réservée" : "Libre";
  };

  return (
    <div className="mx-auto max-w-[90rem] px-4 pb-10 pt-6 md:px-6">
      <div className="mb-6">
        <h1 className="font-dish text-[44px] leading-none">
          {lang === "ar" ? "القاعة" : lang === "en" ? "Floor" : "Salle"}
        </h1>
        <p className="mt-1 text-[14px] text-s-ink-3">
          {lang === "ar"
            ? "اختر طاولة لفتح الفاتورة أو إضافة طبق إلى الوصل."
            : lang === "en"
              ? "Tap a table to open its bill or add a dish directly to the receipt."
              : "Touchez une table pour ouvrir son addition ou ajouter un plat directement au ticket."}
        </p>
      </div>

      {tables === null ? (
        <div className="h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : tables.length === 0 ? (
        <Empty icon="table_restaurant" title={x.nothing} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {tables.map((tb) => {
            const bill = bills.get(tb.id);
            const hasBill = !!bill && (bill.payable > 0 || bill.waiting > 0);
            const content = (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-s-ink-3">
                    <StatusDot status={tb.status} />
                    {statusText(tb.status)}
                  </span>
                  <span className="tabular text-[11px] text-s-ink-3">{tb.capacity}p</span>
                </div>
                <p className="font-dish tabular mt-2 text-[42px] leading-none">{tb.number}</p>
                {hasBill ? (
                  <p className="tabular mt-2 flex items-center justify-between text-[15px] font-semibold text-s-accent">
                    <span>{price(bill!.payable)}</span>
                    <Icon name="arrow_forward" size={16} className="rtl:rotate-180" />
                  </p>
                ) : (
                  <p className="mt-2 text-[12px] text-s-ink-3">—</p>
                )}
              </>
            );
            const cls = `flex min-h-[8.5rem] flex-col justify-between rounded-[14px] border p-4 text-start transition-colors ${
              hasBill
                ? "border-s-accent/40 bg-s-surface hover:border-s-accent hover:bg-s-raised"
                : "border-s-line bg-s-bg opacity-75"
            }`;
            return (
              <li key={tb.id}>
                {hasBill ? (
                  <Link href={`/caisse?table=${encodeURIComponent(tb.number)}`} className={cls}>
                    {content}
                  </Link>
                ) : (
                  <div className={cls}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
