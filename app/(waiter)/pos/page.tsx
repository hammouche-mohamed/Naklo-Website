"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import TablePanel from "@/components/staff/waiter/TablePanel";
import { Confirm, Icon, SButton, StatusDot, Tabs, Empty, useStaffToast } from "@/components/staff/ui";
import type { StaffCategory, StaffOrder, StaffTable, TableStatus } from "@/components/staff/types";
import { useStaffT, minutesSince, type StaffKey } from "@/lib/staff/i18n";
import { useNakloEvents } from "@/lib/staff/realtime";

type Filter = "all" | TableStatus;
const STATUS_KEY: Record<TableStatus, StaffKey> = { available: "free", occupied: "occupied", reserved: "reserved", cleaning: "cleaning" };

export default function WaiterFloorPage() {
  const { t, price, time } = useStaffT();
  const toast = useStaffToast();

  const [tables, setTables] = useState<StaffTable[]>([]);
  const [ready, setReady] = useState<StaffOrder[]>([]);
  const [menu, setMenu] = useState<StaffCategory[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [statusPrompt, setStatusPrompt] = useState<StaffTable | null>(null);
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);

  const load = useCallback(async () => {
    try {
      const [tRes, rRes] = await Promise.all([
        fetch("/api/admin/tables", { cache: "no-store" }),
        fetch("/api/kitchen/orders?status=ready", { cache: "no-store" }),
      ]);
      if (tRes.ok) setTables((await tRes.json()).tables ?? []);
      if (rRes.ok) setReady((await rRes.json()).orders ?? []);
    } catch {
    } finally {
      setLoaded(true);
    }
  }, []);
  useNakloEvents(load);

  useEffect(() => {
    load();
    fetch("/api/admin/menu", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setMenu(d.categories ?? []))
      .catch(() => {});
    const updateClock = () => document.visibilityState === "visible" && tick((n) => n + 1);
    const clock = setInterval(updateClock, 30000);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      clearInterval(clock);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, [load]);

  // Deep link from QR scan: /pos?tableId=…
  useEffect(() => {
    if (!tables.length) return;
    const id = new URLSearchParams(window.location.search).get("tableId");
    if (!id) return;
    const found = tables.find((x) => x.id === id || x.number === id);
    if (found) open(found);
    window.history.replaceState({}, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tables.length]);

  const open = (table: StaffTable) => {
    if (table.status === "cleaning" || table.status === "reserved") setStatusPrompt(table);
    else setOpenId(table.id);
  };

  const counts = useMemo(() => {
    const c: Record<TableStatus, number> = { available: 0, occupied: 0, reserved: 0, cleaning: 0 };
    tables.forEach((x) => (c[x.status] = (c[x.status] ?? 0) + 1));
    return c;
  }, [tables]);

  const shown = filter === "all" ? tables : tables.filter((x) => x.status === filter);
  const openTable = tables.find((x) => x.id === openId) ?? null;

  const serve = async (o: StaffOrder) => {
    setReady((r) => r.filter((x) => x.id !== o.id));
    try {
      const res = await fetch(`/api/kitchen/orders/${o.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      if (!res.ok) throw new Error();
      toast.show(t("servedOk"));
    } catch {
      toast.show(t("failed"), "error");
    }
    load();
  };

  const freeTable = async () => {
    if (!statusPrompt) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/tables/${statusPrompt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "available" }),
      });
      if (!res.ok) throw new Error();
      toast.show(t("updated"));
      setStatusPrompt(null);
      load();
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) {
    return (
      <div className="mx-auto grid max-w-[90rem] grid-cols-2 gap-3 px-4 py-8 sm:grid-cols-3 md:px-6 lg:grid-cols-5 xl:grid-cols-6" aria-busy="true">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="aspect-[5/4] animate-pulse rounded-[14px] bg-s-surface" />
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[90rem] px-4 pb-10 pt-6 md:px-6">
      {/* Ready to serve */}
      {ready.length > 0 && (
        <section aria-labelledby="ready-h" className="mb-8">
          <h2 id="ready-h" className="s-label flex items-center gap-2 text-s-free">
            <StatusDot status="ready" pulse />
            {t("readyToServe")}
            <span className="tabular text-s-ink-3">{ready.length}</span>
          </h2>
          <ul className="no-scrollbar -mx-4 mt-3 flex gap-3 overflow-x-auto px-4 md:mx-0 md:px-0">
            {ready.map((o) => (
              <li key={o.id} className="s-flash flex w-[280px] shrink-0 flex-col rounded-[14px] border border-s-free/40 bg-s-surface p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-dish text-[26px] leading-none">
                    {o.table ? (
                      <>
                        {t("table")} <span className="tabular">{o.table.number}</span>
                      </>
                    ) : (
                      t("takeaway")
                    )}
                  </p>
                  <span className="tabular text-[12px] text-s-ink-3">{t("minutes", { n: minutesSince(o.createdAt) })}</span>
                </div>
                <p className="mt-2 line-clamp-2 text-[13px] text-s-ink-2">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
                <SButton variant="primary" className="mt-4 w-full" onClick={() => serve(o)}>
                  <Icon name="room_service" size={18} />
                  {t("serve")}
                </SButton>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Title + filters */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-dish text-[44px] leading-none">{t("floor")}</h1>
          <p className="tabular mt-1 text-[13px] text-s-ink-3">{t("tablesCount", { n: tables.length })}</p>
        </div>
        <Tabs<Filter>
          label={t("floor")}
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: t("all"), count: tables.length },
            { value: "available", label: t("free"), count: counts.available },
            { value: "occupied", label: t("occupied"), count: counts.occupied },
            { value: "reserved", label: t("reserved"), count: counts.reserved },
            { value: "cleaning", label: t("cleaning"), count: counts.cleaning },
          ]}
        />
      </div>

      {/* Tables */}
      {shown.length === 0 ? (
        <div className="mt-8">
          {tables.length === 0 ? <Empty icon="table_restaurant" title={t("noTables")} body={t("noTablesBody")} /> : <Empty icon="table_restaurant" title={t("noTablesFilter")} />}
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {shown.map((table) => {
            const orders = table.orders ?? [];
            const bill = orders.reduce((s, o) => s + o.total, 0);
            const mins = orders[0] ? minutesSince(orders[0].createdAt) : null;
            const hasReady = orders.some((o) => o.status === "ready");
            const free = table.status === "available";
            return (
              <li key={table.id}>
                <button
                  type="button"
                  onClick={() => open(table)}
                  className={`group flex aspect-[5/4] w-full flex-col justify-between rounded-[14px] border p-4 text-start transition-[background-color,border-color,transform,translate,scale] active:scale-[0.98] ${
                    hasReady
                      ? "s-flash border-s-free/50 bg-s-surface"
                      : free
                        ? "border-s-line bg-s-bg hover:border-s-line-strong hover:bg-s-surface"
                        : "border-s-line-strong bg-s-surface hover:bg-s-raised"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2 text-[11px] text-s-ink-3">
                    <span className="flex items-center gap-1.5">
                      <StatusDot status={hasReady ? "ready" : table.status} pulse={hasReady} />
                      <span className="s-label !text-[10px]">{hasReady ? t("statusReady") : t(STATUS_KEY[table.status])}</span>
                      {table.waiter && <span className="max-w-[7rem] truncate text-[11px] text-s-ink-3">· {table.waiter.name}</span>}
                    </span>
                    <span className="tabular flex items-center gap-0.5">
                      <Icon name="person" size={14} />
                      {table.capacity}
                    </span>
                  </span>
                  <span className={`font-dish tabular text-[46px] leading-none ${free ? "text-s-ink-2" : "text-s-ink"}`}>{table.number}</span>
                  <span className="flex min-h-[18px] items-center justify-between gap-2 text-[12px]">
                    {mins !== null ? (
                      <>
                        <span className="tabular text-s-ink-3">{t("minutes", { n: mins })}</span>
                        <span className="tabular text-s-ink">{price(bill)}</span>
                      </>
                    ) : table.reservations?.[0] ? (
                      <span className="truncate text-s-reserved">{t("reservedAt", { time: time(table.reservations[0].at), name: table.reservations[0].name })}</span>
                    ) : (
                      <span className="text-s-ink-3">{t("seats", { n: table.capacity })}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <TablePanel
        tables={tables} table={openTable} menu={menu} onClose={() => setOpenId(null)} onChanged={load} notify={toast.show} />

      <Confirm
        open={!!statusPrompt}
        title={`${t("table")} ${statusPrompt?.number ?? ""}`}
        body={statusPrompt?.status === "cleaning" ? t("cleaningQ") : t("reservedQ")}
        confirmLabel={statusPrompt?.status === "cleaning" ? t("markClean") : t("releaseReservation")}
        cancelLabel={t("cancel")}
        busy={busy}
        onConfirm={freeTable}
        onClose={() => setStatusPrompt(null)}
      />

      {toast.node}
    </div>
  );
}
