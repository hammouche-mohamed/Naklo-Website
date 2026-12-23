"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/AdminShell";
import { Drawer, Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Promo {
  id: string;
  name: string;
  kind: "percent" | "fixed";
  value: number;
  scope: "all" | "category" | "dish";
  categoryId: string | null;
  menuItemId: string | null;
  code: string | null;
  startsAt: string | null;
  endsAt: string | null;
  days: string | null;
  fromTime: string | null;
  toTime: string | null;
  active: boolean;
  status: "live" | "scheduled" | "expired" | "off" | "waiting";
}
interface Opt {
  id: string;
  name: string;
}
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";
const dateInput = (v: string | null) => (v ? new Date(v).toISOString().slice(0, 10) : "");
const blank = { name: "", kind: "percent" as "percent" | "fixed", value: "10", scope: "all" as "all" | "category" | "dish", categoryId: "", menuItemId: "", code: "", startsAt: "", endsAt: "", days: [] as number[], fromTime: "", toTime: "", active: true };

export default function PromotionsPage() {
  const { t, price, lang } = useAdminT();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [promos, setPromos] = useState<Promo[] | null>(null);
  const [cats, setCats] = useState<Opt[]>([]);
  const [dishes, setDishes] = useState<Opt[]>([]);
  const [edit, setEdit] = useState<Promo | "new" | null>(null);
  const [form, setForm] = useState(blank);
  const [initial, setInitial] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/promotions", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setPromos(d.promotions);
      setCats(d.categories);
      setDishes(d.dishes);
    } catch {
      setPromos([]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-DZ", { weekday: "short" }).format(new Date(2024, 0, 7 + i))), [lang]); // 0 = Sunday

  const open = (p: Promo | "new") => {
    const f =
      p === "new"
        ? blank
        : { name: p.name, kind: p.kind, value: String(p.value), scope: p.scope, categoryId: p.categoryId ?? "", menuItemId: p.menuItemId ?? "", code: p.code ?? "", startsAt: dateInput(p.startsAt), endsAt: dateInput(p.endsAt), days: p.days ? (JSON.parse(p.days) as number[]) : [], fromTime: p.fromTime ?? "", toTime: p.toTime ?? "", active: p.active };
    setForm(f);
    setInitial(JSON.stringify(f));
    setEdit(p);
  };
  const dirty = edit !== null && JSON.stringify(form) !== initial;
  const close = useGuardedClose(dirty, () => setEdit(null));

  const save = async () => {
    const isNew = edit === "new";
    if (!(await confirm({ title: ts(isNew ? "cfAdd" : "cfSave"), body: ts(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: ts(isNew ? "cfBtnAdd" : "cfBtnSave") }))) return;
    setBusy(true);
    try {
      const payload = { ...form, value: Number(form.value), startsAt: form.startsAt ? `${form.startsAt}T00:00:00` : null, endsAt: form.endsAt ? `${form.endsAt}T23:59:59` : null, categoryId: form.categoryId || null, menuItemId: form.menuItemId || null };
      const res = await fetch("/api/admin/promotions", { method: isNew ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isNew ? payload : { id: (edit as Promo).id, ...payload }) });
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

  const toggle = async (p: Promo) => {
    if (!(await confirm({ title: ts("cfSave"), body: ts("cfSaveBody"), confirmLabel: ts("cfBtnSave") }))) return;
    await fetch("/api/admin/promotions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, active: !p.active }) });
    load();
  };
  const remove = async (p: Promo) => {
    if (!(await confirm({ title: t("promoDeleteQ", { name: p.name }), body: t("promoDeleteBody"), confirmLabel: t("delete"), danger: true }))) return;
    const res = await fetch(`/api/admin/promotions?id=${p.id}`, { method: "DELETE" });
    toast.show(res.ok ? t("saved") : t("failed"), res.ok ? "ok" : "error");
    load();
  };

  const statusLabel = { live: t("promoLive"), scheduled: t("promoScheduled"), expired: t("promoExpired"), off: t("promoOffStatus"), waiting: t("promoWaiting") };
  const statusCls = { live: "border-s-free/50 text-s-free", scheduled: "border-s-reserved/50 text-s-reserved", expired: "border-s-line-strong text-s-ink-3", off: "border-s-line-strong text-s-ink-3", waiting: "border-s-busy/50 text-s-busy" };
  const where = (p: Promo) => (p.scope === "all" ? t("promoOnAll") : p.scope === "category" ? t("promoOnCat", { name: cats.find((c) => c.id === p.categoryId)?.name ?? "" }) : t("promoOnDish", { name: dishes.find((d) => d.id === p.menuItemId)?.name ?? "" }));
  const toggleDay = (d: number) => setForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] }));

  return (
    <div className="mx-auto max-w-[60rem]">
      <PageHeader
        title={t("promoTitle")}
        sub={t("promoSub")}
        actions={
          <SButton variant="primary" onClick={() => open("new")}>
            <Icon name="add" size={18} />
            {t("promoNew")}
          </SButton>
        }
      />

      {promos === null ? (
        <div className="h-32 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : promos.length === 0 ? (
        <Empty icon="sell" title={t("promoNone")} body={t("promoNoneBody")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {promos.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-[14px] border border-s-line bg-s-surface p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
              <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
                <span className="font-dish tabular shrink-0 whitespace-nowrap text-[28px] leading-none text-s-accent sm:min-w-[110px] sm:text-[36px]">{p.kind === "percent" ? `−${p.value}%` : `−${price(p.value)}`}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[16px] font-medium">
                    <span className="break-words">{p.name}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-normal ${statusCls[p.status]}`}>{statusLabel[p.status]}</span>
                    {p.code && <span className="tabular rounded-[6px] border border-s-line-strong px-2 py-0.5 text-[12px] font-normal tracking-[0.14em]">{p.code}</span>}
                  </p>
                  <p className="mt-1 break-words text-[13px] text-s-ink-3">
                    {where(p)}
                    {p.fromTime && p.toTime && ` · ${p.fromTime}–${p.toTime}`}
                    {p.days && ` · ${(JSON.parse(p.days) as number[]).map((d) => weekdays[d]).join(" ")}`}
                    {(p.startsAt || p.endsAt) && ` · ${dateInput(p.startsAt) || "…"} → ${dateInput(p.endsAt) || "…"}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1 border-t border-s-line pt-2 sm:shrink-0 sm:border-t-0 sm:pt-0">
                <button type="button" onClick={() => open(p)} aria-label={`${t("edit")} ${p.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                  <Icon name="edit" size={18} />
                </button>
                <button type="button" onClick={() => toggle(p)} aria-label={p.active ? t("disable") : t("enable")} title={p.active ? t("disable") : t("enable")} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                  <Icon name={p.active ? "toggle_on" : "toggle_off"} size={24} />
                </button>
                <button type="button" onClick={() => remove(p)} aria-label={`${t("delete")} ${p.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger">
                  <Icon name="delete" size={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Drawer open={edit !== null} onClose={close} label={t("promoNew")} width={520}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{edit === "new" ? t("promoNew") : t("promoEdit")}</h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-6">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("promoName")}
              <input name="promo-name" required autoComplete="off" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} placeholder="Happy hour" />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("promoKind")}
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "percent" | "fixed" })} className={field}>
                  <option value="percent">{t("promoPercent")}</option>
                  <option value="fixed">{t("promoFixed")}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("promoValue")} {form.kind === "percent" ? "(%)" : "(DA)"}
                <input name="promo-value" type="number" inputMode="numeric" min={1} max={form.kind === "percent" ? 100 : undefined} required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className={`${field} tabular`} />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("promoScope")}
                <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as "all" | "category" | "dish" })} className={field}>
                  <option value="all">{t("promoAll")}</option>
                  <option value="category">{t("promoCategory")}</option>
                  <option value="dish">{t("promoDish")}</option>
                </select>
              </label>
              {form.scope === "category" && (
                <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                  {t("categories")}
                  <select required value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className={field}>
                    <option value="">{t("promoChoose")}</option>
                    {cats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {form.scope === "dish" && (
                <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                  {t("name")}
                  <select required value={form.menuItemId} onChange={(e) => setForm({ ...form, menuItemId: e.target.value })} className={field}>
                    <option value="">{t("promoChoose")}</option>
                    {dishes.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("promoCode")}
              <input name="promo-code" autoComplete="off" spellCheck={false} maxLength={30} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s/g, "") })} className={`${field} tabular tracking-[0.14em]`} placeholder="BIENVENUE10" />
              <span className="text-[12px] text-s-ink-3">{t("promoCodeHint")}</span>
            </label>

            <fieldset>
              <legend className="mb-1.5 text-[13px] text-s-ink-2">{t("promoDays")}</legend>
              <div className="flex flex-wrap gap-1.5">
                {weekdays.map((w, d) => (
                  <button key={d} type="button" aria-pressed={form.days.includes(d)} onClick={() => toggleDay(d)} className={`min-h-10 rounded-full border px-3.5 text-[13px] transition-colors ${form.days.includes(d) ? "border-s-accent bg-s-accent-soft text-s-ink" : "border-s-line text-s-ink-2 hover:border-s-line-strong"}`}>
                    {w}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("promoHappy")} · {t("promoHappyFrom")}
                <input type="time" value={form.fromTime} onChange={(e) => setForm({ ...form, fromTime: e.target.value })} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("promoHappyTo")}
                <input type="time" value={form.toTime} onChange={(e) => setForm({ ...form, toTime: e.target.value })} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("promoPeriod")} · {t("promoFrom")}
                <input type="date" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("promoTo")}
                <input type="date" value={form.endsAt} min={form.startsAt || undefined} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} className={`${field} tabular`} />
              </label>
            </div>

            <label className="flex items-center gap-3 text-[14px]">
              <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-5 w-5 accent-[var(--color-s-accent)]" />
              {t("promoActive")}
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={close}>{t("cancel")}</SButton>
            <SButton type="submit" variant="primary" disabled={busy || !form.name.trim()}>
              {busy ? t("saving") : t("save")}
            </SButton>
          </div>
        </form>
      </Drawer>
      {toast.node}
    </div>
  );
}
