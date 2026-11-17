"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/admin/AdminShell";
import BillsReview from "@/components/admin/BillsReview";
import { Drawer, Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Session {
  id: string;
  openedAt: string;
  openedBy: string | null;
  openingFloat: number;
  closedAt: string | null;
  closedBy: string | null;
  expectedCash: number | null;
  countedCash: number | null;
  difference: number | null;
  note: string | null;
}
interface Live {
  cash: number;
  card: number;
  other: number;
  orders: number;
  expectedCash: number;
}
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

/** Cash register: open with a float, watch the takings by method, close by counting the drawer. */
export default function CashPage() {
  const { t, price, date } = useAdminT();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [data, setData] = useState<{ open: Session | null; live: Live | null; history: Session[] } | null>(null);
  const [floatIn, setFloatIn] = useState("0");
  const [closing, setClosing] = useState(false);
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/cash", { cache: "no-store" });
      setData(r.ok ? await r.json() : { open: null, live: null, history: [] });
    } catch {
      setData((d) => d ?? { open: null, live: null, history: [] });
    }
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 20000);
    return () => clearInterval(id);
  }, [load]);

  const dirty = closing && (counted !== "" || note !== "");
  const closeDrawer = useGuardedClose(dirty, () => setClosing(false));

  const openRegister = async () => {
    if (!(await confirm({ title: t("cfCashOpen"), body: t("cfCashOpenBody", { n: price(Number(floatIn) || 0) }), confirmLabel: t("cashOpenBtn") }))) return;
    setBusy(true);
    const res = await fetch("/api/admin/cash", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ openingFloat: Number(floatIn) || 0 }) });
    setBusy(false);
    if (!res.ok) toast.show((await res.json().catch(() => ({}))).error || t("failed"), "error");
    else toast.show(t("saved"));
    load();
  };

  const diff = data?.live && counted !== "" ? Number(counted) - data.live.expectedCash : null;
  const diffText = (d: number) => (d === 0 ? t("cashDiffOk") : d > 0 ? t("cashDiffOver", { n: price(d) }) : t("cashDiffShort", { n: price(-d) }));

  const closeRegister = async () => {
    if (counted === "" || diff === null) return;
    if (!(await confirm({ title: t("cfCashClose"), body: t("cfCashCloseBody", { diff: diffText(diff) }), confirmLabel: t("cashCloseBtn"), danger: diff !== 0 }))) return;
    setBusy(true);
    const res = await fetch("/api/admin/cash", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ countedCash: Number(counted), note }) });
    setBusy(false);
    if (!res.ok) return toast.show((await res.json().catch(() => ({}))).error || t("failed"), "error");
    toast.show(t("saved"));
    setClosing(false);
    setCounted("");
    setNote("");
    load();
  };

  const tone = (d: number) => (d === 0 ? "text-s-free" : "text-s-danger");

  return (
    <div className="mx-auto max-w-[56rem]">
      <PageHeader title={t("cashTitle")} sub={data?.open ? t("cashOpenedAt", { time: date(data.open.openedAt, { hour: "2-digit", minute: "2-digit" }), name: data.open.openedBy ?? "" }) : undefined} />

      {data === null ? (
        <div className="h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : !data.open ? (
        <Card>
          <div className="mx-auto flex max-w-[26rem] flex-col items-center gap-4 px-6 py-10 text-center">
            <Icon name="point_of_sale" size={38} className="text-s-ink-3" />
            <h2 className="font-dish text-[30px] leading-tight">{t("cashClosedTitle")}</h2>
            <p className="text-[14px] text-s-ink-2">{t("cashClosedBody")}</p>
            <label className="flex w-full flex-col gap-1.5 text-start text-[13px] text-s-ink-2">
              {t("cashFloat")}
              <input name="cash-float" type="number" inputMode="numeric" min={0} value={floatIn} onChange={(e) => setFloatIn(e.target.value)} className={`${field} tabular`} />
            </label>
            <SButton variant="primary" size="lg" className="w-full" onClick={openRegister} disabled={busy}>
              {t("cashOpenBtn")}
            </SButton>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              [t("cashSalesCash"), price(data.live?.cash ?? 0)],
              [t("cashSalesCard"), price(data.live?.card ?? 0)],
              [t("cashSalesOther"), price(data.live?.other ?? 0)],
              [t("cashFloat"), price(data.open.openingFloat)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-[14px] border border-s-line bg-s-surface p-4">
                <p className="s-label !text-[10px] text-s-ink-3">{label}</p>
                <p className="font-dish tabular mt-2 text-[26px] leading-none sm:text-[30px]">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-s-line-strong bg-s-surface p-5">
            <div>
              <p className="s-label !text-[10px] text-s-ink-3">{t("cashExpected")}</p>
              <p className="font-dish tabular mt-1 text-[40px] leading-none">{price(data.live?.expectedCash ?? data.open.openingFloat)}</p>
            </div>
            <SButton variant="primary" size="lg" onClick={() => setClosing(true)}>
              <Icon name="lock" size={18} />
              {t("cashCloseBtn")}
            </SButton>
          </div>
        </>
      )}

      <div className="mt-8">
        <BillsReview />
      </div>

      <section className="mt-8" aria-labelledby="hist-h">
        <h2 id="hist-h" className="s-label text-s-ink-3">
          {t("cashHistory")}
        </h2>
        {!data || data.history.length === 0 ? (
          <div className="mt-3">
            <Empty icon="history" title={t("cashHistNone")} />
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-s-line overflow-hidden rounded-[14px] border border-s-line bg-s-surface">
            {data.history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3.5 text-[14px]">
                <span className="tabular">
                  {date(h.openedAt, { day: "numeric", month: "short" })} · {date(h.openedAt, { hour: "2-digit", minute: "2-digit" })} → {h.closedAt ? date(h.closedAt, { hour: "2-digit", minute: "2-digit" }) : ""}
                  {h.note && <span className="block text-[12px] text-s-ink-3">{h.note}</span>}
                </span>
                <span className="tabular flex items-center gap-4 text-[13px] text-s-ink-2">
                  <span>
                    {price(h.countedCash ?? 0)} <span className="text-s-ink-3">/ {price(h.expectedCash ?? 0)}</span>
                  </span>
                  <span className={`font-medium ${tone(h.difference ?? 0)}`}>{diffText(h.difference ?? 0)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Drawer open={closing} onClose={closeDrawer} label={t("cashCloseBtn")} width={440}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            closeRegister();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{t("cashCloseBtn")}</h2>
            <button type="button" onClick={closeDrawer} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 px-6 py-6">
            <div className="rounded-[12px] border border-s-line bg-s-bg p-4">
              <p className="s-label !text-[10px] text-s-ink-3">{t("cashExpected")}</p>
              <p className="font-dish tabular mt-1 text-[34px] leading-none">{price(data?.live?.expectedCash ?? 0)}</p>
            </div>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("cashCounted")}
              <input name="cash-counted" type="number" inputMode="numeric" min={0} required autoFocus value={counted} onChange={(e) => setCounted(e.target.value)} className={`${field} tabular`} />
            </label>
            {diff !== null && (
              <p className={`flex items-center gap-2 text-[15px] font-medium ${tone(diff)}`} role="status">
                <Icon name={diff === 0 ? "check_circle" : "warning"} size={20} />
                {t("cashDiff")} : {diffText(diff)}
              </p>
            )}
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("cashNote")}
              <textarea name="cash-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className="resize-none rounded-[10px] border border-s-line bg-s-bg px-3 py-2.5 text-[15px] focus:border-s-accent focus:outline-none" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={closeDrawer}>{t("cancel")}</SButton>
            <SButton type="submit" variant="primary" disabled={busy || counted === ""}>
              {busy ? t("saving") : ts("cfBtnSave")}
            </SButton>
          </div>
        </form>
      </Drawer>
      {toast.node}
    </div>
  );
}
