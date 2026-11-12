"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/admin/AdminShell";
import { Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Station {
  id: string;
  name: string;
  dishes: number;
}
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

/** Kitchen stations (grill, cold, bar...). Shown in Settings once the owner switches the module on. */
export default function StationsCard() {
  const { t, num } = useAdminT();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [rows, setRows] = useState<Station[] | null>(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/stations", { cache: "no-store" });
      setRows(r.ok ? (await r.json()).stations : []);
    } catch {
      setRows([]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const call = async (method: string, body?: unknown, qs = "") => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/stations${qs}`, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      toast.show(t("saved"));
      await load();
      return true;
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!name.trim()) return;
    if (!(await confirm({ title: ts("cfAdd"), body: ts("cfAddBody"), confirmLabel: ts("cfBtnAdd") }))) return;
    if (await call("POST", { name })) setName("");
  };
  const rename = async () => {
    if (!editing || !editing.name.trim()) return;
    if (!(await confirm({ title: ts("cfSave"), body: ts("cfSaveBody"), confirmLabel: ts("cfBtnSave") }))) return;
    if (await call("PATCH", editing)) setEditing(null);
  };
  const remove = async (s: Station) => {
    if (!(await confirm({ title: t("deleteStationQ", { name: s.name }), body: t("deleteStationBody"), confirmLabel: t("delete"), danger: true }))) return;
    await call("DELETE", undefined, `?id=${s.id}`);
  };

  return (
    <Card title={t("stationsTitle")}>
      <p className="px-5 pt-4 text-[13px] leading-relaxed text-s-ink-3">{t("stationsHint")}</p>
      <form
        className="flex gap-2 px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input name="station-name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("stationName")} className={field} maxLength={40} />
        <SButton type="submit" variant="primary" disabled={busy || !name.trim()}>
          <Icon name="add" size={18} />
          {t("addStation")}
        </SButton>
      </form>
      {rows === null ? (
        <div className="mx-5 mb-5 h-14 animate-pulse rounded-[12px] bg-s-raised" aria-busy="true" />
      ) : rows.length === 0 ? (
        <div className="px-5 pb-5">
          <Empty icon="skillet" title={t("stationNone")} />
        </div>
      ) : (
        <ul className="divide-y divide-s-line border-t border-s-line">
          {rows.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3">
              {editing?.id === s.id ? (
                <form
                  className="flex flex-1 gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    rename();
                  }}
                >
                  <input autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={`${field} !h-10`} maxLength={40} aria-label={t("stationName")} />
                  <SButton type="submit" size="sm" variant="primary" disabled={busy || !editing.name.trim()}>
                    {t("save")}
                  </SButton>
                  <SButton size="sm" onClick={() => setEditing(null)}>
                    {t("cancel")}
                  </SButton>
                </form>
              ) : (
                <>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-s-accent-soft text-s-accent">
                    <Icon name="skillet" size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{s.name}</span>
                    <span className="tabular block text-[12px] text-s-ink-3">{t("stationDishes", { n: num(s.dishes) })}</span>
                  </span>
                  <button type="button" onClick={() => setEditing({ id: s.id, name: s.name })} aria-label={`${t("edit")} ${s.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                    <Icon name="edit" size={18} />
                  </button>
                  <button type="button" onClick={() => remove(s)} aria-label={`${t("delete")} ${s.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger">
                    <Icon name="delete" size={18} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {toast.node}
    </Card>
  );
}
