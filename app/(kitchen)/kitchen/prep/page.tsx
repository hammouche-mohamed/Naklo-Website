"use client";

import { useEffect, useState } from "react";
import { Empty, Icon, SButton } from "@/components/staff/ui";
import { useStaffT } from "@/lib/staff/i18n";

interface Data {
  basis: { kind: "weekday" | "recent" | "none"; days: number; weekday: number };
  dishes: { id: string; name: string; expected: number; max: number; soldToday: number }[];
  ingredients: { name: string; portions: number }[];
}

/** What to prepare today, forecast from the sales of previous days. */
export default function PrepListPage() {
  const { t, lang } = useStaffT();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = () =>
      fetch("/api/kitchen/prep-list", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => {
          setData(d);
          setFailed(false);
        })
        .catch(() => setFailed(true));
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => clearInterval(id);
  }, []);

  const day = new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-DZ", { weekday: "long" }).format(new Date(2024, 0, 7 + (data?.basis.weekday ?? 0))); // 2024-01-07 is a Sunday
  const maxExpected = Math.max(1, ...(data?.dishes.map((d) => Math.max(d.expected, d.soldToday)) ?? [1]));

  return (
    <div className="mx-auto max-w-[64rem] px-4 pb-10 pt-6 md:px-6 print:max-w-none print:p-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-dish text-[44px] leading-none">{t("prepTitle")}</h1>
          {data && data.basis.kind !== "none" && (
            <p className="mt-2 max-w-[48ch] text-[13px] leading-relaxed text-s-ink-3">
              {data.basis.kind === "weekday" ? t("prepBasisWeekday", { n: data.basis.days, day }) : t("prepBasisRecent", { n: data.basis.days })}
            </p>
          )}
        </div>
        <SButton onClick={() => window.print()} className="print:hidden">
          <Icon name="print" size={18} />
          {t("printBill")}
        </SButton>
      </div>

      {failed ? (
        <div className="mt-8">
          <Empty icon="cloud_off" title={t("failed")} />
        </div>
      ) : !data ? (
        <div className="mt-6 h-64 animate-pulse rounded-[14px] bg-s-surface" aria-busy="true" />
      ) : data.basis.kind === "none" || data.dishes.length === 0 ? (
        <div className="mt-8">
          <Empty icon="checklist" title={t("prepNoData")} body={t("prepNoDataBody")} />
        </div>
      ) : (
        <>
          <ul className="mt-6 divide-y divide-s-line overflow-hidden rounded-[14px] border border-s-line bg-s-surface">
            {data.dishes.map((d) => (
              <li key={d.id} className="grid grid-cols-[64px_1fr] items-center gap-4 px-4 py-3.5 sm:grid-cols-[72px_1fr_auto]">
                <span className="font-dish tabular text-center text-[40px] leading-none text-s-accent">{d.expected}</span>
                <div className="min-w-0">
                  <p className="truncate text-[17px] font-medium">{d.name}</p>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-s-grid" aria-hidden="true">
                    <span className="block h-full rounded-full bg-s-data-2" style={{ width: `${(Math.min(d.soldToday, maxExpected) / maxExpected) * 100}%` }} />
                  </span>
                </div>
                <p className="tabular col-span-2 flex gap-4 text-[12px] text-s-ink-3 sm:col-span-1 sm:text-end">
                  <span>
                    {t("prepSoldToday")} <b className="font-medium text-s-ink-2">{d.soldToday}</b>
                  </span>
                  <span>
                    {t("prepMax")} <b className="font-medium text-s-ink-2">{d.max}</b>
                  </span>
                </p>
              </li>
            ))}
          </ul>

          {data.ingredients.length > 0 && (
            <section className="mt-8" aria-labelledby="ing-h">
              <h2 id="ing-h" className="s-label text-s-ink-3">
                {t("prepIngredients")}
              </h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {data.ingredients.map((i) => (
                  <li key={i.name} className="tabular rounded-full border border-s-line-strong bg-s-surface px-3 py-1.5 text-[13px]">
                    {i.name} <span className="text-s-ink-3">· {t("portions", { n: i.portions })}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="mt-8 text-[12px] text-s-ink-3">{t("prepNote")}</p>
        </>
      )}
    </div>
  );
}
