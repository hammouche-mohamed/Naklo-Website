"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card } from "@/components/admin/AdminShell";
import { Icon } from "@/components/staff/ui";
import { useAdminT, type AdminKey } from "@/lib/admin/i18n";

interface Step {
  key: string;
  done: boolean;
  n: number;
  of: number;
  href: string;
  core: boolean;
}
const LABEL: Record<string, [AdminKey, AdminKey]> = {
  address: ["onbAddress", "onbAddressHint"],
  logo: ["onbLogo", "onbLogoHint"],
  categories: ["onbCats", "onbCatsHint"],
  dishes: ["onbDishes", "onbDishesHint"],
  photos: ["onbPhotos", "onbPhotosHint"],
  tables: ["onbTables", "onbTablesHint"],
  team: ["onbTeam", "onbTeamHint"],
  order: ["onbOrder", "onbOrderHint"],
};
const HIDE_KEY = "naklo_onboarding_hidden";

/** "Get started" checklist on the owner's dashboard: it disappears by itself once the essentials are done. */
export default function OnboardingCard() {
  const { t } = useAdminT();
  const [data, setData] = useState<{ steps: Step[]; done: number; total: number; coreDone: boolean } | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(HIDE_KEY) === "1");
    } catch {}
    fetch("/api/admin/onboarding", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => {});
  }, []);

  // disappears automatically once every step is done; hiding only collapses it so it can be expanded again
  if (!data || (data.coreDone && data.done === data.total)) return null;
  const pct = Math.round((data.done / data.total) * 100);
  const next = data.steps.find((s) => !s.done);
  const toggle = () => {
    setHidden((prev) => {
      const nextHidden = !prev;
      try {
        localStorage.setItem(HIDE_KEY, nextHidden ? "1" : "0");
      } catch {}
      return nextHidden;
    });
  };

  return (
    <Card className="mb-6 overflow-hidden">
      <div className={`flex flex-wrap items-center gap-4 px-5 py-4 ${hidden ? "" : "border-b border-s-line"}`}>
        <div className="min-w-0 basis-full sm:basis-0 sm:grow">
          <h2 className="font-dish text-[28px] leading-none">{t("onbTitle")}</h2>
          <p className="mt-1.5 text-[13px] text-s-ink-3">{t("onbSub", { done: data.done, total: data.total })}</p>
        </div>
        <div className="h-2 flex-1 overflow-hidden sm:w-40 sm:flex-none rounded-full bg-s-grid" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("onbTitle")}>
          <div className="h-full rounded-full bg-s-accent transition-[width] duration-700" style={{ width: `${pct}%` }} />
        </div>
        <button
          type="button"
          aria-expanded={!hidden}
          onClick={toggle}
          className="-my-2 inline-flex min-h-10 items-center gap-1 px-2 text-[13px] text-s-ink-3 hover:text-s-ink"
        >
          {t(hidden ? "onbShow" : "onbHide")}
          <Icon name={hidden ? "expand_more" : "expand_less"} size={18} />
        </button>
      </div>
      {!hidden && (
        <ol className="divide-y divide-s-line">
          {data.steps.map((s, i) => (
            <li key={s.key}>
              <Link href={s.href} className="flex items-center gap-4 px-5 py-3.5 hover:bg-s-hover">
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px] ${s.done ? "border-s-free bg-s-free text-white" : s === next ? "border-s-accent text-s-accent" : "border-s-line text-s-ink-3"}`}>
                  {s.done ? <Icon name="check" size={16} weight={500} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] ${s.done ? "text-s-ink-3 line-through" : "font-medium"}`}>{t(LABEL[s.key][0])}</span>
                  {!s.done && <span className="block text-[12px] text-s-ink-3">{t(LABEL[s.key][1])}</span>}
                </span>
                {!s.done && s.of > 1 && (
                  <span className="tabular shrink-0 text-[12px] text-s-ink-3">
                    {s.n}/{s.of}
                  </span>
                )}
                {!s.done && s === next && <span className="shrink-0 rounded-full bg-s-accent px-3 py-1 text-[12px] font-medium text-s-on-accent">{t("onbNext")}</span>}
                <Icon name="chevron_right" size={18} className="shrink-0 text-s-ink-3 rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
