"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/AdminShell";
import ImagePicker from "@/components/admin/ImagePicker";
import { Drawer, Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Dish {
  id: string;
  name: string;
  price: number;
  categoryId: string;
  available: boolean;
}
interface Pack {
  id: string;
  name: string;
  nameAr: string | null;
  nameEn: string | null;
  description: string | null;
  price: number;
  image: string | null;
  available: boolean;
  categoryId: string;
  items: { id: string; qty: number; name: string; price: number }[];
}
interface Line {
  id: string;
  qty: number;
}

const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";
const blank = { name: "", nameAr: "", nameEn: "", description: "", price: "", image: null as string | null, categoryId: "", available: true, items: [{ id: "", qty: 1 }] as Line[] };

export default function PacksPage() {
  const { t, price } = useAdminT();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [cats, setCats] = useState<{ id: string; name: string }[]>([]);
  const [edit, setEdit] = useState<Pack | "new" | null>(null);
  const [form, setForm] = useState(blank);
  const [initial, setInitial] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/packs", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setPacks(d.packs);
      setDishes(d.dishes);
      setCats(d.categories);
    } catch {
      setPacks([]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const imgLabels = useMemo(() => ({ change: t("changePhoto"), remove: t("removePhoto") }), [t]);
  const byId = useMemo(() => new Map(dishes.map((d) => [d.id, d])), [dishes]);

  const open = (p: Pack | "new") => {
    const f =
      p === "new"
        ? blank
        : { name: p.name, nameAr: p.nameAr ?? "", nameEn: p.nameEn ?? "", description: p.description ?? "", price: String(p.price), image: p.image, categoryId: p.categoryId, available: p.available, items: p.items.map((i) => ({ id: i.id, qty: i.qty })) };
    setForm(f);
    setInitial(JSON.stringify(f));
    setEdit(p);
  };
  const dirty = edit !== null && JSON.stringify(form) !== initial;
  const close = useGuardedClose(dirty, () => setEdit(null));

  const chosen = form.items.filter((l) => l.id);
  const worth = chosen.reduce((s, l) => s + (byId.get(l.id)?.price ?? 0) * l.qty, 0);
  const priceNum = Number(form.price) || 0;
  const setLine = (i: number, patch: Partial<Line>) => setForm((f) => ({ ...f, items: f.items.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));

  const save = async () => {
    if (chosen.length === 0) {
      toast.show(t("packNeedDish"), "error");
      return;
    }
    const isNew = edit === "new";
    if (!(await confirm({ title: ts(isNew ? "cfAdd" : "cfSave"), body: ts(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: ts(isNew ? "cfBtnAdd" : "cfBtnSave") }))) return;
    setBusy(true);
    try {
      const payload = { ...form, price: priceNum, items: chosen, categoryId: form.categoryId || null };
      const res = await fetch("/api/admin/packs", { method: isNew ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isNew ? payload : { id: (edit as Pack).id, ...payload }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      toast.show(t("saved"));
      setEdit(null);
      load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (p: Pack) => {
    if (!(await confirm({ title: ts("cfSave"), body: ts("cfSaveBody"), confirmLabel: ts("cfBtnSave") }))) return;
    await fetch("/api/admin/packs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, available: !p.available }) });
    load();
  };
  const remove = async (p: Pack) => {
    if (!(await confirm({ title: t("packDeleteQ", { name: p.name }), body: t("packDeleteBody"), confirmLabel: t("delete"), danger: true }))) return;
    const res = await fetch(`/api/admin/packs?id=${p.id}`, { method: "DELETE" });
    toast.show(res.ok ? t("saved") : t("failed"), res.ok ? "ok" : "error");
    load();
  };

  return (
    <div className="mx-auto max-w-[60rem]">
      <PageHeader
        title={t("packTitle")}
        sub={t("packSub")}
        actions={
          <SButton variant="primary" onClick={() => open("new")}>
            <Icon name="add" size={18} />
            {t("packNew")}
          </SButton>
        }
      />

      {packs === null ? (
        <div className="h-32 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : packs.length === 0 ? (
        <Empty icon="redeem" title={t("packNone")} body={t("packNoneBody")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {packs.map((p) => {
            const sum = p.items.reduce((s, i) => s + i.price * i.qty, 0);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[14px] border border-s-line bg-s-surface p-4">
                {p.image ? (
                  <img src={p.image} alt="" width={72} height={72} loading="lazy" className={`h-[72px] w-[72px] shrink-0 rounded-[10px] object-cover ${p.available ? "" : "opacity-40 grayscale"}`} />
                ) : (
                  <span className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-[10px] bg-s-bg text-s-ink-3">
                    <Icon name="redeem" size={28} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[16px] font-medium">
                    {p.name}
                    {!p.available && <span className="rounded-full border border-s-line-strong px-2 py-0.5 text-[11px] font-normal text-s-ink-3">{t("promoOffStatus")}</span>}
                  </p>
                  <p className="mt-1 text-[13px] text-s-ink-3">{p.items.map((i) => `${i.qty}× ${i.name}`).join(" · ")}</p>
                  <p className="tabular mt-1 text-[14px]">
                    <span className="text-s-accent">{price(p.price)}</span>
                    {sum > p.price && <span className="ms-2 text-s-ink-3 line-through">{price(sum)}</span>}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => open(p)} aria-label={`${t("edit")} ${p.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                    <Icon name="edit" size={18} />
                  </button>
                  <button type="button" onClick={() => toggle(p)} aria-label={p.available ? t("disable") : t("enable")} title={p.available ? t("disable") : t("enable")} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                    <Icon name={p.available ? "toggle_on" : "toggle_off"} size={24} />
                  </button>
                  <button type="button" onClick={() => remove(p)} aria-label={`${t("delete")} ${p.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger">
                    <Icon name="delete" size={18} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Drawer open={edit !== null} onClose={close} label={t("packNew")} width={520}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{edit === "new" ? t("packNew") : t("packEdit")}</h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-6">
            <ImagePicker studio label={t("photo")} value={form.image} onChange={(image) => setForm((f) => ({ ...f, image }))} labels={imgLabels} onError={(m) => toast.show(m, "error")} />

            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("packName")}
              <input name="pack-name" required autoComplete="off" maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} placeholder="Kids pack" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("packName")} · العربية
                <input dir="rtl" autoComplete="off" maxLength={120} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} className={field} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("packName")} · English
                <input autoComplete="off" maxLength={120} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} className={field} />
              </label>
            </div>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("packDesc")}
              <textarea rows={2} maxLength={600} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-[10px] border border-s-line bg-s-bg px-3 py-2.5 text-[15px] focus:border-s-accent focus:outline-none" />
            </label>

            <fieldset>
              <legend className="mb-1.5 text-[13px] text-s-ink-2">{t("packContents")}</legend>
              <ul className="flex flex-col gap-2">
                {form.items.map((l, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <select aria-label={t("packChoose")} value={l.id} onChange={(e) => setLine(i, { id: e.target.value })} className={`${field} min-w-0 flex-1`}>
                      <option value="">{t("packChoose")}</option>
                      {dishes.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}  -  {price(d.price)}
                        </option>
                      ))}
                    </select>
                    <input aria-label={t("quantity")} type="number" inputMode="numeric" min={1} max={20} value={l.qty} onChange={(e) => setLine(i, { qty: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} className={`${field} tabular !w-16 shrink-0 text-center`} />
                    <button type="button" aria-label={t("delete")} disabled={form.items.length === 1} onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, k) => k !== i) }))} className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger disabled:opacity-30">
                      <Icon name="close" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => setForm((f) => ({ ...f, items: [...f.items, { id: "", qty: 1 }] }))} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-2 text-[14px] text-s-accent hover:bg-s-hover">
                <Icon name="add" size={18} />
                {t("packAddDish")}
              </button>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("packPrice")}
                <input name="pack-price" type="number" inputMode="numeric" min={0} required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("packCategory")}
                <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className={field}>
                  {edit === "new" && <option value="">{t("packCategoryAuto")}</option>}
                  {cats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {worth > 0 && (
              <p className={`tabular text-[13px] ${priceNum > worth ? "text-s-danger" : "text-s-ink-2"}`}>
                {t("packWorth", { n: price(worth) })}
                {priceNum > 0 && (priceNum <= worth ? ` · ${t("packSaves", { n: price(worth - priceNum) })}` : ` · ${t("packLoses")}`)}
              </p>
            )}

            <label className="flex items-center gap-3 text-[14px]">
              <input type="checkbox" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} className="h-5 w-5 accent-[var(--color-s-accent)]" />
              {t("packAvailable")}
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={close}>{t("cancel")}</SButton>
            <SButton type="submit" variant="primary" disabled={busy || !form.name.trim() || chosen.length === 0}>
              {busy ? t("saving") : t("save")}
            </SButton>
          </div>
        </form>
      </Drawer>
      {toast.node}
    </div>
  );
}
