"use client";

import { useEffect, useMemo, useState } from "react";
import ImagePicker from "@/components/admin/ImagePicker";
import { Drawer, Icon, SButton } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";
import { parseIngredients } from "@/lib/ingredients";
import IngredientPicker from "@/components/admin/IngredientPicker";

export interface Dish {
  id: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  description?: string | null;
  price: number;
  image?: string | null;
  available: boolean;
  categoryId: string;
  stationId?: string | null;
  sizes?: string | null;
  ingredients?: string | null;
  tags?: string | null;
  badges?: string | null;
}
export interface Category {
  id: string;
  name: string;
  nameAr?: string | null;
  nameEn?: string | null;
  items: Dish[];
}
interface StockItem {
  id: string;
  name: string;
  unit?: string | null;
}
interface Usage {
  id: string;
  menuItemId: string;
  inventoryItemId: string;
  qtyPerItem: number;
}

const parse = <T,>(raw?: string | null): T[] => {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";
const BADGE_IDEAS = ["Signature", "Nouveau", "Populaire", "Fait maison"];

/** Editable name + price rows (sizes, extras). Top-level so inputs keep focus while typing. */
function RowEditor<R extends { name: string }>({
  rows,
  setRows,
  priceKey,
  nameLabel,
  priceLabel,
  addLabel,
  deleteLabel,
  basePrice,
}: {
  rows: R[];
  setRows: (r: R[]) => void;
  priceKey: keyof R;
  nameLabel: string;
  priceLabel: string;
  addLabel: string;
  deleteLabel: string;
  basePrice?: number;
}) {
  return (
    <div className="flex flex-col gap-2">
      {rows.length > 0 && (
        <div className="grid grid-cols-[1fr_140px_40px] gap-2 px-1 text-[11px] font-medium uppercase tracking-[0.06em] text-s-ink-3">
          <span>{nameLabel}</span>
          <span>{priceLabel}</span>
          <span aria-hidden="true" />
        </div>
      )}
      {rows.map((r, i) => {
        const extra = Number(r[priceKey]) || 0;
        const total = typeof basePrice === "number" && basePrice > 0 ? basePrice + extra : null;
        return (
          <div key={i} className="grid grid-cols-[1fr_140px_40px] items-start gap-2">
            <input aria-label={nameLabel} placeholder={nameLabel} value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className={field} />
            <div className="flex flex-col gap-0.5">
              <div className="relative">
                <span className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-[13px] font-medium text-s-ink-3">+</span>
                <input
                  aria-label={priceLabel}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  value={String(r[priceKey] ?? "")}
                  onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, [priceKey]: e.target.value } : x)))}
                  className={`${field} tabular !ps-6 !pe-9`}
                />
                <span className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-[11px] text-s-ink-3">DA</span>
              </div>
              {total !== null && (
                <span className="tabular px-1 text-[11px] text-s-ink-3">= {total} DA</span>
              )}
            </div>
            <button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={deleteLabel} className="grid h-11 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger">
              <Icon name="close" size={18} />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => setRows([...rows, { name: "", [priceKey]: "0" } as unknown as R])}
        className="inline-flex min-h-10 w-fit items-center gap-1.5 text-[13px] text-s-accent hover:underline"
      >
        <Icon name="add" size={16} />
        {addLabel}
      </button>
    </div>
  );
}

