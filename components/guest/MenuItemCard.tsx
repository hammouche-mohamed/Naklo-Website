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
  const badges = parseJsonArray<string>(item.badges);
  const soldOut = !item.available;
  const labels = !soldOut ? [...(item.promo?.name ? [item.promo.name] : []), ...badges] : [];

  return (
    <article style={{ "--i": index } as React.CSSProperties} className="g-card-enter group relative flex flex-col overflow-hidden rounded-[14px] border border-g-line bg-g-surface shadow-[0_1px_0_rgb(0_0_0/0.02)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-g-ink/20 hover:shadow-g-float active:scale-[0.985] sm:rounded-[16px]">
      <button type="button" onClick={onOpen} className="absolute inset-0 z-0" aria-label={name} />

      <div className="pointer-events-none relative aspect-[16/10] overflow-hidden bg-g-brand-soft sm:aspect-[4/3]">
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
            <Icon name="restaurant" size={44} weight={300} className="text-g-brand/50" />
          </div>
        )}
        {labels.length > 0 && (
          <div className="absolute start-2 top-2 flex max-w-[74%] flex-wrap gap-1 sm:start-2.5 sm:top-2.5 sm:gap-1.5">
            {labels.map((lbl) => (
              <span key={lbl} className="max-w-full truncate rounded-full bg-g-brand px-2 py-0.5 text-[9px] font-semibold uppercase leading-none tracking-[0.06em] text-g-on-brand sm:px-2.5 sm:py-1 sm:text-[10px]">
                {lbl}
              </span>
            ))}
          </div>
        )}
        {soldOut && (
          <span className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-full bg-g-ink/85 px-2.5 py-0.5 text-[9px] font-semibold uppercase leading-none tracking-[0.08em] text-g-on-ink sm:text-[10px]">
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
          className="absolute end-2 top-2 z-[2] grid h-8 w-8 place-items-center rounded-full bg-white/90 text-g-ink-2 shadow-sm backdrop-blur transition-colors hover:text-g-brand sm:end-2.5 sm:top-2.5 sm:h-9 sm:w-9"
        >
          <Icon key={String(!!fav)} name="favorite" size={16} fill={!!fav} className={fav ? "a-pop text-g-brand" : ""} />
        </button>
      )}

      <div className="pointer-events-none relative flex flex-1 flex-col p-3 sm:p-3.5">
        {category && <p className="g-label mb-0.5 truncate text-[10px] text-g-brand">{category}</p>}
        <h3 className="font-dish line-clamp-2 text-[17px] leading-[1.15] text-balance sm:text-[20px]">{name}</h3>
        {item.description && <p className="mt-1 line-clamp-2 text-[12px] font-light leading-[1.4] text-g-ink-2 sm:text-[13px]">{item.description}</p>}

        <div className="mt-auto flex items-end justify-between gap-2 pt-2.5 sm:pt-3">
          <p className="tabular text-[14px] font-medium text-g-ink sm:text-[15px]">
            {item.promo && !soldOut ? (
              <>
                <span className="block text-[10.5px] font-light text-g-ink-3 line-through">{formatPrice(item.price, lang)}</span>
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
              className={`pointer-events-auto relative z-[2] grid h-9 min-w-9 shrink-0 place-items-center rounded-full px-2 text-[13px] font-medium transition-[background-color,color,transform,scale] active:scale-90 sm:h-10 sm:min-w-10 sm:px-2.5 sm:text-[14px] ${
                qty > 0 ? "bg-g-ink text-g-on-ink" : "bg-g-brand text-g-on-brand hover:bg-g-brand-press"
              }`}
            >
              {qty > 0 ? <span key={qty} className="g-pop tabular">{qty}</span> : <Icon name="add" size={20} weight={400} />}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
