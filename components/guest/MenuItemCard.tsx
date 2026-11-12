"use client";

import { Icon } from "./ui";
import type { GuestMenuItem, GuestFilter } from "./types";
import { discounted } from "@/lib/guest/promo";
import { formatPrice, localName, type GuestLang, type GuestKey } from "@/lib/guest/i18n";
import { parseJsonArray } from "@/lib/guest/cart";

type T = (k: GuestKey, v?: Record<string, string | number>) => string;

export function tagLabel(tag: string, filters: GuestFilter[]) {
  const f = filters.find((x) => x.id === tag);
  if (f) return f.label;
  return tag.replace(/[-_]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

interface Props {
  item: GuestMenuItem;
  lang: GuestLang;
  t: T;
  qty: number;
  canOrder: boolean;
  filters: GuestFilter[];
  onOpen: () => void;
  onQuickAdd: () => void;
  fav?: boolean;
  onToggleFav?: () => void;
  /** small category label above the name (when all categories are shown together) */
  category?: string;
  /** position in its list: staggers the entrance */
  index?: number;
}

/** Photo-first dish card: picture on top, name, short description, price and the add button. */
export default function MenuItemCard({ item, lang, t, qty, canOrder, onOpen, onQuickAdd, fav, onToggleFav, category, index = 0 }: Props) {
  const name = localName(item, lang);
  const badge = parseJsonArray<string>(item.badges)[0];
  const soldOut = !item.available;
  const label = !soldOut ? item.promo?.name || badge : null;

  return (
    <article style={{ "--i": index } as React.CSSProperties} className="a-rise group relative flex flex-col overflow-hidden rounded-[18px] border border-g-line bg-g-surface shadow-[0_1px_0_rgb(0_0_0/0.02)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-g-float">
      <button type="button" onClick={onOpen} className="absolute inset-0 z-0" aria-label={name} />

      <div className="pointer-events-none relative aspect-[4/3] overflow-hidden bg-g-brand-soft">
        {item.image ? (
          <img
            src={item.image}
            alt=""
            width={640}
            height={400}
            loading="lazy"
            decoding="async"
            className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] ${soldOut ? "opacity-50 grayscale" : ""}`}
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,var(--color-g-brand-soft),transparent_70%)]">
            <Icon name="restaurant" size={56} weight={300} className="text-g-brand/50" />
          </div>
        )}
        {label && (
          <span className="absolute start-3 top-3 max-w-[70%] truncate rounded-full bg-g-brand px-3 py-1.5 text-[11px] font-semibold uppercase leading-none tracking-[0.08em] text-g-on-brand">
            {label}
          </span>
        )}
        {soldOut && (
          <span className="absolute inset-x-0 bottom-2.5 mx-auto w-fit rounded-full bg-g-ink/85 px-3 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.08em] text-g-on-ink">
            {t("soldOut")}
          </span>
        )}
      </div>

      {onToggleFav && (
        <button
          type="button"
          onClick={onToggleFav}
          aria-pressed={!!fav}
          aria-label={`${fav ? t("favRemove") : t("favAdd")} : ${name}`}
          className="absolute end-3 top-3 z-[2] grid h-10 w-10 place-items-center rounded-full bg-white/90 text-g-ink-2 shadow-sm backdrop-blur transition-colors hover:text-g-brand"
        >
          <Icon key={String(!!fav)} name="favorite" size={19} fill={!!fav} className={fav ? "a-pop text-g-brand" : ""} />
        </button>
      )}

      <div className="pointer-events-none relative flex flex-1 flex-col p-4">
        {category && <p className="g-label mb-1 truncate text-g-brand">{category}</p>}
        <h3 className="font-dish line-clamp-2 text-[23px] leading-[1.1] text-balance">{name}</h3>
        {item.description && <p className="mt-1.5 line-clamp-2 text-[13.5px] font-light leading-[1.55] text-g-ink-2">{item.description}</p>}

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <p className="tabular text-[16px] font-medium text-g-ink">
            {item.promo && !soldOut ? (
              <>
                <span className="block text-[11px] font-light text-g-ink-3 line-through">{formatPrice(item.price, lang)}</span>
                <span className="text-g-brand">{formatPrice(discounted(item.price, item.promo), lang)}</span>
              </>
            ) : (
              formatPrice(item.price, lang)
            )}
          </p>
          {!soldOut && canOrder && (
            <button
              type="button"
              onClick={onQuickAdd}
              aria-label={`${t("add")} ${name}`}
              className={`pointer-events-auto relative z-[2] grid h-11 min-w-11 shrink-0 place-items-center rounded-full px-2.5 text-[15px] font-medium transition-[background-color,color,transform,scale] active:scale-90 ${
                qty > 0 ? "bg-g-ink text-g-on-ink" : "bg-g-brand text-g-on-brand hover:bg-g-brand-press"
              }`}
            >
              {qty > 0 ? <span key={qty} className="g-pop tabular">{qty}</span> : <Icon name="add" size={26} weight={400} />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
