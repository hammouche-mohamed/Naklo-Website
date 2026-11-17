"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { CASHIER_TXT, fill } from "@/components/cashier/text";
import { useConfirm } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Session {
  id: string;
  openedAt: string;
  openedBy: string | null;
  openingFloat: number;
}
interface Live {
  cash: number;
  card: number;
  other: number;
  bills: number;
  discounts: number;
  expectedCash: number;
}
const field = "h-12 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[16px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

/** The cash drawer: open with the starting cash, watch what was taken by method, close by counting. A difference is told to the owner. */
export default function TillPage() {
  const { lang, price, time } = useStaffT();
  const x = CASHIER_TXT[lang];
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [data, setData] = useState<{ open: Session | null; live: Live | null } | null>(null);
  const [floatIn, setFloatIn] = useState("0");
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/cash", { cache: "no-store" });
      setData(r.ok ? await r.json() : { open: null, live: null });
    } catch {
      setData((d) => d ?? { open: null, live: null });
    }
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 15000);
    return () => clearInterval(id);
  }, [load]);

  const diff = data?.live && counted !== "" ? Math.round(Number(counted)) - data.live.expectedCash : null;
  const diffText = (d: number) => (d === 0 ? x.diffOk : d > 0 ? fill(x.diffOver, { n: price(d) }) : fill(x.diffShort, { n: price(-d) }));

  const openDrawer = async () => {
    if (!(await confirm({ title: x.cfOpen, body: fill(x.cfOpenBody, { n: price(Number(floatIn) || 0) }), confirmLabel: x.openBtn }))) return;
    setBusy(true);
    const res = await fetch("/api/admin/cash", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ openingFloat: Number(floatIn) || 0 }) });
    setBusy(false);
    if (!res.ok) toast.show((await res.json().catch(() => ({}))).error || x.failed, "error");
    load();
  };

  const closeDrawer = async () => {
    if (counted === "" || diff === null) return;
    if (!(await confirm({ title: x.cfClose, body: fill(x.cfCloseBody, { diff: diffText(diff) }), confirmLabel: x.closeBtn, danger: diff !== 0 }))) return;
    setBusy(true);
    const res = await fetch("/api/admin/cash", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ countedCash: Number(counted), note }) });
    setBusy(false);
    if (!res.ok) return toast.show((await res.json().catch(() => ({}))).error || x.failed, "error");
    setCounted("");
    setNote("");
    load();
  };

  return (
    <div className="mx-auto max-w-[44rem] px-4 pb-10 pt-6 md:px-6">
      <h1 className="font-dish text-[44px] leading-none">{x.tillTitle}</h1>
      {data?.open && <p className="mt-1 text-[14px] text-s-ink-3">{fill(x.tillOpenedAt, { time: time(data.open.openedAt), name: data.open.openedBy ?? "" })}</p>}

      {data === null ? (
        <div className="mt-6 h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : !data.open ? (
        <div className="mt-6 flex flex-col items-center gap-4 rounded-[16px] border border-s-line bg-s-surface px-6 py-10 text-center">
          <Icon name="point_of_sale" size={38} className="text-s-ink-3" />
          <h2 className="font-dish text-[30px] leading-tight">{x.tillClosedTitle}</h2>
          <p className="max-w-[26rem] text-[14px] text-s-ink-2">{x.tillClosedBody}</p>
          <label className="flex w-full max-w-[20rem] flex-col gap-1.5 text-start text-[13px] text-s-ink-2">
            {x.float}
            <input value={floatIn} onChange={(e) => setFloatIn(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" className={`${field} tabular`} />
          </label>
          <SButton variant="primary" size="lg" className="w-full max-w-[20rem]" disabled={busy} onClick={openDrawer}>
            {x.openBtn}
          </SButton>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [x.salesCash, price(data.live?.cash ?? 0)],
              [x.salesCard, price(data.live?.card ?? 0)],
              [x.salesOther, price(data.live?.other ?? 0)],
              [x.float, price(data.open.openingFloat)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-[14px] border border-s-line bg-s-surface p-4">
                <p className="text-[12px] text-s-ink-3">{label}</p>
                <p className="font-dish tabular mt-1 text-[26px] leading-none">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-s-ink-3">
            <span>
              {x.billsToday}: <span className="tabular text-s-ink">{data.live?.bills ?? 0}</span>
            </span>
            <span>
              {x.discountsToday}: <span className="tabular text-s-ink">{price(data.live?.discounts ?? 0)}</span>
            </span>
          </div>

          <div className="mt-6 rounded-[16px] border border-s-line bg-s-surface p-5">
            <h2 className="font-dish text-[26px] leading-none">{x.closeTitle}</h2>
            <p className="mt-3 flex items-baseline justify-between text-[14px]">
              <span className="text-s-ink-2">{x.expected}</span>
              <span className="font-dish tabular text-[30px] leading-none">{price(data.live?.expectedCash ?? 0)}</span>
            </p>
            <label className="mt-4 flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {x.counted}
              <input value={counted} onChange={(e) => setCounted(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" className={`${field} tabular`} />
            </label>
            {diff !== null && <p className={`mt-2 text-[14px] font-medium ${diff === 0 ? "text-s-free" : "text-s-danger"}`}>{diffText(diff)}</p>}
            <label className="mt-3 flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {x.note}
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={field} />
            </label>
            <SButton variant="primary" size="lg" className="mt-5 w-full" disabled={busy || counted === ""} onClick={closeDrawer}>
              {x.closeBtn}
            </SButton>
          </div>
        </>
      )}
      {toast.node}
    </div>
  );
}
