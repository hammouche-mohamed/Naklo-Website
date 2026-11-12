"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { Confirm, Drawer, Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";
import { resetStaffFlags } from "@/lib/staff/flags";

interface Item {
  id: string;
  name: string;
  unit?: string | null;
  stock: number | null;
  lowThreshold?: number | null;
}
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";
const blank = { name: "", unit: "", stock: "", unlimited: false, threshold: "3" };

export default function StockPage() {
  const { t } = useAdminT();
  const toast = useStaffToast();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const { restaurant, reload } = useAdmin();
  const [enabling, setEnabling] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [form, setForm] = useState(blank);
  const [del, setDel] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [initial, setInitial] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/inventory", { cache: "no-store" });
      setItems(r.ok ? (await r.json()).items ?? [] : []);
    } catch {
      setItems([]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const open = (x: Item | "new") => {
    const f = x === "new" ? blank : { name: x.name, unit: x.unit ?? "", stock: x.stock === null ? "" : String(x.stock), unlimited: x.stock === null, threshold: String(x.lowThreshold ?? 3) };
    setForm(f);
    setInitial(JSON.stringify(f));
    setEditing(x);
  };
  const dirty = editing !== null && JSON.stringify(form) !== initial;
  const close = useGuardedClose(dirty, () => setEditing(null));

  const save = async () => {
    if (!form.name.trim()) return;
    const isNew = editing === "new";
    if (!(await confirm({ title: ts(isNew ? "cfAdd" : "cfSave"), body: ts(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: ts(isNew ? "cfBtnAdd" : "cfBtnSave") }))) return;
    setBusy(true);
    const payload = {
      name: form.name.trim(),
      unit: form.unit.trim() || null,
      stock: form.unlimited ? null : Math.max(0, Number(form.stock) || 0),
      lowThreshold: Math.max(0, Number(form.threshold) || 0),
    };
    try {
      const res =
        editing === "new"
          ? await fetch("/api/admin/inventory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
          : await fetch(`/api/admin/inventory/${(editing as Item).id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error();
      toast.show(t("saved"));
      setEditing(null);
      load();
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const adjust = async (it: Item, delta: number) => {
    if (it.stock === null) return;
    const v = Math.max(0, it.stock + delta);
    setItems((l) => l?.map((x) => (x.id === it.id ? { ...x, stock: v } : x)) ?? null);
    try {
      const res = await fetch(`/api/admin/inventory/${it.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stock: v }) });
      if (!res.ok) throw new Error();
    } catch {
      toast.show(t("failed"), "error");
      load();
    }
  };

  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/inventory/${del.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setDel(null);
      load();
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const enable = async () => {
    setEnabling(true);
    try {
      const res = await fetch("/api/admin/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings: { stockEnabled: true } }) });
      if (!res.ok) throw new Error();
      resetStaffFlags();
      await reload();
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setEnabling(false);
    }
  };

  if (restaurant && restaurant.settings?.stockEnabled !== true) {
    return (
      <div className="mx-auto max-w-[40rem]">
        <PageHeader title={t("stock")} />
        <Empty icon="inventory_2" title={t("stockOff")} body={t("stockOffBody")} />
        <div className="mt-5 flex justify-center">
          <SButton variant="primary" onClick={enable} disabled={enabling}>
            {t("stockEnable")}
          </SButton>
        </div>
        {toast.node}
      </div>
    );
  }

  const lowCount = (items ?? []).filter((i) => i.stock !== null && i.stock <= (i.lowThreshold ?? 3)).length;

  return (
    <div className="mx-auto max-w-[64rem]">
      <PageHeader
        title={t("stock")}
        sub={items ? `${items.length} · ${t("lowStock")} ${lowCount}` : t("loading")}
        actions={
          <SButton variant="primary" onClick={() => open("new")}>
            <Icon name="add" size={18} />
            {t("newStockItem")}
          </SButton>
        }
      />

      {items === null ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-[12px] bg-s-surface" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty icon="inventory_2" title={t("newStockItem")} body={t("stockEmpty")} />
      ) : (
        <Card>
          <ul className="divide-y divide-s-line">
            {items.map((it) => {
              const low = it.stock !== null && it.stock <= (it.lowThreshold ?? 3);
              return (
                <li key={it.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                  <button type="button" onClick={() => open(it)} className="min-w-0 flex-1 text-start">
                    <p className="truncate text-[15px] hover:underline">{it.name}</p>
                    <p className={`text-[12px] ${low ? "text-s-danger" : "text-s-ink-3"}`}>
                      {it.stock === null ? t("unlimited") : low ? `${t("lowStock")} · ${t("threshold")} ${it.lowThreshold ?? 3}` : it.unit ?? ""}
                    </p>
                  </button>
                  {it.stock !== null && (
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => adjust(it, -1)} aria-label={`− ${it.name}`} className="grid h-10 w-10 place-items-center rounded-full border border-s-line-strong hover:bg-s-hover">
                        <Icon name="remove" size={18} />
                      </button>
                      <span className={`tabular w-16 text-center text-[18px] ${low ? "text-s-danger" : ""}`}>
                        {it.stock}
                        <span className="ms-1 text-[11px] text-s-ink-3">{it.unit ?? ""}</span>
                      </span>
                      <button type="button" onClick={() => adjust(it, 1)} aria-label={`+ ${it.name}`} className="grid h-10 w-10 place-items-center rounded-full border border-s-line-strong hover:bg-s-hover">
                        <Icon name="add" size={18} />
                      </button>
                    </div>
                  )}
                  <button type="button" onClick={() => setDel(it)} aria-label={`${t("delete")} ${it.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger">
                    <Icon name="delete" size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Drawer open={editing !== null} onClose={close} label={t("newStockItem")} width={440}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{editing === "new" ? t("newStockItem") : form.name}</h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-6">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("name")}
              <input name="item-name" autoComplete="off" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} placeholder="Pain…" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("unit")} <span className="text-s-ink-3">· {t("optional")}</span>
              <input name="unit" autoComplete="off" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={field} placeholder={t("unitPh")} />
            </label>
            <label className="flex items-center gap-3 text-[14px]">
              <input type="checkbox" checked={form.unlimited} onChange={(e) => setForm({ ...form, unlimited: e.target.checked })} className="h-5 w-5 accent-[var(--color-s-accent)]" />
              {t("unlimited")}
            </label>
            {!form.unlimited && (
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                  {t("quantity")}
                  <input name="qty" type="number" inputMode="numeric" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className={`${field} tabular`} />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                  {t("threshold")}
                  <input name="threshold" type="number" inputMode="numeric" min={0} value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} className={`${field} tabular`} />
                </label>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={close}>{t("cancel")}</SButton>
            <SButton type="submit" variant="primary" disabled={busy || !form.name.trim()}>
              {busy ? t("saving") : t("save")}
            </SButton>
          </div>
        </form>
      </Drawer>

      <Confirm
        open={!!del}
        danger
        title={`${t("delete")} « ${del?.name ?? ""} » ?`}
        body={t("confirmDeleteBody")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        busy={busy}
        onConfirm={remove}
        onClose={() => setDel(null)}
      />
      {toast.node}
    </div>
  );
}