export default function DishEditor({
  dish,
  categories,
  defaultCategory,
  filters,
  stock,
  usages,
  stations = [],
  onClose,
  onSaved,
  onDelete,
  notify,
}: {
  dish: Dish | "new" | null;
  categories: Category[];
  defaultCategory: string;
  filters: { id: string; label: string }[];
  stock: StockItem[];
  usages: Usage[];
  stations?: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
  onDelete: (d: Dish) => void;
  notify: (m: string, tone?: "ok" | "error") => void;
}) {
  const { t } = useAdminT();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const [initial, setInitial] = useState("");
  const isNew = dish === "new";
  const [f, setF] = useState({ name: "", nameAr: "", nameEn: "", description: "", price: "", categoryId: "", stationId: "", available: true });
  const [image, setImage] = useState<string | null>(null);
  const [sizes, setSizes] = useState<{ name: string; extraPrice: string }[]>([]);
  const [required, setRequired] = useState<string[]>([]);
  const [optional, setOptional] = useState<string[]>([]);
  const [extras, setExtras] = useState<{ name: string; price: string }[]>([]);
  const [library, setLibrary] = useState<string[]>([]);
  useEffect(() => {
    fetch("/api/admin/ingredients", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setLibrary((d.ingredients as { name: string }[]).map((i) => i.name)))
      .catch(() => {});
  }, []);
  const [tags, setTags] = useState<string[]>([]);
  const [badges, setBadges] = useState<string[]>([]);
  const [badge, setBadge] = useState("");
  const [links, setLinks] = useState<Usage[]>([]);
  const [newLink, setNewLink] = useState({ inv: "", qty: "1" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!dish) return;
    let next: typeof f;
    let img: string | null = null;
    let sz: { name: string; extraPrice: string }[] = [];
    let req: string[] = [];
    let opt: string[] = [];
    let ex: { name: string; price: string }[] = [];
    let tg: string[] = [];
    let bd: string[] = [];
    if (dish === "new") {
      next = { name: "", nameAr: "", nameEn: "", description: "", price: "", categoryId: defaultCategory, stationId: "", available: true };
    } else {
      next = {
        name: dish.name,
        nameAr: dish.nameAr ?? "",
        nameEn: dish.nameEn ?? "",
        description: dish.description ?? "",
        price: String(dish.price),
        categoryId: dish.categoryId,
        stationId: dish.stationId ?? "",
        available: dish.available,
      };
      img = dish.image ?? null;
      sz = parse<{ name: string; extraPrice: number }>(dish.sizes).map((x) => ({ name: x.name, extraPrice: String(x.extraPrice ?? 0) }));
      const ings = parseIngredients(dish.ingredients);
      req = ings.filter((i) => i.kind === "required").map((i) => i.name);
      opt = ings.filter((i) => i.kind === "default").map((i) => i.name);
      ex = ings.filter((i) => i.kind === "extra").map((i) => ({ name: i.name, price: String(i.price) }));
      tg = parse<string>(dish.tags);
      bd = parse<string>(dish.badges);
    }
    setF(next);
    setImage(img);
    setSizes(sz);
    setRequired(req);
    setOptional(opt);
    setExtras(ex);
    setTags(tg);
    setBadges(bd);
    setInitial(JSON.stringify([next, img, sz, req, opt, ex, tg, bd]));
  }, [dish, defaultCategory]);

  // stock links follow the saved data; they must not reset what is being typed
  useEffect(() => {
    if (dish && dish !== "new") setLinks(usages.filter((u) => u.menuItemId === dish.id));
    else setLinks([]);
  }, [dish, usages]);

  const dirty = initial !== "" && JSON.stringify([f, image, sizes, required, optional, extras, tags, badges]) !== initial;
  const close = useGuardedClose(dirty, onClose);

  const imgLabels = useMemo(() => ({ change: t("changePhoto"), remove: t("removePhoto") }), [t]);
  if (!dish) return null;

  const save = async () => {
    if (!f.name.trim() || !f.categoryId) return;
    const ok = await confirm({ title: ts(isNew ? "cfAdd" : "cfSave"), body: ts(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: ts(isNew ? "cfBtnAdd" : "cfBtnSave") });
    if (!ok) return;
    setBusy(true);
    const body = {
      ...f,
      stationId: f.stationId || null,
      price: Math.max(0, Math.round(Number(f.price) || 0)),
      image,
      sizes: sizes.filter((s) => s.name.trim()).map((s) => ({ name: s.name, extraPrice: Number(s.extraPrice) || 0 })),
      ingredients: [
        ...required.map((name) => ({ name, kind: "required" })),
        ...optional.map((name) => ({ name, kind: "default" })),
        ...extras.filter((x) => x.name.trim()).map((x) => ({ name: x.name.trim(), kind: "extra", price: Number(x.price) || 0 })),
      ],
      tags,
      badges,
    };
    try {
      const res = isNew
        ? await fetch("/api/admin/menu/items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        : await fetch(`/api/admin/menu/items/${(dish as Dish).id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      notify(t("dishSaved"));
      onSaved();
      onClose();
    } catch (e) {
      notify(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const addLink = async () => {
    if (isNew || !newLink.inv) return;
    try {
      const res = await fetch("/api/admin/inventory-usage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuItemId: (dish as Dish).id, inventoryItemId: newLink.inv, qtyPerItem: Number(newLink.qty) || 1 }),
      });
      if (!res.ok) throw new Error();
      const { usage } = await res.json();
      setLinks((l) => [...l.filter((x) => x.id !== usage.id), usage]);
      setNewLink({ inv: "", qty: "1" });
      onSaved();
    } catch {
      notify(t("failed"), "error");
    }
  };
  const removeLink = async (id: string) => {
    setLinks((l) => l.filter((x) => x.id !== id));
    await fetch(`/api/admin/inventory-usage?id=${id}`, { method: "DELETE" }).catch(() => {});
    onSaved();
  };

  const section = "border-t border-s-line px-6 py-6";
  const h3 = "s-label mb-3 text-s-ink-3";

  return (
    <Drawer open onClose={close} label={isNew ? t("newDish") : t("editDish")} width={640}>
      <form
        className="flex h-full min-h-0 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
          <h2 className="font-dish truncate text-[32px] leading-none">{isNew ? t("newDish") : f.name || t("editDish")}</h2>
          <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] hover:bg-s-hover">
            <Icon name="close" size={22} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto" style={{ overscrollBehavior: "contain" }}>
          <div className="grid gap-5 px-6 py-6 sm:grid-cols-[200px_1fr]">
            <ImagePicker studio label={t("photo")} value={image} onChange={setImage} labels={imgLabels} aspect="aspect-square" onError={(m) => notify(m, "error")} />
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("dishName")}
                <input name="dish-name" autoComplete="off" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                  {t("price")} (DA)
                  <input name="price" type="number" inputMode="numeric" min={0} required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} className={`${field} tabular`} />
                </label>
                <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                  {t("categories")}
                  <select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })} className={field}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {stations.length > 0 && (
                <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                  {t("dishStation")}
                  <select value={f.stationId} onChange={(e) => setF({ ...f, stationId: e.target.value })} className={field}>
                    <option value="">{t("stationUnassigned")}</option>
                    {stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex items-center gap-3 text-[14px]">
                <input type="checkbox" checked={f.available} onChange={(e) => setF({ ...f, available: e.target.checked })} className="h-5 w-5 accent-[var(--color-s-accent)]" />
                {t("available")}
              </label>
            </div>
          </div>

          <div className={`${section} grid gap-4 sm:grid-cols-2`}>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("nameAr")}
              <input name="name-ar" dir="rtl" lang="ar" autoComplete="off" value={f.nameAr} onChange={(e) => setF({ ...f, nameAr: e.target.value })} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("nameEn")}
              <input name="name-en" lang="en" autoComplete="off" value={f.nameEn} onChange={(e) => setF({ ...f, nameEn: e.target.value })} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2 sm:col-span-2">
              {t("description")}
              <textarea
                name="description"
                rows={3}
                value={f.description}
                onChange={(e) => setF({ ...f, description: e.target.value })}
                className="resize-none rounded-[10px] border border-s-line bg-s-bg px-3 py-2.5 text-[15px] focus:border-s-accent focus:outline-none"
              />
            </label>
          </div>

          <div className={section}>
            <h3 className={h3}>{t("sizes")}</h3>
            <p className="-mt-1 mb-3 text-[12px] text-s-ink-3">{t("sizesHint")}</p>
            <RowEditor
              rows={sizes}
              setRows={setSizes}
              priceKey="extraPrice"
              nameLabel={t("sizeName")}
              priceLabel={t("extraPrice")}
              addLabel={t("addRow")}
              deleteLabel={t("delete")}
              basePrice={Number(f.price) > 0 ? Math.round(Number(f.price)) : undefined}
            />
          </div>
          <div className={section}>
            <h3 className={h3}>{t("ingredients")}</h3>
            <IngredientPicker library={library} required={required} setRequired={setRequired} optional={optional} setOptional={setOptional} extras={extras} setExtras={setExtras} />
          </div>

          {filters.length > 0 && (
            <div className={section}>
              <h3 className={h3}>{t("tags")}</h3>
              <div className="flex flex-wrap gap-2">
                {filters.map((fl) => {
                  const on = tags.includes(fl.id);
                  return (
                    <button
                      key={fl.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setTags((l) => (on ? l.filter((x) => x !== fl.id) : [...l, fl.id]))}
                      className={`min-h-9 rounded-full border px-3.5 text-[13px] transition-colors ${on ? "border-s-accent bg-s-accent-soft text-s-ink" : "border-s-line text-s-ink-2 hover:border-s-line-strong"}`}
                    >
                      {fl.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className={section}>
            <h3 className={h3}>{t("badges")}</h3>
            <p className="-mt-1 mb-3 text-[12px] text-s-ink-3">{t("badgesHint")}</p>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...badges, ...BADGE_IDEAS])].map((b) => {
                const on = badges.includes(b);
                return (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setBadges((l) => (on ? l.filter((x) => x !== b) : l.length < 3 ? [...l, b] : l))}
                    className={`min-h-9 rounded-full border px-3.5 text-[13px] transition-colors ${on ? "border-s-accent bg-s-accent-soft text-s-ink" : "border-s-line text-s-ink-2 hover:border-s-line-strong"}`}
                  >
                    {b}
                  </button>
                );
              })}
              <input
                aria-label={t("badges")}
                name="badge"
                autoComplete="off"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && badge.trim()) {
                    e.preventDefault();
                    if (badges.length < 3 && !badges.includes(badge.trim())) setBadges((l) => [...l, badge.trim()]);
                    setBadge("");
                  }
                }}
                placeholder="+ ↵"
                className="h-9 w-28 rounded-full border border-dashed border-s-line-strong bg-transparent px-3 text-[13px] focus:border-s-accent focus:outline-none"
              />
            </div>
          </div>

          {!isNew && stock.length > 0 && (
            <div className={section}>
              <h3 className={h3}>{t("stockLinks")}</h3>
              <p className="-mt-1 mb-3 text-[12px] text-s-ink-3">{t("stockLinksHint")}</p>
              <ul className="flex flex-col gap-2">
                {links.map((l) => {
                  const it = stock.find((s) => s.id === l.inventoryItemId);
                  return (
                    <li key={l.id} className="flex items-center gap-3 rounded-[10px] border border-s-line px-3 py-2 text-[14px]">
                      <span className="flex-1">{it?.name ?? " - "}</span>
                      <span className="tabular text-s-ink-2">
                        {l.qtyPerItem} {it?.unit ?? ""} <span className="text-s-ink-3">{t("perDish")}</span>
                      </span>
                      <button type="button" onClick={() => removeLink(l.id)} aria-label={t("delete")} className="grid h-8 w-8 place-items-center rounded-[8px] text-s-ink-3 hover:text-s-danger">
                        <Icon name="close" size={16} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 grid grid-cols-[1fr_90px_auto] gap-2">
                <select aria-label={t("stock")} value={newLink.inv} onChange={(e) => setNewLink({ ...newLink, inv: e.target.value })} className={field}>
                  <option value=""> - </option>
                  {stock.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <input aria-label={t("quantity")} type="number" min={0.1} step="0.1" inputMode="decimal" value={newLink.qty} onChange={(e) => setNewLink({ ...newLink, qty: e.target.value })} className={`${field} tabular`} />
                <SButton onClick={addLink} disabled={!newLink.inv}>
                  <Icon name="add" size={18} />
                </SButton>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 border-t border-s-line px-6 py-4">
          {!isNew && (
            <SButton variant="danger" onClick={() => onDelete(dish as Dish)}>
              <Icon name="delete" size={18} />
              <span className="hidden sm:inline">{t("delete")}</span>
            </SButton>
          )}
          <SButton className="ms-auto" onClick={close}>
            {t("cancel")}
          </SButton>
          <SButton type="submit" variant="primary" disabled={busy || !f.name.trim() || !f.categoryId}>
            {busy ? t("saving") : t("save")}
          </SButton>
        </div>
      </form>
    </Drawer>
  );
}
