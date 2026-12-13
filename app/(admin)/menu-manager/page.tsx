"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, PageHeader, useAdmin } from "@/components/admin/AdminShell";
import DishEditor, { type Category, type Dish } from "@/components/admin/DishEditor";
import { Confirm, Drawer, Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

export default function MenuManagerPage() {
  const { t, price } = useAdminT();
  const { restaurant } = useAdmin();
  const toast = useStaffToast();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const [cats, setCats] = useState<Category[] | null>(null);
  const [stock, setStock] = useState<{ id: string; name: string; unit?: string | null }[]>([]);
  const [usages, setUsages] = useState<{ id: string; menuItemId: string; inventoryItemId: string; qtyPerItem: number }[]>([]);
  const [active, setActive] = useState<string>("");
  const [query, setQuery] = useState("");
  const [dish, setDish] = useState<Dish | "new" | null>(null);
  const [catEdit, setCatEdit] = useState<Category | "new" | null>(null);
  const [catForm, setCatForm] = useState({ name: "", nameAr: "", nameEn: "", position: "" });
  const [delDish, setDelDish] = useState<Dish | null>(null);
  const [delCat, setDelCat] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [catInitial, setCatInitial] = useState("");
  const [stations, setStations] = useState<{ id: string; name: string }[]>([]);

  const load = useCallback(async () => {
    const get = (u: string) => fetch(u, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const withStock = restaurant?.settings?.stockEnabled === true;
    const [m, s, u] = await Promise.all([get("/api/admin/menu"), withStock ? get("/api/admin/inventory") : null, withStock ? get("/api/admin/inventory-usage") : null]);
    const list: Category[] = m?.categories ?? [];
    setCats(list);
    setActive((a) => (a && list.some((c) => c.id === a) ? a : list[0]?.id ?? ""));
    setStock(s?.items ?? []);
    setStations(restaurant?.settings?.stationsEnabled === true ? (await get("/api/admin/stations"))?.stations ?? [] : []);
    setUsages(u?.usages ?? []);
  }, [restaurant?.settings?.stockEnabled]);
  useEffect(() => {
    load();
  }, [load]);

  const filters = useMemo(() => {
    try {
      const v = JSON.parse(((restaurant?.settings as Record<string, string> | null)?.customFilters as string) ?? "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }, [restaurant]);

  const q = query.trim().toLowerCase();
  const shown = useMemo(() => {
    if (!cats) return [];
    if (q) return cats.flatMap((c) => c.items).filter((d) => [d.name, d.nameAr, d.nameEn, d.description].join(" ").toLowerCase().includes(q));
    return cats.find((c) => c.id === active)?.items ?? [];
  }, [cats, active, q]);
  const dishCount = cats?.reduce((s, c) => s + c.items.length, 0) ?? 0;

  const toggle = async (d: Dish) => {
    setCats((cs) => cs?.map((c) => ({ ...c, items: c.items.map((x) => (x.id === d.id ? { ...x, available: !x.available } : x)) })) ?? null);
    try {
      const res = await fetch(`/api/admin/menu/items/${d.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ available: !d.available }) });
      if (!res.ok) throw new Error();
    } catch {
      toast.show(t("failed"), "error");
      load();
    }
  };

  const saveCat = async () => {
    if (!catForm.name.trim()) return;
    const isNew = catEdit === "new";
    if (!(await confirm({ title: ts(isNew ? "cfAdd" : "cfSave"), body: ts(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: ts(isNew ? "cfBtnAdd" : "cfBtnSave") }))) return;
    setBusy(true);
    try {
      const res =
        catEdit === "new"
          ? await fetch("/api/admin/menu/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(catForm) })
          : await fetch("/api/admin/menu/categories", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: (catEdit as Category).id, ...catForm }) });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setCatEdit(null);
      await load();
      if (data.category) setActive(data.category.id);
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const move = async (id: string, dir: -1 | 1) => {
    if (!cats) return;
    const i = cats.findIndex((c) => c.id === id);
    const j = i + dir;
    if (j < 0 || j >= cats.length) return;
    const next = [...cats];
    [next[i], next[j]] = [next[j], next[i]];
    setCats(next);
    await fetch("/api/admin/menu/categories", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: next.map((c) => c.id) }) }).catch(() => {});
  };

  const removeDish = async () => {
    if (!delDish) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/menu/items/${delDish.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setDelDish(null);
      setDish(null);
      load();
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const removeCat = async () => {
    if (!delCat) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/menu/categories?id=${delCat.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setDelCat(null);
      setCatEdit(null);
      load();
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  /** Pasted lines -> rows: "Category ; Dish ; Price ; Description" (tab, ; or | between columns) */
  const parsed = useMemo(() => {
    const rows: { category: string; name: string; price: number; description: string }[] = [];
    let bad = 0;
    for (const line of importText.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const p = line.split(/\t|;|\|/).map((x) => x.trim());
      const price = Number(String(p[2] ?? "").replace(/[^\d.]/g, ""));
      if (p.length < 3 || !p[0] || !p[1] || !Number.isFinite(price) || String(p[2]).replace(/[^\d]/g, "") === "") {
        bad++;
        continue;
      }
      rows.push({ category: p[0], name: p[1], price: Math.round(price), description: p.slice(3).join("; ") });
    }
    return { rows, bad, cats: new Set(rows.map((r) => r.category.toLowerCase())).size };
  }, [importText]);
  const closeImport = useGuardedClose(importText.trim() !== "", () => {
    setImportOpen(false);
    setImportText("");
  });
  const doImport = async () => {
    if (!parsed.rows.length) return;
    if (!(await confirm({ title: t("impConfirmTitle"), body: t("impConfirmBody"), confirmLabel: t("impConfirm") }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/menu/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: parsed.rows }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error);
      toast.show(t("impDone", { dishes: d.created }));
      setImportOpen(false);
      setImportText("");
      load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const openCat = (c: Category | "new") => {
    const f = c === "new" ? { name: "", nameAr: "", nameEn: "", position: String((cats?.length ?? 0) + 1) } : { name: c.name, nameAr: c.nameAr ?? "", nameEn: c.nameEn ?? "", position: String((cats?.findIndex((x) => x.id === c.id) ?? 0) + 1) };
    setCatForm(f);
    setCatInitial(JSON.stringify(f));
    setCatEdit(c);
  };
  const catDirty = catEdit !== null && JSON.stringify(catForm) !== catInitial;
  const closeCat = useGuardedClose(catDirty, () => setCatEdit(null));

  return (
    <div className="mx-auto max-w-[80rem]">
      <PageHeader
        title={t("menu")}
        sub={cats ? `${t("items", { n: dishCount })} · ${cats.length} ${t("categories").toLowerCase()}` : t("loading")}
        actions={
          <>
            <SButton onClick={() => setImportOpen(true)}>
              <Icon name="upload_file" size={18} />
              {t("impBtn")}
            </SButton>
            <SButton onClick={() => openCat("new")}>
              <Icon name="create_new_folder" size={18} />
              {t("newCategory")}
            </SButton>
            <SButton variant="primary" onClick={() => setDish("new")} disabled={!cats?.length}>
              <Icon name="add" size={18} />
              {t("newDish")}
            </SButton>
          </>
        }
      />

      {cats === null ? (
        <div className="h-96 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : cats.length === 0 ? (
        <Empty icon="menu_book" title={t("newCategory")} body={t("noCategories")} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* Categories */}
          <nav aria-label={t("categories")}>
            <ul className="no-scrollbar flex gap-2 overflow-x-auto lg:flex-col lg:gap-0.5 lg:overflow-visible">
              {cats.map((c, i) => {
                const on = !q && c.id === active;
                return (
                  <li key={c.id} className="group flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => {
                        setActive(c.id);
                        setQuery("");
                      }}
                      aria-current={on ? "true" : undefined}
                      className={`flex min-h-10 flex-1 items-center justify-between gap-3 rounded-[10px] border px-3 text-start text-[14px] transition-colors ${
                        on ? "border-s-line bg-s-surface text-s-ink" : "border-transparent text-s-ink-2 hover:bg-s-hover"
                      }`}
                    >
                      <span className="truncate">{c.name}</span>
                      <span className="tabular text-[12px] text-s-ink-3">{c.items.length}</span>
                    </button>
                    <span className="hidden items-center lg:flex lg:opacity-0 lg:transition-opacity lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                      <button type="button" onClick={() => move(c.id, -1)} disabled={i === 0} aria-label="↑" className="grid h-8 w-7 place-items-center text-s-ink-3 hover:text-s-ink disabled:opacity-30">
                        <Icon name="arrow_upward" size={16} />
                      </button>
                      <button type="button" onClick={() => move(c.id, 1)} disabled={i === cats.length - 1} aria-label="↓" className="grid h-8 w-7 place-items-center text-s-ink-3 hover:text-s-ink disabled:opacity-30">
                        <Icon name="arrow_downward" size={16} />
                      </button>
                      <button type="button" onClick={() => openCat(c)} aria-label={`${t("edit")} ${c.name}`} className="grid h-8 w-7 place-items-center text-s-ink-3 hover:text-s-ink">
                        <Icon name="edit" size={16} />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Dishes */}
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <label className="flex h-11 min-w-[220px] flex-1 items-center gap-2 rounded-[10px] border border-s-line bg-s-surface px-3 focus-within:border-s-line-strong">
                <Icon name="search" size={20} className="text-s-ink-3" />
                <span className="sr-only">{t("search")}</span>
                <input type="search" name="dish-search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} className="h-full w-full bg-transparent text-[14px] placeholder:text-s-ink-3 focus:outline-none" />
              </label>
              {!q && cats.find((c) => c.id === active) && (
                <SButton size="sm" variant="quiet" onClick={() => openCat(cats.find((c) => c.id === active)!)} className="lg:hidden">
                  <Icon name="edit" size={16} />
                  {t("renameCategory")}
                </SButton>
              )}
            </div>

            {shown.length === 0 ? (
              <Empty icon="restaurant" title={q ? t("none") : t("noDishes")} />
            ) : (
              <Card>
                <ul className="divide-y divide-s-line">
                  {shown.map((d) => {
                    let badge = "";
                    try {
                      badge = JSON.parse(d.badges ?? "[]")[0] ?? "";
                    } catch {}
                    return (
                      <li key={d.id} className="flex items-center gap-4 px-4 py-3">
                        <button type="button" onClick={() => setDish(d)} className="flex min-w-0 flex-1 items-center gap-4 text-start">
                          {d.image ? (
                            <img src={d.image} alt="" width={56} height={56} loading="lazy" className={`h-14 w-14 shrink-0 rounded-[8px] object-cover ${d.available ? "" : "opacity-40 grayscale"}`} />
                          ) : (
                            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[8px] bg-s-raised text-s-ink-3" aria-hidden="true">
                              <Icon name="restaurant" size={22} />
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className={`flex items-center gap-2 text-[15px] ${d.available ? "" : "text-s-ink-3"}`}>
                              <span className="line-clamp-2 break-words">{d.name}</span>
                              {badge && <span className="shrink-0 rounded-full bg-s-accent-soft px-2 py-0.5 text-[11px] text-s-accent">{badge}</span>}
                            </span>
                            <span className="block truncate text-[12px] text-s-ink-3">
                              {[d.nameAr, d.nameEn].filter(Boolean).join(" · ") || d.description || " - "}
                            </span>
                          </span>
                        </button>
                        <span className="tabular hidden shrink-0 text-[14px] sm:block">{price(d.price)}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={d.available}
                          aria-label={`${t("available")}  -  ${d.name}`}
                          onClick={() => toggle(d)}
                          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${d.available ? "bg-s-free" : "bg-s-line-strong"}`}
                        >
                          <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-[inset-inline-start] ${d.available ? "start-6" : "start-1"}`} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}

      {dish && cats && (
        <DishEditor
          dish={dish}
          categories={cats}
          defaultCategory={active || cats[0]?.id || ""}
          filters={filters}
          stock={stock}
          usages={usages}
          stations={stations}
          onClose={() => setDish(null)}
          onSaved={load}
          onDelete={(d) => setDelDish(d)}
          notify={toast.show}
        />
      )}

      <Drawer open={catEdit !== null} onClose={closeCat} label={t("newCategory")} width={440}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            saveCat();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{catEdit === "new" ? t("newCategory") : catForm.name || t("renameCategory")}</h2>
            <button type="button" onClick={closeCat} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 px-6 py-6">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("categoryName")}
              <input name="category" autoComplete="off" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className={field} placeholder="Entrées…" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("nameAr")}
              <input name="category-ar" dir="rtl" lang="ar" autoComplete="off" value={catForm.nameAr} onChange={(e) => setCatForm({ ...catForm, nameAr: e.target.value })} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("nameEn")}
              <input name="category-en" lang="en" autoComplete="off" value={catForm.nameEn} onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("catPosition")}
              <input name="position" type="number" inputMode="numeric" min={1} max={(cats?.length ?? 0) + (catEdit === "new" ? 1 : 0)} value={catForm.position} onChange={(e) => setCatForm({ ...catForm, position: e.target.value })} className={`${field} tabular !w-28`} />
              <span className="text-[12px] text-s-ink-3">{t("catPositionHint")}</span>
            </label>
          </div>
          <div className="flex items-center gap-2.5 border-t border-s-line px-6 py-4">
            {catEdit !== "new" && catEdit && (
              <SButton variant="danger" onClick={() => setDelCat(catEdit)}>
                <Icon name="delete" size={18} />
              </SButton>
            )}
            <SButton className="ms-auto" onClick={closeCat}>
              {t("cancel")}
            </SButton>
            <SButton type="submit" variant="primary" disabled={busy || !catForm.name.trim()}>
              {busy ? t("saving") : t("save")}
            </SButton>
          </div>
        </form>
      </Drawer>

      {/* Import dishes from a pasted list */}
      <Drawer open={importOpen} onClose={closeImport} label={t("impTitle")} width={560}>
        <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
          <h2 className="font-dish text-[32px] leading-none">{t("impTitle")}</h2>
          <button type="button" onClick={closeImport} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
            <Icon name="close" size={22} />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-6">
          <p className="text-[14px] text-s-ink-2">{t("impBody")}</p>
          <p className="text-[12px] text-s-ink-3">{t("impHint")}</p>
          <textarea value={importText} onChange={(e) => setImportText(e.target.value)} rows={10} placeholder={t("impPlaceholder")} spellCheck={false} className="min-h-48 resize-y rounded-[10px] border border-s-line bg-s-bg px-3 py-2.5 font-mono text-[13px] leading-relaxed focus:border-s-accent focus:outline-none" />
          {importText.trim() && (
            <div className="space-y-1 text-[13px]">
              <p className="font-medium">{t("impPreview", { dishes: parsed.rows.length, cats: parsed.cats })}</p>
              {parsed.bad > 0 && <p className="text-s-danger">{t("impErrors", { n: parsed.bad })}</p>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2.5 border-t border-s-line px-6 py-4">
          <SButton className="ms-auto" onClick={closeImport}>
            {t("cancel")}
          </SButton>
          <SButton variant="primary" disabled={busy || parsed.rows.length === 0} onClick={doImport}>
            {busy ? t("saving") : t("impConfirm")}
          </SButton>
        </div>
      </Drawer>

      <Confirm
        open={!!delDish}
        danger
        title={t("deleteDishQ", { name: delDish?.name ?? "" })}
        body={t("confirmDeleteBody")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        busy={busy}
        onConfirm={removeDish}
        onClose={() => setDelDish(null)}
      />
      <Confirm
        open={!!delCat}
        danger
        title={t("deleteCategoryQ", { name: delCat?.name ?? "" })}
        body={t("deleteCategoryBody")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        busy={busy}
        onConfirm={removeCat}
        onClose={() => setDelCat(null)}
      />
      {toast.node}
    </div>
  );
}
