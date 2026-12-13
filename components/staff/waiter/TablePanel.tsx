"use client";

import { useMemo, useState } from "react";
import { Drawer, Icon, SButton, StatusDot, Confirm, Tabs } from "@/components/staff/ui";
import type { StaffCategory, StaffMenuItem, StaffTable, TableStatus } from "@/components/staff/types";
import { useStaffT, minutesSince, type StaffKey } from "@/lib/staff/i18n";
import { useStaffFlags } from "@/lib/staff/flags";
import { newId, sendOrQueue } from "@/lib/offline/outbox";
import PayDialog, { type PayMethod } from "@/components/staff/PayDialog";
import OptionsSheet, { hasOptions, lineKey, type TicketLine } from "@/components/staff/waiter/OptionsSheet";
import { useConfirm, useGuardedClose } from "@/lib/confirm";


const ORDER_STATUS_KEY: Record<string, StaffKey> = {
  new: "statusNew",
  preparing: "statusPreparing",
  ready: "statusReady",
  completed: "statusCompleted",
  cancelled: "statusCancelled",
};

interface Props {
  table: StaffTable | null;
  tables?: StaffTable[];
  menu: StaffCategory[];
  onClose: () => void;
  onChanged: () => void;
  notify: (msg: string, tone?: "ok" | "error") => void;
}

