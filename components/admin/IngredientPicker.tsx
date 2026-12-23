"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";

type Mode = "none" | "required" | "optional" | "extra";
type Extra = { name: string; price: string };

const field =
  "h-10 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[14px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

const MODES: { mode: Mode; icon: string; label: "ingModeNone" | "ingModeRequired" | "ingModeOptional" | "ingModeExtra" }[] = [
  { mode: "none", icon: "remove", label: "ingModeNone" },
  { mode: "required", icon: "lock", label: "ingModeRequired" },
  { mode: "optional", icon: "check_box", label: "ingModeOptional" },
  { mode: "extra", icon: "add_circle", label: "ingModeExtra" },
];

/**
 * Pick the dish's ingredients from the restaurant's list instead of typing them:
 * for each one choose "not in the dish", "always included", "guest can remove it", or "paid / optional extra".
 */
export default function IngredientPicker({
  library,
  required,
  setRequired,
  optional,
  setOptional,
  extras,
  setExtras,
}: {
  library: string[];
  required: string[];
  setRequired: (l: string[]) => void;
  optional: string[];
  setOptional: (l: string[]) => void;
  extras: Extra[];
  setExtras: (l: Extra[]) => void;
}) {
  const { t } = useAdminT();
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string[]>([]); // typed here, saved to the list when the dish is saved
  const [inDishOpen, setInDishOpen] = useState(true);
  const [listOpen, setListOpen] = useState(true);

  const modeOf = (n: string): Mode => (required.includes(n) ? "required" : optional.includes(n) ? "optional" : extras.some((e) => e.name === n) ? "extra" : "none");

  const setMode = (n: string, m: Mode) => {
    const keepPrice = extras.find((e) => e.name === n)?.price ?? "";
    setRequired(m === "required" ? [...required.filter((x) => x !== n), n] : required.filter((x) => x !== n));
    setOptional(m === "optional" ? [...optional.filter((x) => x !== n), n] : optional.filter((x) => x !== n));
    setExtras(m === "extra" ? [...extras.filter((e) => e.name !== n), { name: n, price: keepPrice }] : extras.filter((e) => e.name !== n));
  };

  const all = useMemo(() => {
    const names = new Set([...library, ...added, ...required, ...optional, ...extras.map((e) => e.name)]);
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [library, added, required, optional, extras]);

  const q = query.trim().toLowerCase();
  const matches = all.filter((n) => !q || n.toLowerCase().includes(q));
  const inDish = matches.filter((n) => modeOf(n) !== "none");
  const rest = matches.filter((n) => modeOf(n) === "none");
  const canCreate = !!q && !all.some((n) => n.toLowerCase() === q);

  const create = () => {
    const name = query.trim().slice(0, 60);
    if (!name) return;
    setAdded((a) => (a.includes(name) ? a : [...a, name]));
    setMode(name, "optional");
    setQuery("");
  };

  const row = (n: string) => {
    const m = modeOf(n);
    const extra = extras.find((e) => e.name === n);
    return (
      <li key={n} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
        <span className={`min-w-0 flex-1 basis-32 truncate text-[14px] ${m === "none" ? "text-s-ink-2" : "font-medium"}`}>{n}</span>
        {m === "extra" && (
          <div className="relative w-28 shrink-0" dir="ltr">
            <span className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-[12px] font-medium text-s-ink-3">+</span>
            <input
              aria-label={`${t("extraPrice")}  -  ${n}`}
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="0"
              value={extra?.price === "0" ? "" : (extra?.price ?? "")}
              onChange={(e) => setExtras(extras.map((x) => (x.name === n ? { ...x, price: e.target.value } : x)))}
              className={`${field} tabular !h-9 !ps-6 !pe-8`}
            />
            <span className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-[11px] text-s-ink-3">DA</span>
          </div>
        )}
        <div role="radiogroup" aria-label={n} className="inline-flex overflow-hidden rounded-[10px] border border-s-line">
          {MODES.map((o) => {
            const on = m === o.mode;
            return (
              <button
                key={o.mode}
                type="button"
                role="radio"
                aria-checked={on}
                title={t(o.label)}
                onClick={() => setMode(n, o.mode)}
                className={`flex min-h-9 items-center gap-1 border-s border-s-line px-2.5 text-[12px] first:border-s-0 ${on ? (o.mode === "none" ? "bg-s-hover text-s-ink" : "bg-s-accent text-s-on-accent") : "text-s-ink-3 hover:bg-s-hover hover:text-s-ink"}`}
              >
                <Icon name={o.icon} size={15} />
                <span className="hidden sm:inline">{t(o.label)}</span>
              </button>
            );
          })}
        </div>
      </li>
    );
  };

  return (
    <div>
      <p className="mb-4 max-w-[62ch] text-[12px] text-s-ink-3">{t("ingPickHint")}</p>
      <dl className="mb-5 grid gap-2 text-[12px] text-s-ink-3 sm:grid-cols-3">
        {(
          [
            ["lock", "ingRequired", "ingRequiredHint"],
            ["check_box", "ingDefault", "ingDefaultHint"],
            ["add_circle", "ingExtra", "ingExtraHint"],
          ] as const
        ).map(([icon, title, hint]) => (
          <div key={title} className="rounded-[10px] bg-s-raised px-3 py-2.5">
            <dt className="flex items-center gap-1.5 text-[12px] font-medium text-s-ink">
              <Icon name={icon} size={15} className="text-s-accent" />
              {t(title)}
            </dt>
            <dd className="mt-0.5">{t(hint)}</dd>
          </div>
        ))}
      </dl>

      <div className="mb-3 flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t("ingSearch")}</span>
          <Icon name="search" size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-s-ink-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (canCreate) create();
              }
            }}
            autoComplete="off"
            placeholder={t("ingSearch")}
            className={`${field} !ps-10`}
          />
        </label>
        {canCreate && (
          <button type="button" onClick={create} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[10px] border border-dashed border-s-accent px-3 text-[13px] text-s-ink hover:bg-s-accent-soft">
            <Icon name="add" size={16} />
            {t("ingAddNew", { name: query.trim() })}
          </button>
        )}
      </div>

      {inDish.length > 0 && (
        <div>
          <button
            type="button"
            aria-expanded={!!q || inDishOpen}
            onClick={() => setInDishOpen((v) => !v)}
            className="mb-1 flex w-full items-center justify-between gap-2 rounded-[8px] px-1 py-1.5 text-start hover:bg-s-hover"
          >
            <span className="s-label text-s-ink-3">{t("ingInDish", { n: inDish.length })}</span>
            <Icon name={!!q || inDishOpen ? "expand_less" : "expand_more"} size={18} className="shrink-0 text-s-ink-3" />
          </button>
          {(!!q || inDishOpen) && (
            <ul className="divide-y divide-s-line border-y border-s-line">{inDish.map(row)}</ul>
          )}
        </div>
      )}
      {rest.length > 0 && (
        <div className={inDish.length > 0 ? "mt-5" : ""}>
          <button
            type="button"
            aria-expanded={!!q || listOpen}
            onClick={() => setListOpen((v) => !v)}
            className="mb-1 flex w-full items-center justify-between gap-2 rounded-[8px] px-1 py-1.5 text-start hover:bg-s-hover"
          >
            <span className="s-label text-s-ink-3">
              {t("ingFromList")} <span className="tabular font-normal">({rest.length})</span>
            </span>
            <Icon name={!!q || listOpen ? "expand_less" : "expand_more"} size={18} className="shrink-0 text-s-ink-3" />
          </button>
          {(!!q || listOpen) && (
            <ul className="divide-y divide-s-line border-y border-s-line">{rest.map(row)}</ul>
          )}
        </div>
      )}
      {matches.length === 0 && !canCreate && <p className="py-6 text-center text-[13px] text-s-ink-3">{t("ingNoMatch")}</p>}
      {all.length === 0 && !q && <p className="py-6 text-center text-[13px] text-s-ink-3">{t("ingEmptyBody")}</p>}
    </div>
  );
}
