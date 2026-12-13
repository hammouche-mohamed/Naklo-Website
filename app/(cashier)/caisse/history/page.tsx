"use client";

import { useEffect, useState } from "react";
import { Empty, Icon, SButton } from "@/components/staff/ui";
import { CASHIER_TXT } from "@/components/cashier/text";
import { useStaffT } from "@/lib/staff/i18n";

interface Bill {
  id: string;
  number: number;
  tableLabel: string | null;
  total: number;
  discount: number;
  discountReason: string | null;
  staffName: string;
  createdAt: string;
  payments: { method: string; amount: number }[];
}

/** Today's receipts: reprint any of them. */
export default function ReceiptsPage() {
  const { lang, price, time } = useStaffT();
  const x = CASHIER_TXT[lang];
  const [bills, setBills] = useState<Bill[] | null>(null);

  useEffect(() => {
    fetch("/api/caisse/bills", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { bills: [] }))
      .then((d) => setBills(d.bills ?? []))
      .catch(() => setBills([]));
  }, []);

  const label = (m: string) => (m === "card" ? x.card : m === "other" ? x.other : x.cash);

  return (
    <div className="mx-auto max-w-[44rem] px-4 pb-10 pt-6 md:px-6">
      <h1 className="font-dish text-[44px] leading-none">{x.history}</h1>
      {bills === null ? (
        <div className="mt-6 h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : bills.length === 0 ? (
        <div className="mt-8">
          <Empty icon="receipt_long" title={x.empty} />
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-s-line rounded-[16px] border border-s-line bg-s-surface">
          {bills.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
              <span className="font-dish tabular w-14 text-[26px] leading-none">#{b.number}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">
                  {b.tableLabel ? `${x.table} ${b.tableLabel}` : x.takeaway} · <span className="tabular">{price(b.total)}</span>
                </p>
                <p className="tabular text-[12px] text-s-ink-3">
                  {time(b.createdAt)} · {b.payments.map((p) => `${label(p.method)} ${price(p.amount)}`).join(" + ") || " - "} · {x.by} {b.staffName}
                  {b.discount > 0 && ` · ${x.discount} −${price(b.discount)} (${b.discountReason})`}
                </p>
              </div>
              <SButton size="sm" onClick={() => window.open(`/receipt/bill/${b.id}`, "_blank")}>
                <Icon name="print" size={16} />
                {x.reprint}
              </SButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
