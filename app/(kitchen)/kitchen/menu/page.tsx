"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Empty, Icon, Tabs, useStaffToast } from "@/components/staff/ui";
import type { StaffCategory } from "@/components/staff/types";
import { useStaffFlags } from "@/lib/staff/flags";
import { useStaffT } from "@/lib/staff/i18n";

interface InventoryItem {
  id: string;
  name: string;
  unit?: string | null;
  stock: number | null;
  lowThreshold?: number | null;
}

interface LibIngredient {
  id: string;
  name: string;
  nameAr: string | null;
  nameEn: string | null;
  available: boolean;
  usedIn: number;
}

type View = "dishes" | "ingredients" | "inventory";

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-s-free" : "bg-s-line-strong"}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-[inset-inline-start] ${on ? "start-6" : "start-1"}`} />
    </button>
  );
}

export default function KitchenMenuPage() {
  const { t, price, lang } = useStaffT();
  const toast = useStaffToast();
  const { stockEnabled, loaded: flagsLoaded } = useStaffFlags();
  const [view, setView] = useState<View>("dishes");
  const [menu, setMenu] = useState<StaffCategory[]>([]);
  const [ingredients, setIngredients] = useState<LibIngredient[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const [m, ing, i] = await Promise.all([
        fetch("/api/admin/menu", { cache: "no-store" }),
        fetch("/api/admin/ingredients", { cache: "no-store" }),
        stockEnabled ? fetch("/api/admin/inventory", { cache: "no-store" }) : Promise.resolve(null),
      ]);
      if (m.ok) setMenu((await m.json()).categories ?? []);
      if (ing.ok) setIngredients((await ing.json()).ingredients ?? []);
      if (i?.ok) setInventory((await i.json()).items ?? []);
    } catch {
    } finally {
      setLoaded(true);
    }
  }, [stockEnabled]);

  useEffect(() => {
    if (flagsLoaded) load();
  }, [load, flagsLoaded]);

  const nameOf = (o: { name: string; nameAr?: string | null; nameEn?: string | null }) =>
    lang === "ar" ? o.nameAr || o.name : lang === "en" ? o.nameEn || o.name : o.name;

  const q = query.trim().toLowerCase();
  const cats = useMemo(
    () =>
      menu
        .map((c) => ({ ...c, items: c.items.filter((i) => !q || [i.name, i.nameAr, i.nameEn].join(" ").toLowerCase().includes(q)) }))
        .filter((c) => c.items.length),
    [menu, q]
  );
  const inv = inventory.filter((i) => !q || i.name.toLowerCase().includes(q));
  const ingShown = ingredients.filter((i) => !q || [i.name, i.nameAr, i.nameEn].join(" ").toLowerCase().includes(q));
  const unavailable = menu.flatMap((c) => c.items).filter((i) => !i.available).length;
  const unavailableIng = ingredients.filter((i) => !i.available).length;
  const low = inventory.filter((i) => i.stock !== null && i.stock <= (i.lowThreshold ?? 3)).length;

  const toggleIngredient = async (id: string, available: boolean) => {
    setIngredients((l) => l.map((i) => (i.id === id ? { ...i, available } : i)));
    try {
      const res = await fetch("/api/admin/ingredients", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, available }),
      });
      if (!res.ok) throw new Error();
      toast.show(t("availabilityUpdated"));
    } catch {
      toast.show(t("failed"), "error");
      load();
    }
  };

  const toggle = async (id: string, available: boolean) => {
    setMenu((m) => m.map((c) => ({ ...c, items: c.items.map((i) => (i.id === id ? { ...i, available } : i)) })));
    try {
      const res = await fetch(`/api/admin/menu/items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ available }),
      });
      if (!res.ok) throw new Error();
      toast.show(t("availabilityUpdated"));
    } catch {
      toast.show(t("failed"), "error");
      load();
    }
  };

  const setStock = async (id: string, stock: number) => {
    const v = Math.max(0, stock);
    setInventory((l) => l.map((i) => (i.id === id ? { ...i, stock: v } : i)));
    try {
      const res = await fetch(`/api/admin/inventory/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: v }),
      });
      if (!res.ok) throw new Error();
    } catch {
      toast.show(t("failed"), "error");
      load();
    }
  };

  return (
    <div className="mx-auto max-w-[64rem] px-4 pb-10 pt-6 md:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-dish text-[44px] leading-none">{stockEnabled ? t("menuStock") : t("dishes")}</h1>
          <p className="tabular mt-1 text-[13px] text-s-ink-3">
            {unavailable} {t("unavailableNow").toLowerCase()}{stockEnabled && ` · ${low} ${t("lowStock").toLowerCase()}`}
          </p>
        </div>
        <label className="flex h-11 w-full items-center gap-2 rounded-[10px] border border-s-line bg-s-surface px-3 focus-within:border-s-line-strong sm:w-[260px]">
          <Icon name="search" size={20} className="text-s-ink-3" />
          <span className="sr-only">{t("search")}</span>
          <input
            type="search"
            name="menu-search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
            className="h-full w-full bg-transparent text-[14px] text-s-ink placeholder:text-s-ink-3 focus:outline-none"
          />
        </label>
      </div>

      <div className="mt-5">
        <Tabs<View>
          label={t("menuStock")}
          value={view}
          onChange={setView}
          options={[
            { value: "dishes", label: t("dishes"), count: unavailable || undefined },
            { value: "ingredients", label: lang === "ar" ? "المكونات" : lang === "en" ? "Ingredients" : "Ingrédients", count: unavailableIng || undefined },
            ...(stockEnabled ? [{ value: "inventory" as const, label: t("inventory"), count: low || undefined }] : []),
          ]}
        />
      </div>

      {!loaded ? (
        <div className="mt-6 flex flex-col gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-[12px] bg-s-surface" />
          ))}
        </div>
      ) : view === "dishes" ? (
        cats.length === 0 ? (
          <div className="mt-8">
            <Empty icon="menu_book" title={t("noDishes")} body={t("noDishesBody")} />
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-8">
            {cats.map((c) => (
              <section key={c.id} aria-labelledby={`k-${c.id}`}>
                <h2 id={`k-${c.id}`} className="s-label text-s-ink-3">
                  {nameOf(c)}
                </h2>
                <ul className="mt-2 divide-y divide-s-line border-y border-s-line">
                  {c.items.map((i) => (
                    <li key={i.id} className="flex items-center gap-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-[15px] ${i.available ? "text-s-ink" : "text-s-ink-3 line-through"}`}>{nameOf(i)}</p>
                        <p className="tabular text-[12px] text-s-ink-3">{price(i.price)}</p>
                      </div>
                      <span className={`text-[12px] ${i.available ? "text-s-free" : "text-s-ink-3"}`}>
                        {i.available ? t("availableNow") : t("unavailableNow")}
                      </span>
                      <Switch on={i.available} onChange={() => toggle(i.id, !i.available)} label={nameOf(i)} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )
      ) : view === "ingredients" ? (
        ingShown.length === 0 ? (
          <div className="mt-8">
            <Empty icon="nutrition" title={t("empty")} />
          </div>
        ) : (
          <ul className="mt-6 divide-y divide-s-line border-y border-s-line">
            {ingShown.map((i) => (
              <li key={i.id} className="flex items-center gap-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[15px] ${i.available ? "text-s-ink" : "text-s-ink-3 line-through"}`}>{nameOf(i)}</p>
                  <p className="tabular text-[12px] text-s-ink-3">
                    {i.usedIn} {t("dishes").toLowerCase()}
                  </p>
                </div>
                <span className={`text-[12px] ${i.available ? "text-s-free" : "text-s-ink-3"}`}>
                  {i.available ? t("availableNow") : t("unavailableNow")}
                </span>
                <Switch on={i.available} onChange={() => toggleIngredient(i.id, !i.available)} label={nameOf(i)} />
              </li>
            ))}
          </ul>
        )
      ) : inv.length === 0 ? (
        <div className="mt-8">
          <Empty icon="inventory_2" title={t("empty")} />
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-s-line border-y border-s-line">
          {inv.map((i) => {
            const isLow = i.stock !== null && i.stock <= (i.lowThreshold ?? 3);
            return (
              <li key={i.id} className="flex items-center gap-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px]">{i.name}</p>
                  <p className={`text-[12px] ${isLow ? "text-s-danger" : "text-s-ink-3"}`}>
                    {i.stock === null ? t("unlimited") : isLow ? t("lowStock") : i.unit ?? ""}
                  </p>
                </div>
                {i.stock !== null && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setStock(i.id, (i.stock ?? 0) - 1)}
                      aria-label={`− ${i.name}`}
                      className="grid h-10 w-10 place-items-center rounded-full border border-s-line-strong hover:bg-s-hover"
                    >
                      <Icon name="remove" size={18} />
                    </button>
                    <span className={`tabular w-12 text-center text-[18px] ${isLow ? "text-s-danger" : ""}`}>{i.stock}</span>
                    <button
                      type="button"
                      onClick={() => setStock(i.id, (i.stock ?? 0) + 1)}
                      aria-label={`+ ${i.name}`}
                      className="grid h-10 w-10 place-items-center rounded-full border border-s-line-strong hover:bg-s-hover"
                    >
                      <Icon name="add" size={18} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {toast.node}
    </div>
  );
}
