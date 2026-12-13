"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Drawer, Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Reservation {
  id: string;
  name: string;
  phone: string | null;
  partySize: number;
  at: string;
  status: "booked" | "arrived" | "cancelled" | "noshow";
  notes: string | null;
  table: { id: string; number: string } | null;
}
interface TableOpt {
  id: string;
  number: string;
}

const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const localInput = (d: Date) => `${iso(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Reservations of one day: list, add, edit, mark arrived / no-show / cancelled. */
export default function ReservationsView({ mode = "waiter" }: { mode?: "waiter" | "owner" }) {
  const { t, time, lang } = useStaffT();
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [day, setDay] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [rows, setRows] = useState<Reservation[] | null>(null);
  const [tables, setTables] = useState<TableOpt[]>([]);
  const [edit, setEdit] = useState<Reservation | "new" | null>(null);
  const blank = () => ({ name: "", phone: "", partySize: "2", at: localInput(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 20, 0)), tableId: "", notes: "" });
  const [form, setForm] = useState(blank);
  const [initial, setInitial] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/reservations?from=${iso(day)}&to=${iso(day)}`, { cache: "no-store" });
      if (r.ok) setRows((await r.json()).reservations ?? []);
      else setRows([]);
    } catch {
      setRows((x) => x ?? []);
    }
  }, [day]);

  useEffect(() => {
    setRows(null);
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 30000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    fetch("/api/admin/tables", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setTables((d.tables ?? []).map((x: TableOpt) => ({ id: x.id, number: x.number }))))
      .catch(() => {});
  }, []);

  const open = (r: Reservation | "new") => {
    const f =
      r === "new"
        ? blank()
        : { name: r.name, phone: r.phone ?? "", partySize: String(r.partySize), at: localInput(new Date(r.at)), tableId: r.table?.id ?? "", notes: r.notes ?? "" };
    setForm(f);
    setInitial(JSON.stringify(f));
    setEdit(r);
  };
  const dirty = edit !== null && JSON.stringify(form) !== initial;
  const close = useGuardedClose(dirty, () => setEdit(null));

  const save = async () => {
    if (!form.name.trim() || !form.at) return;
    const isNew = edit === "new";
    if (!(await confirm({ title: t(isNew ? "cfAdd" : "cfSave"), body: t(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: t(isNew ? "cfBtnAdd" : "cfBtnSave") }))) return;
    setBusy(true);
    try {
      const payload = { name: form.name, phone: form.phone, partySize: Number(form.partySize) || 2, at: new Date(form.at).toISOString(), tableId: form.tableId || null, notes: form.notes };
      const res = await fetch("/api/admin/reservations", {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isNew ? payload : { id: (edit as Reservation).id, ...payload }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      toast.show(t("updated"));
      setEdit(null);
      // jump to the day of the reservation that was just saved
      const when = new Date(form.at);
      const d = new Date(when.getFullYear(), when.getMonth(), when.getDate());
      if (d.getTime() !== day.getTime()) setDay(d);
      else load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (r: Reservation, status: Reservation["status"], q: { title: "cfResArrived" | "cfResCancel" | "cfResNoShow"; body?: "cfResArrivedBody" }) => {
    if (!(await confirm({ title: t(q.title), body: q.body ? t(q.body) : undefined, danger: status !== "arrived" }))) return;
    const res = await fetch("/api/admin/reservations", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, status }) });
    toast.show(res.ok ? t("updated") : t("failed"), res.ok ? "ok" : "error");
    load();
  };

  const dayLabel = useMemo(
    () => new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-DZ", { weekday: "long", day: "numeric", month: "long", numberingSystem: "latn" }).format(day),
    [day, lang]
  );
  const isToday = iso(day) === iso(new Date());
  const statusCls: Record<Reservation["status"], string> = {
    booked: "border-s-line-strong text-s-ink-2",
    arrived: "border-s-free/50 text-s-free",
    cancelled: "border-s-danger/40 text-s-danger",
    noshow: "border-s-busy/50 text-s-busy",
  };
  const statusKey = { booked: "resBooked", arrived: "resArrived", cancelled: "resCancelled", noshow: "resNoShow" } as const;
  const live = (rows ?? []).filter((r) => r.status === "booked" || r.status === "arrived");

  return (
    <div className={mode === "owner" ? "mx-auto max-w-[64rem]" : "mx-auto max-w-[64rem] px-4 pb-10 pt-6 md:px-6"}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-dish text-[44px] leading-none">{t("reservations")}</h1>
          <p className="mt-1 text-[14px] capitalize text-s-ink-3">
            {dayLabel} · {rows ? live.length : "…"}
          </p>
        </div>
        <SButton variant="primary" onClick={() => open("new")}>
          <Icon name="add" size={18} />
          {t("resNew")}
        </SButton>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setDay(addDays(day, -1))} aria-label="−1" className="grid h-10 w-10 place-items-center rounded-[10px] border border-s-line hover:bg-s-hover">
          <Icon name="chevron_left" size={20} className="rtl:rotate-180" />
        </button>
        <input
          type="date"
          aria-label={t("resTime")}
          value={iso(day)}
          onChange={(e) => e.target.value && setDay(new Date(`${e.target.value}T00:00:00`))}
          className="h-10 rounded-[10px] border border-s-line bg-s-surface px-3 text-[14px] text-s-ink focus:border-s-accent focus:outline-none"
        />
        <button type="button" onClick={() => setDay(addDays(day, 1))} aria-label="+1" className="grid h-10 w-10 place-items-center rounded-[10px] border border-s-line hover:bg-s-hover">
          <Icon name="chevron_right" size={20} className="rtl:rotate-180" />
        </button>
        {!isToday && (
          <SButton
            size="sm"
            onClick={() => {
              const d = new Date();
              d.setHours(0, 0, 0, 0);
              setDay(d);
            }}
          >
            {t("resToday")}
          </SButton>
        )}
      </div>

      {rows === null ? (
        <div className="mt-6 flex flex-col gap-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-[12px] bg-s-surface" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-8">
          <Empty icon="event_seat" title={t("resNone")} body={t("resNoneBody")} />
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-2.5">
          {rows.map((r) => {
            const done = r.status !== "booked";
            return (
              <li key={r.id} className={`a-rise flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[14px] border border-s-line bg-s-surface p-4 ${r.status === "cancelled" || r.status === "noshow" ? "opacity-60" : ""}`}>
                <span className="font-dish tabular w-[72px] shrink-0 text-[32px] leading-none">{time(r.at)}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[16px] font-medium">
                    {r.name}
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-normal ${statusCls[r.status]}`}>{t(statusKey[r.status])}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-s-ink-3">
                    <span className="tabular">{t("resPeople", { n: r.partySize })}</span>
                    {r.table && (
                      <span>
                        {t("table")} <span className="tabular">{r.table.number}</span>
                      </span>
                    )}
                    {r.phone && (
                      <a href={`tel:${r.phone}`} className="tabular inline-flex items-center gap-1 hover:text-s-accent">
                        <Icon name="call" size={14} />
                        {r.phone}
                      </a>
                    )}
                  </p>
                  {r.notes && <p className="mt-1 text-[13px] text-s-ink-2">{r.notes}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {!done && (
                    <>
                      <SButton size="sm" variant="primary" onClick={() => setStatus(r, "arrived", { title: "cfResArrived", body: "cfResArrivedBody" })}>
                        <Icon name="how_to_reg" size={16} />
                        {t("resMarkArrived")}
                      </SButton>
                      <SButton size="sm" onClick={() => setStatus(r, "noshow", { title: "cfResNoShow" })}>
                        {t("resMarkNoShow")}
                      </SButton>
                      <SButton size="sm" variant="quiet" onClick={() => setStatus(r, "cancelled", { title: "cfResCancel" })}>
                        {t("resCancelBtn")}
                      </SButton>
                    </>
                  )}
                  <button type="button" onClick={() => open(r)} aria-label={`${t("resEdit")}  -  ${r.name}`} className="grid h-9 w-9 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                    <Icon name="edit" size={17} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Drawer open={edit !== null} onClose={close} label={t("resNew")} width={460}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{edit === "new" ? t("resNew") : t("resEdit")}</h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-6">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("resName")}
              <input name="res-name" autoComplete="off" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("resPhone")}
                <input name="res-phone" type="tel" inputMode="tel" autoComplete="off" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("resParty")}
                <input name="res-party" type="number" inputMode="numeric" min={1} max={50} value={form.partySize} onChange={(e) => setForm({ ...form, partySize: e.target.value })} className={`${field} tabular`} />
              </label>
            </div>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("resTime")}
              <input name="res-at" type="datetime-local" required value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} className={`${field} tabular`} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("resTable")}
              <select name="res-table" value={form.tableId} onChange={(e) => setForm({ ...form, tableId: e.target.value })} className={field}>
                <option value="">{t("resNoTable")}</option>
                {tables.map((x) => (
                  <option key={x.id} value={x.id}>
                    {t("table")} {x.number}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("resNotes")}
              <textarea name="res-notes" rows={3} maxLength={300} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="resize-none rounded-[10px] border border-s-line bg-s-bg px-3 py-2.5 text-[15px] focus:border-s-accent focus:outline-none" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={close}>{t("cancel")}</SButton>
            <SButton type="submit" variant="primary" disabled={busy || !form.name.trim() || !form.at}>
              {busy ? t("sending") : t("cfBtnSave")}
            </SButton>
          </div>
        </form>
      </Drawer>
      {toast.node}
    </div>
  );
}
