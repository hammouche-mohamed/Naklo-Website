"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useNakloEvents } from "@/lib/staff/realtime";
import { Confirm, Empty, Icon, SButton, StatusDot, Tabs, useStaffToast } from "@/components/staff/ui";
import type { StaffOrder } from "@/components/staff/types";
import { useStaffT, minutesSince, type StaffKey } from "@/lib/staff/i18n";
import { useStaffFlags } from "@/lib/staff/flags";
import { useConfirm } from "@/lib/confirm";
import PayDialog, { type PayMethod } from "@/components/staff/PayDialog";

type Filter = "active" | "ready" | "done" | "all";

const STATUS_KEY: Record<string, StaffKey> = {
  new: "statusNew",
  preparing: "statusPreparing",
  ready: "statusReady",
  completed: "statusCompleted",
  cancelled: "statusCancelled",
};

/** Orders list shared by the waiter POS and the owner admin (owner can also advance kitchen steps). */
export default function OrdersList({ mode = "waiter" }: { mode?: "waiter" | "owner" }) {
  const { t, price, time } = useStaffT();
  const toast = useStaffToast();
  const { canPay } = useStaffFlags();
  const confirm = useConfirm();
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>("active");
  const [cancelTarget, setCancelTarget] = useState<StaffOrder | null>(null);
  const [payTarget, setPayTarget] = useState<StaffOrder | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/kitchen/orders", { cache: "no-store" });
      if (res.ok) setOrders((await res.json()).orders ?? []);
    } catch {
    } finally {
      setLoaded(true);
    }
  }, []);
  useNakloEvents(load);

  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 5000);
    return () => clearInterval(id);
  }, [load]);

  const groups = useMemo(
    () => ({
      active: orders.filter((o) => ["new", "preparing", "ready"].includes(o.status)),
      ready: orders.filter((o) => o.status === "ready"),
      done: orders.filter((o) => ["completed", "cancelled"].includes(o.status)),
      all: orders,
    }),
    [orders]
  );
  const shown = groups[filter];

  const act = async (o: StaffOrder, kind: "serve" | "pay" | "cancel" | "preparing" | "ready", method?: PayMethod) => {
    setBusyId(o.id);
    try {
      const res =
        kind === "serve" || kind === "preparing" || kind === "ready"
          ? await fetch(`/api/kitchen/orders/${o.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: kind === "serve" ? "completed" : kind }),
            })
          : await fetch(`/api/orders/${o.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: kind, method }),
            });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      toast.show(t(kind === "serve" ? "servedOk" : kind === "pay" ? "paidOk" : kind === "cancel" ? "cancelledOk" : "orderUpdated"));
      setCancelTarget(null);
      load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={mode === "owner" ? "mx-auto max-w-[80rem]" : "mx-auto max-w-[90rem] px-4 pb-10 pt-6 md:px-6"}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-dish text-[44px] leading-none">{t("orders")}</h1>
        <Tabs<Filter>
          label={t("orders")}
          value={filter}
          onChange={setFilter}
          options={[
            { value: "active", label: t("filterActive"), count: groups.active.length },
            { value: "ready", label: t("filterReady"), count: groups.ready.length },
            { value: "done", label: t("filterDone"), count: groups.done.length },
            { value: "all", label: t("filterAll"), count: groups.all.length },
          ]}
        />
      </div>

      {!loaded ? (
        <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-[14px] bg-s-surface" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="mt-8">
          <Empty icon="receipt_long" title={t("noOrders")} body={t("noOrdersBody")} />
        </div>
      ) : (
        <ul className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((o) => {
            const ref = o.id.slice(-4).toUpperCase();
            const busy = busyId === o.id;
            const live = ["new", "preparing", "ready"].includes(o.status);
            return (
              <li
                key={o.id}
                className={`flex min-w-0 flex-col rounded-[14px] border p-4 ${
                  o.status === "ready" ? "border-s-free/40 bg-s-surface" : live ? "border-s-line-strong bg-s-surface" : "border-s-line bg-s-bg"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <div>
                    <p className="font-dish text-[26px] leading-none">
                      {o.table ? (
                        <>
                          {t("table")} <span className="tabular">{o.table.number}</span>
                        </>
                      ) : (
                        t("takeaway")
                      )}
                    </p>
                    <p className="tabular mt-1.5 text-[12px] text-s-ink-3">
                      #{ref} · {time(o.createdAt)}
                      {live && ` · ${t("minutes", { n: minutesSince(o.createdAt) })}`}
                    </p>
                  </div>
                  <span className="flex items-center gap-1.5 text-[12px] text-s-ink-2">
                    <StatusDot status={o.status} pulse={o.status === "ready"} />
                    {t(STATUS_KEY[o.status] ?? "statusNew")}
                    {o.paidAt && <span className="ms-1 rounded-full border border-s-line-strong px-2 py-0.5 text-[11px] text-s-ink-3">{t("paid")}</span>}
                  </span>
                </div>

                <ul className="mt-3 flex flex-1 flex-col gap-1 border-y border-s-line py-3">
                  {o.items.map((it) => (
                    <li key={it.id} className="flex justify-between gap-3 text-[14px]">
                      <span className="min-w-0">
                        <span className="tabular me-2 text-s-ink-3">{it.qty}×</span>
                        {it.name}
                      </span>
                      <span className="tabular shrink-0 text-s-ink-2">{price(it.price * it.qty)}</span>
                    </li>
                  ))}
                </ul>
                {o.specialInstructions && <p className="mt-2 text-[12px] text-s-ink-3">{o.specialInstructions}</p>}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="tabular font-dish text-[24px]">{price(o.total)}</span>
                  <div className="ms-auto flex flex-wrap justify-end gap-2">
                    {o.status === "new" && (
                      <SButton size="sm" variant="danger" onClick={() => setCancelTarget(o)} disabled={busy}>
                        {t("cancelOrder")}
                      </SButton>
                    )}
                    {mode === "owner" && o.status === "new" && (
                      <SButton size="sm" onClick={() => act(o, "preparing")} disabled={busy}>
                        {t("start")}
                      </SButton>
                    )}
                    {mode === "owner" && o.status === "preparing" && (
                      <SButton size="sm" onClick={() => act(o, "ready")} disabled={busy}>
                        {t("markReady")}
                      </SButton>
                    )}
                    {mode === "owner" && (
                      <SButton size="sm" variant="quiet" onClick={() => window.open(`/receipt/${o.id}`, "_blank")} aria-label="Print" title="Print">
                        <Icon name="print" size={16} />
                      </SButton>
                    )}
                    {o.status === "ready" && (
                      <SButton size="sm" variant="primary" onClick={() => act(o, "serve")} disabled={busy}>
                        <Icon name="room_service" size={16} />
                        {t("serve")}
                      </SButton>
                    )}
                    {canPay && ["ready", "completed"].includes(o.status) && !o.paidAt && (
                      <SButton size="sm" onClick={() => setPayTarget(o)} disabled={busy}>
                        <Icon name="payments" size={16} />
                        {t("payBill")}
                      </SButton>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <PayDialog
        open={!!payTarget}
        total={price(payTarget?.total ?? 0)}
        busy={!!busyId}
        onPick={(m) => {
          const o = payTarget;
          setPayTarget(null);
          if (o) act(o, "pay", m);
        }}
        onClose={() => setPayTarget(null)}
      />

      <Confirm
        open={!!cancelTarget}
        danger
        title={t("cancelOrderQ", { ref: cancelTarget?.id.slice(-4).toUpperCase() ?? "" })}
        body={t("cancelOrderBody")}
        confirmLabel={t("cancelOrder")}
        cancelLabel={t("back")}
        busy={!!cancelTarget && busyId === cancelTarget.id}
        onConfirm={() => cancelTarget && act(cancelTarget, "cancel")}
        onClose={() => setCancelTarget(null)}
      />
      {toast.node}
    </div>
  );
}
