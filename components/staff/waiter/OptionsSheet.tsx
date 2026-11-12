"use client";

import { useState } from "react";
import { Drawer, Icon, SButton } from "@/components/staff/ui";
import type { StaffMenuItem } from "@/components/staff/types";
import { parseIngredients } from "@/lib/ingredients";
import { useStaffT } from "@/lib/staff/i18n";

/** One line of the waiter's ticket: a dish with the guest's choices. */
export interface TicketLine {
  key: string;
  id: string;
  name: string;
  /** estimated unit price (the server recomputes it from the menu) */
  price: number;
  qty: number;
  size: string | null;
  extras: string[];
  removed: string[];
  notes: string;
}

interface Size {
  name: string;
  extraPrice?: number;
}

export const lineKey = (l: Pick<TicketLine, "id" | "size" | "extras" | "removed" | "notes">) =>
  [l.id, l.size ?? "", [...l.extras].sort().join("+"), [...l.removed].sort().join("+"), l.notes.trim()].join("|");

export const parseSizes = (raw?: string | null): Size[] => {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x?.name) : [];
  } catch {
    return [];
  }
};

export const hasOptions = (i: StaffMenuItem) => parseSizes(i.sizes).length > 0 || parseIngredients(i.ingredients).length > 0;

/** Size, ingredients, extras and a note for one dish: the same choices the guest has on their phone. */
export default function OptionsSheet({
  item,
  line,
  onClose,
  onDone,
}: {
  item: StaffMenuItem;
  /** editing an existing line */
  line?: TicketLine;
  onClose: () => void;
  onDone: (l: TicketLine) => void;
}) {
  const { t, price, lang } = useStaffT();
  const sizes = parseSizes(item.sizes);
  const all = parseIngredients(item.ingredients);
  const required = all.filter((i) => i.kind === "required");
  const optional = all.filter((i) => i.kind === "default");
  const extraOpts = all.filter((i) => i.kind === "extra");

  const [size, setSize] = useState<string | null>(line ? line.size : (sizes[0]?.name ?? null));
  const [extras, setExtras] = useState<string[]>(line?.extras ?? []);
  const [removed, setRemoved] = useState<string[]>(line?.removed ?? []);
  const [note, setNote] = useState(line?.notes ?? "");
  const [qty, setQty] = useState(line?.qty ?? 1);

  const name = lang === "ar" ? item.nameAr || item.name : lang === "en" ? item.nameEn || item.name : item.name;
  const unit = item.price + (sizes.find((s) => s.name === size)?.extraPrice ?? 0) + extraOpts.filter((e) => extras.includes(e.name)).reduce((s, e) => s + e.price, 0);
  const toggle = (list: string[], set: (v: string[]) => void, n: string) => set(list.includes(n) ? list.filter((x) => x !== n) : [...list, n]);

  const finish = () => {
    const base = { id: item.id, size, extras, removed, notes: note.trim() };
    onDone({ ...base, key: lineKey(base), name: size ? `${item.name} (${size})` : item.name, price: unit, qty });
  };

  const row = "flex min-h-12 cursor-pointer items-center gap-3 py-2.5";
  const mark = (on: boolean, round = false) => (
    <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center border ${round ? "rounded-full" : "rounded-[5px]"} ${on ? "border-s-accent bg-s-accent text-s-on-accent" : "border-s-line-strong"}`}>
      {on && <Icon name="check" size={14} />}
    </span>
  );

  return (
    <Drawer open onClose={onClose} label={name} width={460}>
      <div className="flex items-center justify-between border-b border-s-line px-5 py-4">
        <h2 className="font-dish truncate text-[30px] leading-none">{name}</h2>
        <button type="button" onClick={onClose} aria-label={t("close")} className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] hover:bg-s-hover">
          <Icon name="close" size={22} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5" style={{ overscrollBehavior: "contain" }}>
        {sizes.length > 0 && (
          <fieldset>
            <legend className="s-label text-s-ink-3">{t("optSize")}</legend>
            <div className="mt-1 divide-y divide-s-line border-y border-s-line">
              {sizes.map((s) => (
                <label key={s.name} className={row}>
                  <input type="radio" name="size" className="sr-only" checked={size === s.name} onChange={() => setSize(s.name)} />
                  {mark(size === s.name, true)}
                  <span className="flex-1 text-[15px]">{s.name}</span>
                  {(s.extraPrice ?? 0) > 0 && <span className="tabular text-[13px] text-s-ink-2">+ {price(s.extraPrice ?? 0)}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {(required.length > 0 || optional.length > 0) && (
          <fieldset className={sizes.length ? "mt-6" : ""}>
            <legend className="s-label text-s-ink-3">{t("optIngredients")}</legend>
            <div className="mt-1 divide-y divide-s-line border-y border-s-line">
              {required.map((i) => (
                <div key={i.name} className={`${row} cursor-default`}>
                  <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center rounded-[5px] border border-s-line bg-s-raised text-s-ink-3">
                    <Icon name="lock" size={12} />
                  </span>
                  <span className="flex-1 text-[15px]">{i.name}</span>
                  <span className="s-label !text-[10px] text-s-ink-3">{t("optIncluded")}</span>
                </div>
              ))}
              {optional.map((i) => {
                const out = removed.includes(i.name);
                return (
                  <label key={i.name} className={row}>
                    <input type="checkbox" className="sr-only" checked={!out} onChange={() => toggle(removed, setRemoved, i.name)} />
                    {mark(!out)}
                    <span className={`flex-1 text-[15px] ${out ? "text-s-ink-3 line-through" : ""}`}>{i.name}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {extraOpts.length > 0 && (
          <fieldset className="mt-6">
            <legend className="s-label text-s-ink-3">{t("optExtras")}</legend>
            <div className="mt-1 divide-y divide-s-line border-y border-s-line">
              {extraOpts.map((e) => (
                <label key={e.name} className={row}>
                  <input type="checkbox" className="sr-only" checked={extras.includes(e.name)} onChange={() => toggle(extras, setExtras, e.name)} />
                  {mark(extras.includes(e.name))}
                  <span className="flex-1 text-[15px]">{e.name}</span>
                  {e.price > 0 && <span className="tabular text-[13px] text-s-ink-2">+ {price(e.price)}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <label className="mt-6 flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          {t("optNote")}
          <textarea
            name="line-note"
            rows={2}
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("notesPh")}
            className="resize-none rounded-[10px] border border-s-line bg-s-bg px-3 py-2.5 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none"
          />
        </label>
      </div>

      <div className="pb-safe flex items-center gap-3 border-t border-s-line bg-s-surface px-5 py-4">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="−" className="grid h-10 w-10 place-items-center rounded-full border border-s-line-strong hover:bg-s-hover">
            <Icon name="remove" size={18} />
          </button>
          <span className="tabular w-8 text-center text-[16px]">{qty}</span>
          <button type="button" onClick={() => setQty((q) => q + 1)} aria-label="+" className="grid h-10 w-10 place-items-center rounded-full border border-s-line-strong hover:bg-s-hover">
            <Icon name="add" size={18} />
          </button>
        </div>
        <SButton variant="primary" size="lg" className="flex-1" onClick={finish}>
          {line ? t("optUpdate") : t("optAddLine")}
          <span className="tabular opacity-70">· {price(unit * qty)}</span>
        </SButton>
      </div>
    </Drawer>
  );
}
