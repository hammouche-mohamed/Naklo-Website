"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Confirm, Empty, Icon, SButton, StatusDot, Tabs, useStaffToast } from "@/components/staff/ui";
import type { StaffOrder, StaffOrderItem } from "@/components/staff/types";
import { sendOrQueue } from "@/lib/offline/outbox";
import { printOrderTickets } from "@/lib/printTicket";
import { useAlerts } from "@/lib/staff/alerts";
import { playAlert, unlockAudio } from "@/lib/sounds";
import { useStaffFlags } from "@/lib/staff/flags";
import { useStaffT, minutesSince, type StaffKey } from "@/lib/staff/i18n";
import { useNakloEvents } from "@/lib/staff/realtime";

type Col = "new" | "preparing" | "ready";
const COLS: { id: Col; key: StaffKey; prev?: { status: string }; next: { status: string; key: StaffKey; icon: string } }[] = [
  { id: "new", key: "colNew", next: { status: "preparing", key: "start", icon: "skillet" } },
  { id: "preparing", key: "colPreparing", prev: { status: "new" }, next: { status: "ready", key: "markReady", icon: "done" } },
  { id: "ready", key: "colReady", prev: { status: "preparing" }, next: { status: "completed", key: "markServed", icon: "room_service" } },
];

export default function KitchenBoardPage() {
  const { t, time, lang } = useStaffT();
  const toast = useStaffToast();
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [mobileCol, setMobileCol] = useState<Col>("new");
  const [cancelTarget, setCancelTarget] = useState<StaffOrder | null>(null);
  const [backTarget, setBackTarget] = useState<{ order: StaffOrder; status: string } | null>(null);
  const [msgOpen, setMsgOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgTarget, setMsgTarget] = useState<"WAITER" | "OWNER" | "BOTH">("WAITER");
  const [busy, setBusy] = useState(false);
  const [clock, tick] = useState(0);
  const [view, setView] = useState<"tickets" | "batch">("tickets");
  const { soundOn, volume } = useAlerts();
  const { restaurantName, lateAfterMins, stationsEnabled } = useStaffFlags();
  const LATE_AFTER = lateAfterMins;
  const [stations, setStations] = useState<{ id: string; name: string }[]>([]);
  const [station, setStationState] = useState<string>("all");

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
    const updateClock = () => document.visibilityState === "visible" && tick((n) => n + 1);
    const clock = setInterval(updateClock, 20000);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      clearInterval(clock);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, [load]);

  // Stations (only when the owner switched the module on): each screen can show just its own dishes
  useEffect(() => {
    if (!stationsEnabled) return;
    fetch("/api/kitchen/stations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setStations(d.stations ?? []))
      .catch(() => {});
    try {
      const saved = localStorage.getItem("naklo_kitchen_station");
      if (saved) setStationState(saved);
    } catch {}
  }, [stationsEnabled]);
  const setStation = (v: string) => {
    setStationState(v);
    try {
      localStorage.setItem("naklo_kitchen_station", v);
    } catch {}
  };
  const stationKey = (it: StaffOrderItem) => (it.stationId && stations.some((x) => x.id === it.stationId) ? it.stationId : "none");
  const stationName = (key: string) => (key === "none" ? t("stationOther") : stations.find((x) => x.id === key)?.name ?? t("stationOther"));
  const filtering = stationsEnabled && stations.length > 0 && station !== "all";
  // Tickets as this screen sees them: only the lines of its station
  const viewOrders = useMemo(
    () => (filtering ? orders.map((o) => ({ ...o, items: o.items.filter((it) => stationKey(it) === station) })).filter((o) => o.items.length > 0) : orders),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders, filtering, station, stations]
  );

  const q = query.trim().toLowerCase();
  const match = (o: StaffOrder) =>
    !q ||
    o.id.toLowerCase().includes(q) ||
    (o.table?.number ?? "").toLowerCase().includes(q) ||
    o.items.some((i) => i.name.toLowerCase().includes(q));

  const byCol = useMemo(() => {
    const m: Record<Col, StaffOrder[]> = { new: [], preparing: [], ready: [] };
    // oldest first: the kitchen works top-down
    [...viewOrders]
      .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
      .forEach((o) => {
        if ((o.status === "new" || o.status === "preparing" || o.status === "ready") && match(o)) m[o.status as Col].push(o);
      });
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewOrders, q]);

  const recent = useMemo(
    () =>
      viewOrders
        .filter((o) => o.status === "completed")
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
        .slice(0, 5),
    [viewOrders]
  );

  // Orders that have been waiting too long: counter, and a sound + message the moment one becomes late
  const lateOrders = useMemo(
    () => orders.filter((o) => (o.status === "new" || o.status === "preparing") && minutesSince(o.createdAt) >= lateAfterMins),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders, lateAfterMins, clock]
  );
  const warned = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!loaded) return;
    if (warned.current === null) {
      warned.current = new Set(lateOrders.map((o) => o.id)); // already late when the screen opened: no alarm
      return;
    }
    const fresh = lateOrders.filter((o) => !warned.current!.has(o.id));
    fresh.forEach((o) => warned.current!.add(o.id));
    if (!fresh.length) return;
    toast.show(t("lateToast", { where: fresh[0].table ? `${t("table")} ${fresh[0].table.number}` : t("takeaway") }), "error");
    if (soundOn) unlockAudio().then(() => playAlert("ready", volume)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lateOrders, loaded]);

  // Everything still to cook, grouped by dish
  const batch = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; withNotes: number; spots: Map<string, number> }>();
    viewOrders
      .filter((o) => o.status === "new" || o.status === "preparing")
      .forEach((o) => {
        const where = o.table ? o.table.number : t("takeawayShort");
        o.items.forEach((it) => {
          const g = map.get(it.name) ?? { name: it.name, qty: 0, withNotes: 0, spots: new Map<string, number>() };
          g.qty += it.qty;
          if (it.notes) g.withNotes += it.qty;
          g.spots.set(where, (g.spots.get(where) ?? 0) + it.qty);
          map.set(it.name, g);
        });
      });
    return [...map.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewOrders, lang]);

  const printTickets = (list: StaffOrder[]) =>
    printOrderTickets(list, {
      restaurant: restaurantName,
      lang,
      labels: {
        kitchen: t("ticketKitchen"),
        order: t("ticketOrder"),
        table: t("table"),
        takeaway: t("takeaway"),
        dineIn: t("ticketDineIn"),
        note: t("ticketNote"),
        printedAt: t("ticketPrinted"),
      },
    });

  const move = async (o: StaffOrder, status: string) => {
    setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, status } : x)));
    try {
      const out = await sendOrQueue(`/api/kitchen/orders/${o.id}`, "PATCH", { status });
      if (out.queued) return; // offline: shown now, sent when the connection is back
      if (!out.res.ok) throw new Error((await out.res.json().catch(() => ({}))).error);
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    }
    load();
  };

  /** this station finished its dishes on a ticket; the ticket becomes "ready" when every station is done */
  const stationReady = async (o: StaffOrder) => {
    const mine = station;
    setOrders((list) =>
      list.map((x) => {
        if (x.id !== o.id) return x;
        const items = x.items.map((it) => (stationKey(it) === mine ? { ...it, readyAt: it.readyAt ?? new Date().toISOString() } : it));
        return { ...x, items, status: items.every((it) => it.readyAt) ? "ready" : x.status === "new" ? "preparing" : x.status };
      })
    );
    try {
      const out = await sendOrQueue(`/api/kitchen/orders/${o.id}`, "PATCH", { stationDone: mine });
      if (!out.queued && !out.res.ok) throw new Error((await out.res.json().catch(() => ({}))).error);
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    }
    load();
  };

  const cancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    await move(cancelTarget, "cancelled");
    setBusy(false);
    setCancelTarget(null);
  };

  const callFloor = async (o: StaffOrder) => {
    if (!o.table) return;
    try {
      const res = await fetch("/api/kitchen/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "waiter", tableNumber: o.table.number }),
      });
      if (!res.ok) throw new Error();
      toast.show(t("waiterCalled", { n: o.table.number }));
    } catch {
      toast.show(t("failed"), "error");
    }
  };

  const sendMessage = async () => {
    if (!msg.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg.trim(), targets: [msgTarget] }),
      });
      if (!res.ok) throw new Error();
      toast.show(t("messageSent"));
      setMsg("");
      setMsgOpen(false);
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const renderTicket = (o: StaffOrder, col: (typeof COLS)[number]) => {
    const mins = minutesSince(o.createdAt);
    const late = col.id !== "ready" && mins >= LATE_AFTER;
    const warm = col.id !== "ready" && mins >= LATE_AFTER / 2 && !late;
    return (
      <article
        key={o.id}
        className={`flex flex-col rounded-[10px] border bg-s-surface ${
          late ? "border-s-danger/60" : col.id === "ready" ? "border-s-free/40" : "border-s-line-strong"
        }`}
      >
        <header className="flex items-center justify-between gap-2 border-b border-s-line px-2.5 py-1.5">
          <div className="min-w-0">
            <p className="font-dish truncate text-[18px] leading-tight">
              {o.table ? (
                <>
                  {t("table")} <span className="tabular">{o.table.number}</span>
                </>
              ) : (
                t("takeaway")
              )}
            </p>
            <p className="tabular text-[10px] text-s-ink-3">
              #{o.id.slice(-4).toUpperCase()} · {time(o.createdAt)}
            </p>
          </div>
          <span
            className={`tabular flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
              late ? "bg-s-danger-soft text-s-danger" : warm ? "bg-s-accent-soft text-s-busy" : "text-s-ink-2"
            }`}
          >
            <Icon name={late ? "priority_high" : "timer"} size={12} />
            {t("minutes", { n: mins })}
          </span>
        </header>

        <ul className="flex flex-col gap-0.5 px-2.5 py-1.5">
          {o.items.map((it) => (
            <li key={it.id} className={`text-[12.5px] leading-snug ${it.readyAt ? "opacity-45" : ""}`}>
              <span className="tabular me-1 inline-block min-w-5 font-semibold text-s-accent">{it.qty}×</span>
              <span className={`font-medium ${it.readyAt ? "line-through" : ""}`}>{it.name}</span>
              {it.notes && <span className="block ps-6 text-[10.5px] text-s-busy">{it.notes}</span>}
            </li>
          ))}
        </ul>
        {filtering && col.id === "preparing" && (() => {
          const full = orders.find((x) => x.id === o.id);
          const waiting = [...new Set((full?.items ?? []).filter((it) => !it.readyAt && stationKey(it) !== station).map((it) => stationName(stationKey(it))))];
          return waiting.length ? <p className="mx-2.5 mb-1.5 text-[10px] text-s-ink-3">{t("stationWaiting", { names: waiting.join(", ") })}</p> : null;
        })()}
        {o.specialInstructions && (
          <p className="mx-2.5 mb-1.5 rounded-[6px] border border-s-line bg-s-bg px-2 py-1 text-[10.5px] text-s-ink-2">
            <Icon name="sticky_note_2" size={12} className="me-1 align-[-2px] text-s-accent" />
            {o.specialInstructions}
          </p>
        )}

        <footer className="mt-auto flex items-center gap-1 border-t border-s-line p-1.5">
          {col.id === "new" && (
            <button
              type="button"
              onClick={() => setCancelTarget(o)}
              aria-label={`${t("cancel")} #${o.id.slice(-4).toUpperCase()}`}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger"
            >
              <Icon name="close" size={15} />
            </button>
          )}
          {col.prev && (
            <button
              type="button"
              onClick={() => setBackTarget({ order: o, status: col.prev!.status })}
              title={t("back")}
              aria-label={`${t("back")} #${o.id.slice(-4).toUpperCase()}`}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
            >
              <Icon name="undo" size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={() => printTickets([o])}
            title={t("printTicket")}
            aria-label={`${t("printTicket")} #${o.id.slice(-4).toUpperCase()}`}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
          >
            <Icon name="print" size={15} />
          </button>
          {col.id === "ready" && o.table && (
            <button
              type="button"
              onClick={() => callFloor(o)}
              title={t("callWaiter")}
              aria-label={t("callWaiter")}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
            >
              <Icon name="campaign" size={15} />
            </button>
          )}
          {filtering && col.id === "preparing" ? (
            <button
              type="button"
              disabled={o.items.every((it) => it.readyAt)}
              onClick={() => stationReady(o)}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-[8px] bg-s-accent px-2 text-[12px] font-medium text-s-on-accent hover:brightness-110 disabled:opacity-40"
            >
              <Icon name={o.items.every((it) => it.readyAt) ? "check_circle" : "done"} size={14} />
              {o.items.every((it) => it.readyAt) ? t("stationDoneLine") : t("stationReady")}
            </button>
          ) : col.id === "ready" && o.table ? (
            <button
              type="button"
              onClick={() => callFloor(o)}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-[8px] border border-s-free/40 bg-s-free/10 px-2 text-[11.5px] font-medium text-s-free hover:bg-s-free/20"
            >
              <Icon name="room_service" size={14} />
              {lang === "ar" ? "بانتظار النادل" : lang === "en" ? "Waiter to serve" : "À servir"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => move(o, col.next.status)}
              className={`inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-[8px] px-2 text-[12px] font-medium ${
                col.id === "ready"
                  ? "border border-s-line-strong text-s-ink hover:bg-s-hover"
                  : "bg-s-accent text-s-on-accent hover:brightness-110"
              }`}
            >
              <Icon name={col.next.icon} size={14} />
              {t(col.next.key)}
            </button>
          )}
        </footer>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-[110rem] px-4 pb-10 pt-6 md:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-dish text-[44px] leading-none">{t("board")}</h1>
          {lateOrders.length > 0 && (
            <p className="tabular mt-2 inline-flex items-center gap-1.5 rounded-full bg-s-danger-soft px-3 py-1 text-[13px] font-medium text-s-danger" role="status">
              <Icon name="timer" size={16} />
              {t("lateCount", { n: lateOrders.length })}
            </p>
          )}
          <p className="tabular mt-1 text-[13px] text-s-ink-3">
            {byCol.new.length + byCol.preparing.length + byCol.ready.length} · {t("colNew")} {byCol.new.length} · {t("colPreparing")}{" "}
            {byCol.preparing.length} · {t("colReady")} {byCol.ready.length}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {stationsEnabled && stations.length > 0 && (
            <Tabs<string>
              label={t("stationAll")}
              value={station}
              onChange={setStation}
              options={[{ value: "all", label: t("stationAll") }, ...stations.map((x) => ({ value: x.id, label: x.name })), { value: "none", label: t("stationOther") }]}
            />
          )}
          <Tabs<"tickets" | "batch">
            label={t("board")}
            value={view}
            onChange={setView}
            options={[
              { value: "tickets", label: t("viewTickets") },
              { value: "batch", label: t("viewBatch") },
            ]}
          />
          <label className="flex h-11 w-[240px] items-center gap-2 rounded-[10px] border border-s-line bg-s-surface px-3 focus-within:border-s-line-strong">
            <Icon name="search" size={20} className="text-s-ink-3" />
            <span className="sr-only">{t("searchOrders")}</span>
            <input
              type="search"
              name="ticket-search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchOrders")}
              className="h-full w-full bg-transparent text-[14px] text-s-ink placeholder:text-s-ink-3 focus:outline-none"
            />
          </label>
          {byCol.new.length > 0 && (
            <SButton onClick={() => printTickets(byCol.new)}>
              <Icon name="print" size={18} />
              {t("printNew")} ({byCol.new.length})
            </SButton>
          )}
          <SButton onClick={() => setMsgOpen(true)}>
            <Icon name="campaign" size={18} />
            {t("messageTeam")}
          </SButton>
        </div>
      </div>

      {view === "batch" ? (
        <section className="mt-6" aria-labelledby="batch-h">
          <h2 id="batch-h" className="font-dish text-[30px] leading-none">
            {t("batchTitle")}
          </h2>
          <p className="mt-1 text-[13px] text-s-ink-3">{t("batchHint")}</p>
          {batch.length === 0 ? (
            <div className="mt-6">
              <Empty icon="skillet" title={t("batchEmpty")} />
            </div>
          ) : (
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {batch.map((g) => (
                <li key={g.name} className="flex items-center gap-4 rounded-[14px] border border-s-line bg-s-surface p-4">
                  <span className="font-dish tabular w-[64px] shrink-0 text-center text-[52px] leading-none text-s-accent">{g.qty}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[18px] font-medium leading-snug">{g.name}</p>
                    <p className="mt-1.5 flex flex-wrap gap-1.5">
                      {[...g.spots.entries()].map(([where, n]) => (
                        <span key={where} className="tabular rounded-full border border-s-line-strong px-2 py-0.5 text-[12px] text-s-ink-2">
                          {where}
                          {n > 1 && ` ×${n}`}
                        </span>
                      ))}
                    </p>
                    {g.withNotes > 0 && <p className="mt-1.5 text-[12px] text-s-busy">{t("batchWithNotes", { n: g.withNotes })}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <>
      {/* Phone / portrait tablet: one column at a time */}
      <div className="mt-5 lg:hidden">
        <Tabs<Col>
          label={t("board")}
          value={mobileCol}
          onChange={setMobileCol}
          options={COLS.map((c) => ({ value: c.id, label: t(c.key), count: byCol[c.id].length }))}
        />
      </div>

      {!loaded ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-[14px] bg-s-surface" />
          ))}
        </div>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-3">
          {COLS.map((col) => (
            <section key={col.id} aria-labelledby={`col-${col.id}`} className={`${mobileCol === col.id ? "block" : "hidden"} lg:block`}>
              <h2 id={`col-${col.id}`} className="s-label mb-3 hidden items-center gap-2 text-s-ink-2 lg:flex">
                <StatusDot status={col.id} pulse={col.id === "new" && byCol.new.length > 0} />
                {t(col.key)}
                <span className="tabular text-s-ink-3">{byCol[col.id].length}</span>
              </h2>
              <div className="grid grid-cols-1 gap-2.5 2xl:grid-cols-2">
                {byCol[col.id].length === 0 ? (
                  <div className="2xl:col-span-2">
                    <Empty icon={col.id === "ready" ? "room_service" : "receipt_long"} title={t("noTickets")} body={col.id === "new" ? t("noTicketsBody") : undefined} />
                  </div>
                ) : (
                  byCol[col.id].map((o) => renderTicket(o, col))
                )}

                {col.id === "ready" && recent.length > 0 && (
                  <div className="mt-4 2xl:col-span-2">
                    <h3 className="s-label text-s-ink-3">{t("recentlyServed")}</h3>
                    <ul className="mt-2 divide-y divide-s-line border-y border-s-line">
                      {recent.map((o) => (
                        <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px] text-s-ink-2">
                          <span className="min-w-0 truncate">
                            {o.table ? `${t("table")} ${o.table.number}` : t("takeaway")}
                            <span className="tabular text-s-ink-3"> · #{o.id.slice(-4).toUpperCase()}</span>
                          </span>
                          <SButton size="sm" variant="quiet" onClick={() => move(o, "ready")}>
                            <Icon name="undo" size={16} />
                            {t("recall")}
                          </SButton>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
        </>
      )}

      <Confirm
        open={!!cancelTarget}
        danger
        title={t("cancelOrderQ", { ref: cancelTarget?.id.slice(-4).toUpperCase() ?? "" })}
        body={t("cancelTicketBody")}
        confirmLabel={t("cancelOrder")}
        cancelLabel={t("back")}
        busy={busy}
        onConfirm={cancel}
        onClose={() => setCancelTarget(null)}
      />

      <Confirm
        open={!!backTarget}
        title={lang === "ar" ? "الرجوع خطوة للخلف؟" : lang === "en" ? "Move this order back one step?" : "Revenir d’une étape ?"}
        body={
          backTarget
            ? lang === "ar"
              ? `سيعود الطلب #${backTarget.order.id.slice(-4).toUpperCase()} إلى الحالة السابقة.`
              : lang === "en"
                ? `Order #${backTarget.order.id.slice(-4).toUpperCase()} will return to the previous step.`
                : `La commande #${backTarget.order.id.slice(-4).toUpperCase()} reviendra à l’étape précédente.`
            : undefined
        }
        confirmLabel={lang === "ar" ? "نعم، رجوع" : lang === "en" ? "Move back" : "Revenir"}
        cancelLabel={t("cancel")}
        busy={busy}
        onConfirm={async () => {
          if (!backTarget) return;
          setBusy(true);
          await move(backTarget.order, backTarget.status);
          setBusy(false);
          setBackTarget(null);
        }}
        onClose={() => setBackTarget(null)}
      />

      {/* Team message */}
      {msgOpen && (
        <div className="fixed inset-0 z-[90] grid place-items-center p-4">
          <div className="g-fade-in absolute inset-0 bg-black/60" onClick={() => !busy && setMsgOpen(false)} aria-hidden="true" />
          <form
            role="dialog"
            aria-modal="true"
            aria-label={t("messageTeam")}
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            onKeyDown={(e) => e.key === "Escape" && setMsgOpen(false)}
            className="g-rise relative w-full max-w-[28rem] rounded-[16px] border border-s-line bg-s-raised p-6"
          >
            <h2 className="font-dish text-[30px] leading-tight">{t("messageTeam")}</h2>
            <label className="mt-5 block">
              <span className="text-[12px] text-s-ink-3">{t("message")}</span>
              <textarea
                autoFocus
                name="team-message"
                rows={3}
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                placeholder={t("messagePh")}
                className="mt-1 w-full resize-none rounded-[10px] border border-s-line bg-s-bg px-3 py-2.5 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none"
              />
            </label>
            <fieldset className="mt-4">
              <legend className="text-[12px] text-s-ink-3">{t("sendTo")}</legend>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(
                  [
                    ["WAITER", "toWaiters"],
                    ["OWNER", "toOwner"],
                    ["BOTH", "toAll"],
                  ] as const
                ).map(([v, k]) => (
                  <label
                    key={v}
                    className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] border text-[14px] transition-colors has-[input:focus-visible]:outline has-[input:focus-visible]:outline-1 ${
                      msgTarget === v ? "border-s-accent bg-s-accent-soft text-s-ink" : "border-s-line text-s-ink-2 hover:border-s-line-strong"
                    }`}
                  >
                    <input type="radio" name="msg-target" value={v} checked={msgTarget === v} onChange={() => setMsgTarget(v)} className="sr-only" />
                    {t(k)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <SButton onClick={() => setMsgOpen(false)} disabled={busy}>
                {t("cancel")}
              </SButton>
              <SButton type="submit" variant="primary" disabled={busy || !msg.trim()}>
                <Icon name="send" size={18} />
                {t("send")}
              </SButton>
            </div>
          </form>
        </div>
      )}

      {toast.node}
    </div>
  );
}
