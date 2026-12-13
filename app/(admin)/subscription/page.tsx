"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { planText } from "@/lib/planText";
import { Card, PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { Drawer, Icon, LoadFailed, SButton, Tabs, useStaffToast } from "@/components/staff/ui";
import { useAdminT, type AdminKey } from "@/lib/admin/i18n";
import { useConfirm } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";
import AddonsCard from "@/components/admin/AddonsCard";

type Cycle = "quarter" | "semi" | "yearly";
const MONTHS: Record<Cycle, number> = { quarter: 3, semi: 6, yearly: 12 };
interface Plan {
  id: string;
  name: string;
  description?: string | null;
  features: string[];
  tags: string[];
  popular: boolean;
  maxTables: number; // 0 = unlimited
  maxWaiters: number; // 0 = unlimited
  priceDzd: number;
  listPriceDzd: number | null;
  prices: Record<Cycle, number>;
  listPrices: Record<Cycle, number | null>;
}
interface Invoice {
  id: string;
  amount: number;
  planId: string;
  billingCycle: string;
  status: string;
  createdAt: string;
  paymentMethod?: string | null;
  reference?: string | null;
  provider?: string;
  checkoutUrl?: string | null;
}
interface Sub {
  planId: string;
  plan: Plan | null;
  state: "ACTIVE" | "GRACE_PERIOD" | "EXPIRED" | "SUSPENDED" | "PAUSED";
  isTrial?: boolean;
  addressReleaseAt?: string | null;
  addressReleased?: boolean;
  endDate: string | null;
  daysLeft: number | null;
  graceDaysLeft: number | null;
  tables: number;
  waiters: number;
  plans: Plan[];
  invoices: Invoice[];
}

const STATE: Record<Sub["state"], { key: AdminKey; cls: string }> = {
  ACTIVE: { key: "statusActive", cls: "text-s-free" },
  GRACE_PERIOD: { key: "statusGrace", cls: "text-s-busy" },
  EXPIRED: { key: "statusExpired", cls: "text-s-danger" },
  SUSPENDED: { key: "statusSuspended", cls: "text-s-danger" },
  PAUSED: { key: "statusPaused", cls: "text-s-ink-3" },
};
const INV: Record<string, { key: AdminKey; cls: string }> = {
  pending: { key: "invoicePending", cls: "text-s-busy" },
  paid: { key: "invoicePaid", cls: "text-s-free" },
  rejected: { key: "invoiceRejected", cls: "text-s-ink-3" },
  failed: { key: "invoiceFailed", cls: "text-s-danger" },
  canceled: { key: "invoiceCanceled", cls: "text-s-ink-3" },
  expired: { key: "invoiceExpired", cls: "text-s-ink-3" },
};
const CYCLE_KEY: Record<Cycle | "monthly", AdminKey> = { monthly: "monthly", quarter: "cycle3", semi: "cycle6", yearly: "cycle12" };
const METHODS = [
  { v: "edahabia", l: "Edahabia" },
  { v: "cib", l: "CIB" },
];

export default function SubscriptionPage() {
  const { t, price, date, lang } = useAdminT();
  const { reload } = useAdmin();
  const toast = useStaffToast();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const router = useRouter();
  const [sub, setSub] = useState<Sub | null>(null);
  const [cycle, setCycle] = useState<Cycle>("yearly");
  const [chosen, setChosen] = useState<Plan | null>(null);
  const [method, setMethod] = useState("edahabia");
  const [returning, setReturning] = useState(false);
  const [busy, setBusy] = useState(false);

  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/subscription", { cache: "no-store" });
      if (r.ok) {
        setSub(await r.json());
        setFailed(false);
      } else setFailed(true);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  /** pause / resume: confirm first; resuming sends the owner back to pick their role again */
  const pauseOrResume = async (action: "pause" | "resume") => {
    if (!sub) return;
    const pausing = action === "pause";
    if (!(await confirm({ title: t(pausing ? "pauseConfirmTitle" : "resumeConfirmTitle"), body: t(pausing ? "pauseConfirmBody" : "resumeConfirmBody", { n: sub.daysLeft ?? 0 }), confirmLabel: t(pausing ? "pauseBtn" : "resumeBtn"), danger: pausing }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/subscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error);
      if (!pausing) return router.push("/select-role");
      await load();
      reload();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const closeRequest = () => setChosen(null);

  const request = async () => {
    if (!chosen) return;
    if (!(await confirm({ title: ts("cfRequest"), body: ts("cfRequestBody"), confirmLabel: ts("cfBtnSend") }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: chosen.id, billingCycle: cycle, paymentMethod: method, locale: lang }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error);
      if (d.checkoutUrl) {
        toast.show(t("payRedirecting"));
        window.location.href = d.checkoutUrl; // Chargily's secure page
        return;
      }
      // nothing to pay (the credit covered it): already active
      toast.show(t("requestSent"));
      setChosen(null);
      load();
      reload();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  // Back from the payment page (?paid=<invoice> or ?failed=<invoice>): ask the server what happened, without waiting for the webhook
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const paid = q.get("paid");
    const failed = q.get("failed");
    const id = paid || failed;
    if (!id) return;
    window.history.replaceState(null, "", "/subscription");
    setReturning(true);
    let stop = false;
    (async () => {
      for (let i = 0; i < 12 && !stop; i++) {
        try {
          const r = await fetch(`/api/admin/subscription/checkout?invoice=${encodeURIComponent(id)}`, { cache: "no-store" });
          const d = await r.json().catch(() => ({}));
          if (d.result === "paid") {
            toast.show(t("requestSent"));
            await load();
            reload();
            setReturning(false);
            return;
          }
          if (d.result === "failed" || (failed && d.result !== "pending")) {
            toast.show(t("payNotCompleted"), "error");
            await load();
            setReturning(false);
            return;
          }
        } catch {}
        await new Promise((res) => setTimeout(res, 2500));
      }
      if (!stop) {
        toast.show(t("payStillWaiting"), "error");
        await load();
        setReturning(false);
      }
    })();
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!sub && failed) return <div className="mx-auto max-w-[72rem]"><LoadFailed onRetry={load} /></div>;
  if (!sub) return <div className="mx-auto h-96 max-w-[72rem] animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;

  const pending = sub.invoices.find((i) => i.status === "pending");
  const st = STATE[sub.state];

  return (
    <div className="mx-auto max-w-[72rem]">
      <PageHeader title={t("subscription")} />

      {returning && (
        <p role="status" className="mb-6 flex items-center gap-3 rounded-[16px] border border-s-accent/40 bg-s-accent-soft p-4 text-[14px]">
          <Icon name="hourglass_top" size={20} className="text-s-accent" />
          {t("payConfirming")}
        </p>
      )}
      {sub.state === "EXPIRED" && (
        <div role="alert" className="mb-6 flex items-start gap-4 rounded-[16px] border border-s-danger/40 bg-s-danger-soft p-5">
          <Icon name="lock" size={26} className="mt-0.5 text-s-danger" />
          <div>
            <p className="font-dish text-[26px] leading-tight">{t("lockedTitle")}</p>
            <p className="mt-1 text-[14px] text-s-ink-2">{t("lockedBody")}</p>
          </div>
        </div>
      )}
      {sub.state === "PAUSED" && (
        <div className="mb-6 flex flex-wrap items-center gap-4 rounded-[16px] border border-s-line bg-s-surface p-5">
          <Icon name="pause_circle" size={30} className="text-s-ink-3" />
          <div className="min-w-[13rem] flex-1">
            <p className="font-dish text-[26px] leading-tight">{t("pausedTitle")}</p>
            <p className="mt-1 text-[14px] text-s-ink-2">{t("pausedBody", { n: sub.daysLeft ?? 0 })}</p>
          </div>
          <SButton variant="primary" disabled={busy} onClick={() => pauseOrResume("resume")}>
            <Icon name="play_arrow" size={18} />
            {t("resumeBtn")}
          </SButton>
        </div>
      )}

      {(sub.addressReleaseAt || sub.addressReleased) && (
        <div className="mb-6 flex items-start gap-4 rounded-[16px] border border-s-accent/40 bg-s-accent-soft p-5">
          <Icon name="link" size={26} className="mt-0.5 text-s-accent" />
          <p className="text-[14px] text-s-ink">{sub.addressReleaseAt ? t("addrKeepUntil", { d: date(sub.addressReleaseAt, { day: "numeric", month: "long", year: "numeric" }) }) : t("addrReleasedInfo")}</p>
        </div>
      )}

      {sub.isTrial && sub.state === "ACTIVE" && (
        <div className="mb-6 flex items-start gap-4 rounded-[16px] border border-s-accent/40 bg-s-accent-soft p-5">
          <Icon name="workspace_premium" size={26} className="mt-0.5 text-s-accent" />
          <div>
            <p className="font-dish text-[26px] leading-tight">{t("trialBannerTitle", { n: sub.daysLeft ?? 0 })}</p>
            <p className="mt-1 text-[14px] text-s-ink-2">{t("trialBannerBody")}</p>
          </div>
        </div>
      )}

      {/* Current plan */}
      <Card>
        <div className="flex flex-wrap items-center gap-6 p-6">
          <div className="min-w-[14rem] flex-1">
            <p className="s-label !text-[10px] text-s-ink-3">{t("currentPlan")}</p>
            <p className="font-dish mt-2 text-[40px] leading-none">{sub.plan?.name ?? sub.planId}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
              <span className={`font-medium ${st.cls}`}>● {t(st.key)}</span>
              {sub.endDate && <span className="text-s-ink-2">{t("renewsOn", { d: date(sub.endDate, { day: "numeric", month: "long", year: "numeric" }) })}</span>}
              {sub.daysLeft !== null && sub.daysLeft > 0 && <span className="tabular text-s-ink-3">· {t("daysLeft", { n: sub.daysLeft })}</span>}
            </p>
          </div>
          {sub.plan && (
            <div className="grid min-w-[220px] flex-1 gap-3 sm:flex-none">
              {(
                [
                  [sub.tables, sub.plan.maxTables, "planLimit", "tablesUsedUnlimited"],
                  [sub.waiters, sub.plan.maxWaiters, "waitersUsed", "waitersUsedUnlimited"],
                ] as const
              ).map(([used, max, limitedKey, unlimitedKey]) => (
                <div key={limitedKey}>
                  <p className="tabular text-[13px] text-s-ink-2">{max > 0 ? t(limitedKey, { n: used, max }) : t(unlimitedKey, { n: used })}</p>
                  {max > 0 && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-s-grid">
                      <div className={`h-full rounded-full ${used >= max ? "bg-s-danger" : "bg-s-data-1"}`} style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        {pending && (
          <p className="flex items-center gap-2 border-t border-s-line bg-s-accent-soft px-6 py-3 text-[14px]">
            <Icon name="hourglass_top" size={18} className="text-s-accent" />
            <span className="min-w-0 flex-1">
              {t("invoicePending")}  -  {sub.plans.find((p) => p.id === pending.planId)?.name ?? pending.planId} · {price(pending.amount)}
            </span>
            {pending.checkoutUrl && (
              <a href={pending.checkoutUrl} className="rounded-[8px] bg-s-accent px-3 py-1.5 text-[13px] font-medium text-s-on-accent hover:opacity-90">
                {t("payContinue")}
              </a>
            )}
          </p>
        )}
      </Card>

      {sub.state === "ACTIVE" && !sub.isTrial && (sub.daysLeft ?? 0) > 0 && (
        <Card className="mt-6">
          <div className="flex flex-wrap items-center gap-4 p-5">
            <Icon name="pause_circle" size={26} className="text-s-ink-3" />
            <div className="min-w-[13rem] flex-1">
              <p className="text-[15px] font-medium">{t("pauseTitle")}</p>
              <p className="mt-0.5 max-w-[62ch] text-[13px] text-s-ink-3">{t("pauseBody")}</p>
            </div>
            <SButton disabled={busy} onClick={() => pauseOrResume("pause")}>
              {t("pauseBtn")}
            </SButton>
          </div>
        </Card>
      )}

      {sub.state !== "EXPIRED" && sub.state !== "PAUSED" && <AddonsCard />}

      {/* Plans */}
      <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-dish text-[32px] leading-none">{t("plansTitle")}</h2>
        <Tabs<Cycle>
          label={t("subscription")}
          value={cycle}
          onChange={setCycle}
          options={(["quarter", "semi", "yearly"] as Cycle[]).map((c) => ({ value: c, label: t(CYCLE_KEY[c]) }))}
        />
      </div>
      <div className="mt-6 grid items-stretch gap-4 md:grid-cols-3">
        {sub.plans.map((p) => {
          const current = p.id === sub.planId;
          // too many waiter accounts blocks a smaller plan; extra TABLES do not: the newest ones are simply switched off
          const tooSmall = p.maxWaiters > 0 && sub.waiters > p.maxWaiters;
          const offTables = p.maxTables > 0 && sub.tables > p.maxTables ? sub.tables - p.maxTables : 0;
          const list = p.listPrices[cycle];
          const pct = list ? Math.round((1 - p.prices[cycle] / list) * 100) : 0;
          return (
            <article
              key={p.id}
              className={`relative flex flex-col rounded-[18px] border p-6 ${p.popular ? "border-2 border-s-accent bg-s-surface md:-my-3 md:py-9" : "border-s-line bg-s-surface"}`}
            >
              {p.popular && (
                <span className="absolute -top-3 start-6 rounded-full bg-s-accent px-3 py-1 text-[12px] font-medium text-s-on-accent">{t("recommended")}</span>
              )}
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-dish text-[30px] leading-none">{p.name}</h3>
                {current && <span className="rounded-full border border-s-line-strong px-2.5 py-1 text-[11px] text-s-ink-2">{t("currentBadge")}</span>}
              </div>
              {p.description && <p className="mt-2 text-[14px] text-s-ink-3">{p.description}</p>}
              <div className="mt-5">
                {p.listPriceDzd && (
                  <p className="flex items-center gap-2">
                    <span className="tabular text-[16px] text-s-ink-3 line-through">{price(p.listPriceDzd)}</span>
                    <span className="tabular rounded-full bg-s-accent-soft px-2 py-0.5 text-[12px] font-medium text-s-accent">{t("savePct", { n: pct })}</span>
                  </p>
                )}
                <p>
                  <span className="tabular font-dish text-[40px] leading-none">{price(p.priceDzd)}</span>
                  <span className="ms-1 text-[13px] text-s-ink-3">{t("perMonth")}</span>
                </p>
                <p className="tabular mt-1 text-[12px] text-s-ink-3">{t("billedFor", { p: price(p.prices[cycle]), m: MONTHS[cycle] })}</p>
              </div>
              <ul className="mt-5 flex flex-1 flex-col gap-2.5 border-t border-s-line pt-5 text-[14px]">
                <li className="flex gap-2.5">
                  <Icon name="check" size={18} className="shrink-0 text-s-accent" />
                  {p.maxTables > 0 ? t("upToTables", { n: p.maxTables }) : t("unlimitedTables")}
                </li>
                <li className="flex gap-2.5">
                  <Icon name="check" size={18} className="shrink-0 text-s-accent" />
                  {p.maxWaiters > 0 ? t("upToWaiters", { n: p.maxWaiters }) : t("unlimitedWaiters")}
                </li>
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-s-ink-2">
                    <Icon name="check" size={18} className="shrink-0 text-s-accent" />
                    {planText(f, lang)}
                  </li>
                ))}
              </ul>
              {tooSmall && <p className="mt-4 text-[12px] text-s-danger">{t("tooSmallPlan", { tables: sub.tables, waiters: sub.waiters })}</p>}
              {!tooSmall && offTables > 0 && <p className="mt-4 text-[12px] text-s-busy">{t("offTablesNote", { n: offTables })}</p>}
              <SButton variant={p.popular ? "primary" : "ghost"} className="mt-6 w-full" onClick={() => setChosen(p)} disabled={!!pending || tooSmall}>
                {current ? t("renew") : t("choosePlan")}
              </SButton>
            </article>
          );
        })}
      </div>

      {/* Invoices */}
      <Card title={t("invoices")} className="mt-10">
        {sub.invoices.length === 0 ? (
          <p className="px-5 py-6 text-[14px] text-s-ink-3">{t("noInvoices")}</p>
        ) : (
          <ul className="divide-y divide-s-line">
            {sub.invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[14px]">
                <span className="tabular w-28 text-s-ink-2">{date(i.createdAt)}</span>
                <span className="min-w-0 flex-1">
                  {sub.plans.find((p) => p.id === i.planId)?.name ?? i.planId}
                  <span className="text-s-ink-3"> · {t(CYCLE_KEY[(i.billingCycle as Cycle | "monthly")] ?? "monthly")}</span>
                </span>
                <span className={`text-[13px] ${INV[i.status]?.cls ?? ""}`}>{t(INV[i.status]?.key ?? "invoicePending")}</span>
                <span className="tabular w-28 text-end">{price(i.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Request */}
      <Drawer open={!!chosen} onClose={closeRequest} label={t("paymentTitle")} width={460}>
        {chosen && (
          <form
            className="flex h-full flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              request();
            }}
          >
            <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
              <div>
                <p className="s-label !text-[10px] text-s-ink-3">{t("paymentTitle")}</p>
                <h2 className="font-dish mt-1 text-[32px] leading-none">{chosen.name}</h2>
              </div>
              <button type="button" onClick={closeRequest} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
                <Icon name="close" size={22} />
              </button>
            </div>
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-6">
              <div className="rounded-[12px] border border-s-line bg-s-bg p-4">
                <p className="flex items-baseline justify-between">
                  <span className="text-[14px] text-s-ink-2">{t(CYCLE_KEY[cycle])}</span>
                  <span className="text-end">
                    {chosen.listPrices[cycle] && <span className="tabular me-2 text-[15px] text-s-ink-3 line-through">{price(chosen.listPrices[cycle] as number)}</span>}
                    <span className="tabular font-dish text-[30px]">{price(chosen.prices[cycle])}</span>
                  </span>
                </p>
              </div>
              <p className="text-[14px] leading-relaxed text-s-ink-2">{t("paymentBody")}</p>
              <fieldset>
                <legend className="mb-2 text-[13px] text-s-ink-2">{t("paymentMethod")}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {METHODS.map((m) => (
                    <label
                      key={m.v}
                      className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] border px-2 text-center text-[13px] has-[input:focus-visible]:outline has-[input:focus-visible]:outline-1 ${
                        method === m.v ? "border-s-accent bg-s-accent-soft" : "border-s-line hover:border-s-line-strong"
                      }`}
                    >
                      <input type="radio" name="method" value={m.v} checked={method === m.v} onChange={() => setMethod(m.v)} className="sr-only" />
                      {m.l}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
              <SButton onClick={() => setChosen(null)}>{t("cancel")}</SButton>
              <SButton type="submit" variant="primary" disabled={busy}>
                {busy ? t("saving") : t("sendRequest")}
              </SButton>
            </div>
          </form>
        )}
      </Drawer>
      {toast.node}
    </div>
  );
}
