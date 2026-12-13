"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon, SButton } from "@/components/staff/ui";

export const fieldCls = "h-10 rounded-[10px] border border-s-line bg-s-bg px-3 text-[14px] focus:border-s-accent focus:outline-none";

export const fmtDate = (iso: string | Date | null | undefined) =>
  iso ? new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", numberingSystem: "latn" }).format(new Date(iso)) : " - ";
export const fmtDay = (iso: string | Date | null | undefined) => (iso ? new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", year: "numeric", numberingSystem: "latn" }).format(new Date(iso)) : " - ");
export const fmtDA = (n: number) => `${new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: 0, numberingSystem: "latn" }).format(n)} DA`;
export const fmtNum = (n: number) => new Intl.NumberFormat("fr-DZ", { maximumFractionDigits: 0, numberingSystem: "latn" }).format(n);

/** A search box that waits for you to stop typing before it asks the server. */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Search + period + extra selects + clear + count + CSV, the same everywhere in the platform panel. */
export default function FilterBar({
  q,
  setQ,
  placeholder,
  from,
  setFrom,
  to,
  setTo,
  extra,
  active,
  onReset,
  count,
  csvHref,
}: {
  q: string;
  setQ: (v: string) => void;
  placeholder: string;
  from: string;
  setFrom: (v: string) => void;
  to: string;
  setTo: (v: string) => void;
  extra?: ReactNode;
  active: boolean;
  onReset: () => void;
  count?: number;
  csvHref?: string;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-[14rem] flex-1">
        <Icon name="search" size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-s-ink-3" />
        <input aria-label={placeholder} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} autoComplete="off" spellCheck={false} className={`${fieldCls} w-full ps-10`} />
      </div>
      {extra}
      <label className="flex items-center gap-1.5 text-[13px] text-s-ink-3">
        Du
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={fieldCls} />
      </label>
      <label className="flex items-center gap-1.5 text-[13px] text-s-ink-3">
        Au
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={fieldCls} />
      </label>
      {active && (
        <SButton size="sm" onClick={onReset}>
          <Icon name="filter_alt_off" size={16} />
          Effacer
        </SButton>
      )}
      {csvHref && (
        <a href={csvHref} className="inline-flex h-10 items-center gap-1.5 rounded-[10px] border border-s-line px-3 text-[13px] text-s-ink-2 hover:bg-s-hover">
          <Icon name="download" size={16} />
          CSV
        </a>
      )}
      {count != null && <span className="tabular w-full text-end text-[12px] text-s-ink-3 sm:w-auto">{fmtNum(count)} résultat(s)</span>}
    </div>
  );
}
