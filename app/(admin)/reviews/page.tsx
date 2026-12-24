"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/admin/AdminShell";
import { Empty, Icon, Tabs } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";

type Filter = "all" | "low";
interface Review {
  id: string;
  rating: number;
  comment: string | null;
  handled: boolean;
  createdAt: string;
  table: string | null;
  takeaway: boolean;
  ref: string | null;
  total: number | null;
  items: string[];
}
interface Data {
  summary: { count: number; avg: number | null; dist: number[]; todo: number };
  reviews: Review[];
}

const Stars = ({ n, size = 18 }: { n: number; size?: number }) => (
  <span className="inline-flex text-s-busy" aria-label={`${n}/5`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <Icon key={i} name="star" size={size} fill={i <= n} className={i <= n ? "" : "opacity-30"} />
    ))}
  </span>
);

/** Review inbox: what guests said after their meal (read-only feedback). */
export default function ReviewsPage() {
  const { t, price, date, num } = useAdminT();
  const [filter, setFilter] = useState<Filter>("all");
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/reviews${filter === "all" ? "" : `?filter=${filter}`}`, { cache: "no-store" });
      if (!r.ok) throw new Error();
      setData(await r.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [filter]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const max = Math.max(1, ...(data?.summary.dist ?? [0]));

  return (
    <div className="mx-auto max-w-[56rem]">
      <PageHeader
        title={t("reviewsTitle")}
        sub={data ? t("reviewsSub", { n: data.summary.count }) : undefined}
        actions={
          <Tabs<Filter>
            label={t("reviewsTitle")}
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: t("revAll") },
              { value: "low", label: t("revLow") },
            ]}
          />
        }
      />

      {failed ? (
        <Empty icon="cloud_off" title={t("failed")} />
      ) : !data ? (
        <div className="h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : (
        <>
          {data.summary.count > 0 && (
            <Card>
              <div className="grid gap-6 p-5 sm:grid-cols-[160px_1fr] sm:items-center">
                <div className="text-center sm:text-start">
                  <p className="font-dish tabular text-[56px] leading-none">{data.summary.avg?.toFixed(1)}</p>
                  <div className="mt-2 flex justify-center sm:justify-start">
                    <Stars n={Math.round(data.summary.avg ?? 0)} size={20} />
                  </div>
                  <p className="mt-1 text-[12px] text-s-ink-3">{t("reviewsAvg")}</p>
                </div>
                <ul className="flex flex-col gap-1.5" aria-label={t("reviewsAvg")}>
                  {[5, 4, 3, 2, 1].map((s) => (
                    <li key={s} className="grid grid-cols-[28px_1fr_32px] items-center gap-3 text-[13px]">
                      <span className="tabular text-s-ink-2">{s}★</span>
                      <span className="h-2 overflow-hidden rounded-full bg-s-grid">
                        <span className="block h-full rounded-full bg-s-data-1" style={{ width: `${(data.summary.dist[s - 1] / max) * 100}%` }} />
                      </span>
                      <span className="tabular text-end text-s-ink-3">{num(data.summary.dist[s - 1])}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          )}

          {data.reviews.length === 0 ? (
            <div className="mt-6">
              <Empty icon="reviews" title={t("revNone")} body={t("revNoneBody")} />
            </div>
          ) : (
            <ul className="mt-6 flex flex-col gap-3">
              {data.reviews.map((r) => (
                <li key={r.id} className={`rounded-[14px] border bg-s-surface p-5 ${r.rating <= 3 ? "border-s-danger/40" : "border-s-line"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Stars n={r.rating} />
                    <span className="tabular text-[12px] text-s-ink-3">{date(r.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                  {r.comment ? <p className="mt-3 text-[15px] leading-relaxed text-pretty">“{r.comment}”</p> : <p className="mt-3 text-[14px] italic text-s-ink-3">{t("revNoComment")}</p>}
                  <p className="mt-4 text-[12px] text-s-ink-3">
                    {r.takeaway ? t("takeaway") : r.table ? `${t("table")} ${r.table}` : ""}
                    {r.ref && ` · #${r.ref}`}
                    {r.total !== null && ` · ${price(r.total)}`}
                    {r.items.length > 0 && <span className="mt-0.5 block">{r.items.join(", ")}</span>}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