export default function TablePanel({ table, tables = [], menu, onClose, onChanged, notify }: Props) {
  const { t, price, lang } = useStaffT();
  const { canPay: mayPay, role } = useStaffFlags();
  const cashier = role === "CASHIER"; // the cashier pays at the till screen (discounts, split), not here
  const canPay = mayPay && !cashier;
  const confirm = useConfirm();
  const [ticket, setTicket] = useState<TicketLine[]>([]);
  const [sheet, setSheet] = useState<{ item: StaffMenuItem; line?: TicketLine } | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [view, setView] = useState<"add" | "bill">("add");
  const [busy, setBusy] = useState<null | "send" | "pay" | "close" | "status">(null);
  const [confirmClose, setConfirmClose] = useState(false);

  const nameOf = (o: { name: string; nameAr?: string | null; nameEn?: string | null }) =>
    lang === "ar" ? o.nameAr || o.name : lang === "en" ? o.nameEn || o.name : o.name;

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menu
      .filter((c) => cat === "all" || c.id === cat)
      .flatMap((c) => c.items)
      .filter((i) => !q || [i.name, i.nameAr, i.nameEn].filter(Boolean).join(" ").toLowerCase().includes(q));
  }, [menu, cat, query]);

  const requestClose = useGuardedClose(ticket.length > 0 || notes.trim() !== "", () => {
    setTicket([]);
    setNotes("");
    setQuery("");
    setView("add");
    onClose();
  });

  if (!table) return null;

  const orders = table.orders ?? [];
  const billTotal = orders.reduce((s, o) => s + o.total, 0);
  const ticketTotal = ticket.reduce((s, l) => s + l.price * l.qty, 0);
  const ticketCount = ticket.reduce((s, l) => s + l.qty, 0);
  const payable = orders.filter((o) => ["ready", "completed"].includes(o.status) && !o.paidAt);
  const since = orders[0] ? minutesSince(orders[0].createdAt) : null;

  /** add a line; an identical line (same dish and choices) just gets +qty */
  const putLine = (l: TicketLine, replaceKey?: string) =>
    setTicket((p) => {
      const rest = replaceKey ? p.filter((x) => x.key !== replaceKey) : p;
      return rest.some((x) => x.key === l.key) ? rest.map((x) => (x.key === l.key ? { ...x, qty: x.qty + l.qty } : x)) : [...rest, l];
    });
  const add = (i: StaffMenuItem) => {
    // dishes with sizes / ingredients open the choices sheet; simple dishes go straight in
    if (hasOptions(i)) return setSheet({ item: i });
    const base = { id: i.id, size: null, extras: [] as string[], removed: [] as string[], notes: "" };
    putLine({ ...base, key: lineKey(base), name: i.name, price: i.price, qty: 1 });
  };
  const dec = (key: string) => setTicket((p) => p.map((l) => (l.key === key ? { ...l, qty: l.qty - 1 } : l)).filter((l) => l.qty > 0));
  const qtyOf = (id: string) => ticket.filter((l) => l.id === id).reduce((s, l) => s + l.qty, 0);
  const editLine = (l: TicketLine) => {
    const item = menu.flatMap((c) => c.items).find((x) => x.id === l.id);
    if (item) setSheet({ item, line: l });
  };

  const transfer = async (to: StaffTable) => {
    const merge = to.status === "occupied";
    if (!(await confirm({ title: t("cfTransfer", { n: to.number }), body: merge ? t("cfTransferMerge") : t("cfTransferBody"), confirmLabel: t("cfBtnTransfer") }))) return;
    setBusy("status");
    try {
      const res = await fetch("/api/admin/tables/transfer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromId: table!.id, toId: to.id }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      notify(t("transferOk"));
      setTransferOpen(false);
      onChanged();
      onClose();
    } catch (e) {
      notify(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    setTicket([]);
    setNotes("");
    setQuery("");
    setView("add");
  };

  const send = async () => {
    if (!ticket.length) return;
    if (!(await confirm({ title: t("cfSend"), body: t("cfSendBody", { n: ticketCount, total: price(ticketTotal) }), confirmLabel: t("cfBtnSend") }))) return;
    setBusy("send");
    try {
      // No connection: the order is kept on this device and sent when it is back (clientRef prevents duplicates)
      const out = await sendOrQueue("/api/orders", "POST", {
        clientRef: newId(),
        restaurantId: table.restaurantId,
        tableId: table.id,
        orderType: "dine-in",
        specialInstructions: notes.trim() || undefined,
        items: ticket.map((l) => ({ id: l.id, qty: l.qty, size: l.size, extras: l.extras, removed: l.removed, notes: l.notes || null })),
      });
      if (out.queued) {
        notify(t("queuedOk"));
        reset();
        onClose();
        return;
      }
      if (!out.res.ok) throw new Error((await out.res.json().catch(() => ({}))).error);
      notify(t("sent"));
      reset();
      onChanged();
    } catch (e) {
      notify(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(null);
    }
  };

  const payWith = async (method: PayMethod) => {
    setPayOpen(false);
    setBusy("pay");
    try {
      // one payment for the whole table: one bill, one receipt number, one line in the till
      const res = await fetch("/api/caisse/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderIds: payable.map((o) => o.id), method }),
      });
      if (!res.ok) throw new Error();
      notify(t("paidOk"));
      onChanged();
      onClose();
    } catch {
      notify(t("failed"), "error");
    } finally {
      setBusy(null);
    }
  };

  const setStatus = async (status: TableStatus) => {
    setBusy("status");
    try {
      const res = await fetch(`/api/admin/tables/${table.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      notify(t("updated"));
      onChanged();
      onClose();
    } catch {
      notify(t("failed"), "error");
    } finally {
      setBusy(null);
    }
  };

  const closeTable = async () => {
    setBusy("close");
    try {
      for (const o of orders) {
        await fetch(`/api/kitchen/orders/${o.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completed" }),
        });
      }
      const res = await fetch(`/api/admin/tables/${table.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cleaning" }),
      });
      if (!res.ok) throw new Error();
      notify(t("updated"));
      setConfirmClose(false);
      onChanged();
      onClose();
    } catch {
      notify(t("failed"), "error");
    } finally {
      setBusy(null);
    }
  };

  const print = () => {
    const last = orders[orders.length - 1];
    // keep window.opener so the receipt page auto-prints
    if (last) window.open(`/receipt/${last.id}`, "_blank");
  };

  const statusLabel: Record<TableStatus, StaffKey> = { available: "free", occupied: "occupied", reserved: "reserved", cleaning: "cleaning" };

  /* ── Pieces ─────────────────────────────────────────── */
  const picker = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 border-b border-s-line px-5 py-4">
        <label className="flex h-11 items-center gap-2.5 rounded-[10px] border border-s-line bg-s-bg px-3 focus-within:border-s-line-strong">
          <Icon name="search" size={20} className="text-s-ink-3" />
          <span className="sr-only">{t("search")}</span>
          <input
            type="search"
            name="dish-search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
            className="h-full w-full bg-transparent text-[15px] text-s-ink placeholder:text-s-ink-3 focus:outline-none"
          />
        </label>
        <Tabs
          label={t("addItems")}
          value={cat}
          onChange={setCat}
          options={[{ value: "all", label: t("all") }, ...menu.map((c) => ({ value: c.id, label: nameOf(c) }))]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5" style={{ overscrollBehavior: "contain" }}>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-3">
          {items.map((i) => {
            const q = qtyOf(i.id);
            return (
              <button
                key={i.id}
                type="button"
                disabled={!i.available}
                onClick={() => add(i)}
                className={`relative flex min-h-[92px] flex-col justify-between rounded-[12px] border p-3 text-start transition-[background-color,border-color,transform,translate,scale] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35 ${
                  q > 0 ? "border-s-accent/60 bg-s-accent-soft" : "border-s-line bg-s-raised hover:border-s-line-strong"
                }`}
              >
                <span className="line-clamp-2 text-[14px] leading-snug text-s-ink">{nameOf(i)}</span>
                <span className="tabular mt-2 text-[13px] text-s-ink-2">{i.available ? price(i.price) : t("soldOut")}</span>
                {q > 0 && (
                  <span key={q} className="g-pop tabular absolute end-2 top-2 grid h-6 min-w-6 place-items-center rounded-full bg-s-accent px-1.5 text-[12px] font-semibold text-s-on-accent">
                    {q}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const bill = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5" style={{ overscrollBehavior: "contain" }}>
        <h3 className="s-label text-s-ink-3">{t("currentBill")}</h3>
        {orders.length === 0 ? (
          <p className="mt-3 text-[14px] text-s-ink-3">{t("noActiveOrders")}</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-4">
            {orders.map((o) => (
              <li key={o.id} className="rounded-[12px] border border-s-line bg-s-bg/50 p-3.5">
                <div className="flex items-center justify-between gap-2 text-[12px] text-s-ink-3">
                  <span className="tabular">#{o.id.slice(-4).toUpperCase()} · {t("minutes", { n: minutesSince(o.createdAt) })}</span>
                  <span className="flex items-center gap-1.5">
                    <StatusDot status={o.status} pulse={o.status === "ready"} />
                    {t(ORDER_STATUS_KEY[o.status] ?? "statusNew")}
                  </span>
                </div>
                <ul className="mt-2 flex flex-col gap-1">
                  {o.items.map((it) => (
                    <li key={it.id} className="flex justify-between gap-3 text-[14px]">
                      <span className="min-w-0">
                        <span className="tabular me-2 text-s-ink-3">{it.qty}×</span>
                        {it.name}
                        {it.notes && <span className="block ps-6 text-[12px] text-s-ink-3">{it.notes}</span>}
                      </span>
                      <span className="tabular shrink-0 text-s-ink-2">{price(it.price * it.qty)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}

        {ticket.length > 0 && (
          <div className="mt-6">
            <h3 className="s-label text-s-accent">{t("newItems")}</h3>
            <ul className="mt-3 divide-y divide-s-line border-y border-s-line">
              {ticket.map((l) => (
                <li key={l.key} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1 text-[14px]">
                    <span className="block truncate">{l.name}</span>
                    {(l.extras.length > 0 || l.removed.length > 0 || l.notes) && (
                      <span className="block text-[12px] leading-snug text-s-busy">
                        {[l.extras.length ? `+ ${l.extras.join(", ")}` : "", l.removed.length ? `${t("optWithout")} ${l.removed.join(", ")}` : "", l.notes].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </span>
                  <button type="button" onClick={() => editLine(l)} aria-label={`${t("editLine")}  -  ${l.name}`} title={t("editLine")} className="grid h-8 w-8 place-items-center rounded-full text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                    <Icon name="edit_note" size={18} />
                  </button>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => dec(l.key)} aria-label={`− ${l.name}`} className="grid h-8 w-8 place-items-center rounded-full border border-s-line-strong hover:bg-s-hover">
                      <Icon name={l.qty === 1 ? "delete" : "remove"} size={16} />
                    </button>
                    <span className="tabular w-7 text-center text-[14px]">{l.qty}</span>
                    <button
                      type="button"
                      onClick={() => setTicket((p) => p.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)))}
                      aria-label={`+ ${l.name}`}
                      className="grid h-8 w-8 place-items-center rounded-full border border-s-line-strong hover:bg-s-hover"
                    >
                      <Icon name="add" size={16} />
                    </button>
                  </div>
                  <span className="tabular w-20 text-end text-[14px] text-s-ink-2">{price(l.price * l.qty)}</span>
                </li>
              ))}
            </ul>
            <label className="mt-4 block">
              <span className="text-[12px] text-s-ink-3">{t("notes")}</span>
              <input
                name="kitchen-note"
                autoComplete="off"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("notesPh")}
                className="mt-1 h-10 w-full border-0 border-b border-s-line bg-transparent text-[14px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none"
              />
            </label>
          </div>
        )}
      </div>

      <div className="pb-safe border-t border-s-line bg-s-surface px-5 py-4">
        <div className="flex items-baseline justify-between">
          <span className="s-label text-s-ink-3">{t("total")}</span>
          <span className="tabular font-dish text-[30px] leading-none">{price(billTotal + ticketTotal)}</span>
        </div>
        {ticket.length > 0 ? (
          <SButton variant="primary" size="lg" className="mt-4 w-full" onClick={send} disabled={busy !== null}>
            {busy === "send" ? (
              t("sending")
            ) : (
              <>
                <Icon name="send" size={18} />
                {t("sendToKitchen")}
                <span className="tabular opacity-70">· {price(ticketTotal)}</span>
              </>
            )}
          </SButton>
        ) : (
          <div className="mt-4">
            <div className={`grid gap-2 ${canPay ? "grid-cols-2" : "grid-cols-1"}`}>
              <SButton onClick={print} disabled={!orders.length}>
                <Icon name="print" size={18} />
                {t("printBill")}
              </SButton>
              {canPay && (
                <SButton variant="primary" onClick={() => setPayOpen(true)} disabled={!payable.length || busy !== null}>
                  <Icon name="payments" size={18} />
                  {busy === "pay" ? t("sending") : t("payBill")}
                </SButton>
              )}
            </div>
            {cashier && payable.length > 0 && (
              <a href={`/caisse?table=${encodeURIComponent(table.number)}`} className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-s-accent px-4 text-[14px] font-medium text-s-on-accent">
                <Icon name="point_of_sale" size={18} />
                {t("payBill")}
              </a>
            )}
            {!canPay && !cashier && payable.length > 0 && <p className="mt-2 text-center text-[12px] text-s-ink-3">{t("payByManagement")}</p>}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <Drawer
      open
      onClose={requestClose}
      label={`${t("table")} ${table.number}`}
    >
      {/* Header */}
      <div className="flex items-start gap-4 border-b border-s-line px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 whitespace-nowrap text-[12px] text-s-ink-2">
            <StatusDot status={table.status} />
            <span className="s-label">{t(statusLabel[table.status])}</span>
            <span aria-hidden="true">·</span>
            <span>{t("seats", { n: table.capacity })}</span>
            {since !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular">{t("minutes", { n: since })}</span>
              </>
            )}
          </p>
          <h2 className="font-dish mt-1 text-[40px] leading-none">
            {t("table")} <span className="tabular">{table.number}</span>
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          {table.status === "available" && (
            <SButton size="sm" variant="quiet" onClick={() => setStatus("reserved")} disabled={busy !== null}>
              <Icon name="event_seat" size={18} />
              <span className="hidden sm:inline">{t("reserve")}</span>
            </SButton>
          )}
          {orders.length > 0 && tables.length > 1 && (
            <SButton size="sm" variant="quiet" onClick={() => setTransferOpen(true)} disabled={busy !== null}>
              <Icon name="move_up" size={18} />
              <span className="hidden sm:inline">{t("transfer")}</span>
            </SButton>
          )}
          {table.status === "occupied" && (
            <SButton size="sm" variant="quiet" onClick={() => setConfirmClose(true)} disabled={busy !== null}>
              <Icon name="cleaning_services" size={18} />
              <span className="hidden sm:inline">{t("closeTable")}</span>
            </SButton>
          )}
          <button
            type="button"
            onClick={requestClose}
            aria-label={t("close")}
            className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-2 hover:bg-s-hover hover:text-s-ink"
          >
            <Icon name="close" size={22} />
          </button>
        </div>
      </div>

      {/* Phone/tablet-portrait: switch between picker and bill */}
      <div className="border-b border-s-line px-5 py-2.5 lg:hidden">
        <Tabs
          label={`${t("table")} ${table.number}`}
          value={view}
          onChange={setView}
          options={[
            { value: "add", label: t("addItems"), count: ticketCount || undefined },
            { value: "bill", label: t("currentBill"), count: orders.length || undefined },
          ]}
        />
      </div>

      <div className="flex min-h-0 flex-1">
        <div className={`min-h-0 min-w-0 flex-1 flex-col lg:flex ${view === "add" ? "flex" : "hidden"}`}>{picker}</div>
        <div className={`min-h-0 w-full flex-col border-s border-s-line lg:flex lg:w-[380px] lg:shrink-0 ${view === "bill" ? "flex" : "hidden"}`}>{bill}</div>
      </div>

      {/* Phone: floating ticket bar while picking */}
      {view === "add" && ticketCount > 0 && (
        <div className="pb-safe border-t border-s-line bg-s-surface px-5 py-3 lg:hidden">
          <SButton variant="primary" size="lg" className="w-full" onClick={() => setView("bill")}>
            {t("newItems")} · <span className="tabular">{ticketCount}</span>
            <span className="tabular ms-auto">{price(ticketTotal)}</span>
          </SButton>
        </div>
      )}

      <PayDialog open={payOpen} total={price(payable.reduce((s, o) => s + o.total, 0))} busy={busy === "pay"} onPick={payWith} onClose={() => setPayOpen(false)} />

      {sheet && (
        <OptionsSheet
          item={sheet.item}
          line={sheet.line}
          onClose={() => setSheet(null)}
          onDone={(l) => {
            putLine(l, sheet.line?.key);
            setSheet(null);
          }}
        />
      )}

      {transferOpen && (
        <div className="fixed inset-0 z-[88] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={t("transferTitle", { n: table.number })}>
          <div className="absolute inset-0 bg-black/65" onClick={() => setTransferOpen(false)} aria-hidden="true" />
          <div className="g-rise relative w-full max-w-[28rem] rounded-[16px] border border-s-line bg-s-raised p-6">
            <h2 className="font-dish text-[28px] leading-tight">{t("transferTitle", { n: table.number })}</h2>
            <p className="mt-1 text-[14px] text-s-ink-2">{t("transferPick")}</p>
            <ul className="mt-4 grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
              {tables
                .filter((x) => x.id !== table.id && x.status !== "cleaning")
                .map((x) => (
                  <li key={x.id}>
                    <button
                      type="button"
                      onClick={() => transfer(x)}
                      className="flex w-full flex-col items-center gap-1 rounded-[12px] border border-s-line bg-s-surface px-2 py-3 hover:border-s-line-strong hover:bg-s-hover"
                    >
                      <span className="font-dish tabular text-[24px] leading-none">{x.number}</span>
                      <span className="flex items-center gap-1.5 text-[11px] text-s-ink-3">
                        <StatusDot status={x.status} />
                        {t(statusLabel[x.status])}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
            <SButton className="mt-4 w-full" onClick={() => setTransferOpen(false)}>
              {t("cancel")}
            </SButton>
          </div>
        </div>
      )}

      <Confirm
        open={confirmClose}
        title={t("closeTableQ", { n: table.number })}
        body={t("closeTableBody")}
        confirmLabel={t("closeTable")}
        cancelLabel={t("cancel")}
        busy={busy === "close"}
        onConfirm={closeTable}
        onClose={() => setConfirmClose(false)}
      />
    </Drawer>
  );
}
