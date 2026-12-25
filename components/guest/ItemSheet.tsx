"use client";

import { useEffect, useState } from "react";
import { Sheet, Icon, Stepper, PrimaryButton } from "./ui";
import type { GuestMenuItem, GuestFilter } from "./types";
import { tagLabel } from "./MenuItemCard";
import { formatPrice, localName, type GuestLang, type GuestKey } from "@/lib/guest/i18n";
import { cart, parseJsonArray, type ItemExtra, type ItemSize } from "@/lib/guest/cart";
import { parseIngredients, ingredientLabel } from "@/lib/ingredients";
import { discounted } from "@/lib/guest/promo";

interface Props {
  item: GuestMenuItem | null;
  lang: GuestLang;
  t: (k: GuestKey, v?: Record<string, string | number>) => string;
  canOrder: boolean;
  filters: GuestFilter[];
  onClose: () => void;
  onAdded: (name: string) => void;
  fav?: boolean;
  onToggleFav?: () => void;
}

function Mark({ type, on }: { type: "radio" | "check"; on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-[22px] w-[22px] shrink-0 place-items-center border transition-colors ${
        type === "radio" ? "rounded-full" : "rounded-[5px]"
      } ${on ? "border-g-ink bg-g-ink text-g-on-ink" : "border-g-ink-3/60"}`}
    >
      {on && (type === "radio" ? <span className="h-2 w-2 rounded-full bg-g-on-ink" /> : <Icon name="check" size={16} weight={500} />)}
    </span>
  );
}

function Legend({ title, hint }: { title: string; hint?: string }) {
  return (
    <legend className="flex w-full items-baseline justify-between pb-1">
      <span className="g-label text-g-ink">{title}</span>
      {hint && <span className="text-[12px] font-light text-g-ink-3">{hint}</span>}
    </legend>
  );
}

export default function ItemSheet({ item, lang, t, canOrder, filters, onClose, onAdded, fav, onToggleFav }: Props) {
  const [size, setSize] = useState<ItemSize | null>(null);
  const [extras, setExtras] = useState<ItemExtra[]>([]);
  const [without, setWithout] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);

  const sizes = parseJsonArray<ItemSize>(item?.sizes);
  const all = parseIngredients(item?.ingredients);
  const required = all.filter((i) => i.kind === "required");
  const optionalIngredients = all.filter((i) => i.kind === "default");
  const extraOptions: (ItemExtra & { available?: boolean })[] = all
    .filter((i) => i.kind === "extra")
    .map((i) => ({ name: i.name, price: i.price, nameAr: i.nameAr, nameEn: i.nameEn, available: i.available }));
  const labelOf = (n: string) => {
    const i = all.find((x) => x.name === n);
    return i ? ingredientLabel(i, lang) : n;
  };
  const tags = parseJsonArray<string>(item?.tags);
  const badges = parseJsonArray<string>(item?.badges);

  useEffect(() => {
    if (!item) return;
    setSize(parseJsonArray<ItemSize>(item.sizes)[0] ?? null);
    setExtras([]);
    setWithout([]);
    setQty(1);
    setZoomOpen(false);
  }, [item]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomOpen]);

  if (!item) return null;

  const name = localName(item, lang);
  const fullUnit = item.price + (size?.extraPrice ?? 0) + extras.reduce((s, e) => s + (e.price ?? 0), 0);
  const unit = discounted(fullUnit, item.promo);
  const soldOut = !item.available;

  const toggleExtra = (e: ItemExtra) =>
    setExtras((prev) => (prev.some((x) => x.name === e.name) ? prev.filter((x) => x.name !== e.name) : [...prev, e]));
  const toggleIngredient = (n: string) => setWithout((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));

  const add = () => {
    cart.add(
      {
        menuItemId: item.id,
        name: item.name,
        nameAr: item.nameAr,
        nameEn: item.nameEn,
        image: item.image,
        unitPrice: unit,
        size: size?.name ?? null,
        extras,
        without,
        labels: Object.fromEntries(all.filter((i) => extras.some((e) => e.name === i.name) || without.includes(i.name)).map((i) => [i.name, { nameAr: i.nameAr, nameEn: i.nameEn }])),
      },
      qty
    );
    onAdded(name);
    onClose();
  };

  const rowCls = "flex min-h-14 cursor-pointer items-center gap-4 py-3 has-[input:focus-visible]:outline has-[input:focus-visible]:outline-1 has-[input:focus-visible]:outline-offset-2";

  return (
    <Sheet open={!!item} onClose={onClose} label={name} maxWidth={item.image ? 940 : 560} dark={!!item.image}>
      <div className={`relative min-h-0 flex-1 overflow-y-auto ${item.image ? "md:grid md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]" : ""}`} style={{ overscrollBehavior: "contain" }}>
        {item.image ? (
          <div className="-mt-px overflow-hidden bg-g-sunken md:-ms-px">
            {/* on a computer the whole dish is shown, uncropped, with a few pairing ideas underneath; it stays in view while the details scroll */}
            <div className="md:sticky md:top-0">
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label={name}
                className="group block w-full overflow-hidden bg-g-sunken focus:outline-none"
              >
                <img
                  src={item.image}
                  alt={name}
                  width={560}
                  height={420}
                  className="mx-auto block max-h-[34svh] w-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.03] group-active:scale-[0.99] md:max-h-[58dvh]"
                />
              </button>
              <div className="hidden space-y-5 px-5 pb-5 pt-4 md:block">
                {sizes.length > 0 && (
                  <fieldset>
                    <legend className="g-label text-g-ink-3">{t("size")}</legend>
                    <div className="mt-2 grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(120px,1fr))]">
                      {sizes.map((sz) => {
                        const on = size?.name === sz.name;
                        return (
                          <label key={sz.name} className={`flex cursor-pointer flex-col rounded-[12px] border px-3.5 py-2.5 transition-colors has-[input:focus-visible]:outline has-[input:focus-visible]:outline-1 has-[input:focus-visible]:outline-offset-2 ${on ? "border-g-ink bg-g-ink text-g-on-ink" : "border-g-line bg-g-surface hover:border-g-ink-3"}`}>
                            <input type="radio" name="size-side" checked={on} onChange={() => setSize(sz)} className="sr-only" />
                            <span className="text-[15px] font-medium">{sz.name}</span>
                            <span className={`tabular text-[13px] ${on ? "opacity-70" : "text-g-ink-2"}`}>{formatPrice(discounted(item.price + sz.extraPrice, item.promo), lang)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
                <div>
                  <p className="g-label text-g-ink-3">{t("yourDish")}</p>
                  <ul className="mt-2 space-y-1 text-[14px] text-g-ink-2">
                    {size && <li>{size.name}</li>}
                    {extras.map((e) => (
                      <li key={e.name}>+ {ingredientLabel(e, lang)}</li>
                    ))}
                    {without.map((w) => (
                      <li key={w}>{t("without")} {labelOf(w)}</li>
                    ))}
                    {!size && extras.length === 0 && without.length === 0 && <li className="font-light text-g-ink-3">{t("asServed")}</li>}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-14" aria-hidden="true" />
        )}
        {onToggleFav && (
          <button type="button" onClick={onToggleFav} aria-pressed={!!fav} aria-label={fav ? t("favRemove") : t("favAdd")} className="absolute start-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-g-surface/90 text-g-ink backdrop-blur transition-colors hover:bg-g-surface">
            <Icon key={String(!!fav)} name="favorite" size={20} weight={400} fill={!!fav} className={fav ? "a-pop text-g-brand" : ""} />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="absolute end-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-g-surface/90 text-g-ink backdrop-blur transition-colors hover:bg-g-surface"
        >
          <Icon name="close" size={20} weight={400} />
        </button>

        <div className="bg-g-surface px-6 pb-12 pt-7">
          {badges.length > 0 && (
            <div className="mb-1.5 flex flex-wrap gap-1.5">
              {badges.map((b) => (
                <span key={b} className="g-label rounded-full bg-g-brand-soft px-2.5 py-1 !text-[10px] text-g-brand">
                  {b}
                </span>
              ))}
            </div>
          )}
          <h2 className="font-dish mt-1.5 text-[38px] leading-[1.02] text-balance">{name}</h2>
          {item.description && (
            <p className="mt-4 text-[15px] font-light leading-[1.7] text-g-ink-2 text-pretty">{item.description}</p>
          )}
          <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="tabular text-[17px]">
              {item.promo ? (
                <>
                  <span className="me-2 text-[14px] font-light text-g-ink-3 line-through">{formatPrice(item.price, lang)}</span>
                  <span className="text-g-brand">{formatPrice(discounted(item.price, item.promo), lang)}</span>
                </>
              ) : (
                formatPrice(item.price, lang)
              )}
            </span>
            {item.promo && <span className="g-label text-g-brand">{item.promo.name}</span>}
            {tags.length > 0 && (
              <span className="text-[13px] font-light text-g-ink-3">{tags.map((tag) => tagLabel(tag, filters)).join(" · ")}</span>
            )}
          </div>

          {item.pack && item.pack.length > 0 && (
            <section className="mt-9">
              <p className="g-label text-g-ink">{t("packContains")}</p>
              <ul className="mt-2 divide-y divide-g-line border-t border-g-line">
                {item.pack.map((p, i) => (
                  <li key={i} className="flex min-h-12 items-center gap-3 py-2.5 text-[16px]">
                    <span className="tabular w-8 shrink-0 text-[14px] text-g-ink-3">{p.qty}×</span>
                    <span>{localName(p, lang)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {sizes.length > 0 && (
            <fieldset className={`mt-9 ${item.image ? "md:hidden" : ""}`}>
              <Legend title={t("size")} />
              <div className="divide-y divide-g-line border-t border-g-line">
                {sizes.map((s) => {
                  const on = size?.name === s.name;
                  return (
                    <label key={s.name} className={rowCls}>
                      <input type="radio" name="size" checked={on} onChange={() => setSize(s)} className="sr-only" />
                      <Mark type="radio" on={on} />
                      <span className="flex-1 text-[16px]">{s.name}</span>
                      {s.extraPrice > 0 && <span className="tabular text-[14px] text-g-ink-2">+ {formatPrice(s.extraPrice, lang)}</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {(required.length > 0 || optionalIngredients.length > 0) && (
            <fieldset className="mt-9">
              <Legend title={t("ingredients")} hint={optionalIngredients.length > 0 ? t("ingredientsHint") : undefined} />
              <div className="divide-y divide-g-line border-t border-g-line">
                {required.map((i) => (
                  <div key={i.name} className="flex min-h-14 items-center gap-4 py-3">
                    <span aria-hidden="true" className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[5px] border border-g-line bg-g-line/60 text-g-ink-3">
                      <Icon name="lock" size={14} weight={400} />
                    </span>
                    <span className="flex-1 text-[16px]">{ingredientLabel(i, lang)}</span>
                    <span className="g-label text-g-ink-3">{t("included")}</span>
                  </div>
                ))}
                {optionalIngredients.map((i) => {
                  const unavail = i.available === false;
                  const removed = without.includes(i.name);
                  return (
                    <label
                      key={i.name}
                      className={
                        unavail
                          ? "flex min-h-14 cursor-not-allowed items-center gap-4 py-3 opacity-55"
                          : rowCls
                      }
                    >
                      <input type="checkbox" disabled={unavail} checked={!unavail && !removed} onChange={() => !unavail && toggleIngredient(i.name)} className="sr-only" />
                      <Mark type="check" on={!unavail && !removed} />
                      <span className={`flex-1 text-[16px] transition-colors ${unavail || removed ? "text-g-ink-3 line-through" : ""}`}>{ingredientLabel(i, lang)}</span>
                      {unavail ? (
                        <span className="g-label text-g-danger">{t("soldOut")}</span>
                      ) : (
                        removed && <span className="g-label text-g-ink-3">{t("without")}</span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {extraOptions.length > 0 && (
            <fieldset className="mt-9">
              <Legend title={t("addExtras")} hint={t("optional")} />
              <div className="divide-y divide-g-line border-t border-g-line">
                {extraOptions.map((e) => {
                  const unavail = e.available === false;
                  const on = !unavail && extras.some((x) => x.name === e.name);
                  return (
                    <label
                      key={e.name}
                      className={
                        unavail
                          ? "flex min-h-14 cursor-not-allowed items-center gap-4 py-3 opacity-55"
                          : rowCls
                      }
                    >
                      <input type="checkbox" disabled={unavail} checked={on} onChange={() => !unavail && toggleExtra(e)} className="sr-only" />
                      <Mark type="check" on={on} />
                      <span className={`flex-1 text-[16px] ${unavail ? "text-g-ink-3 line-through" : ""}`}>{ingredientLabel(e, lang)}</span>
                      {unavail ? (
                        <span className="g-label text-g-danger">{t("soldOut")}</span>
                      ) : (
                        (e.price ?? 0) > 0 && <span className="tabular text-[14px] text-g-ink-2">+ {formatPrice(e.price ?? 0, lang)}</span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

        </div>
      </div>

      {canOrder && !soldOut ? (
        <div className="flex shrink-0 items-center gap-4 border-t border-g-line bg-g-surface px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
          <Stepper
            value={qty}
            onInc={() => setQty((q) => q + 1)}
            onDec={() => setQty((q) => Math.max(1, q - 1))}
            labels={{ inc: t("increase"), dec: t("decrease"), qty: t("quantity") }}
          />
          <PrimaryButton onClick={add} className="flex-1">
            <span>{t("add")}</span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span className="tabular">{formatPrice(unit * qty, lang)}</span>
          </PrimaryButton>
        </div>
      ) : (
        <p className="g-label shrink-0 border-t border-g-line bg-g-surface px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 text-center text-g-ink-2">
          {soldOut ? t("soldOut") : t("closedNow")}
        </p>
      )}

      {zoomOpen && item.image && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={name}
          onClick={() => setZoomOpen(false)}
          className="g-fade-in fixed inset-0 z-[120] grid place-items-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label={t("close")}
            className="g-pill-press absolute end-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25"
          >
            <Icon name="close" size={24} />
          </button>
          <img
            src={item.image}
            alt={name}
            onClick={(e) => e.stopPropagation()}
            className="g-lightbox-in max-h-[88dvh] max-w-[94vw] rounded-[12px] object-contain shadow-2xl"
          />
        </div>
      )}
    </Sheet>
  );
}
