"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/AdminShell";
import { Empty, Icon, SButton, Tabs } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { auditLabel, roleLabel } from "@/lib/admin/audit-labels";

interface Entry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string | null;
  createdAt: string;
}
type Kind = "all" | "order" | "cash" | "settings" | "access";

const PAGE = 15;
const ICON: Record<string, string> = { order: "receipt_long", cash: "point_of_sale", settings: "tune", access: "key", promo: "sell", subscription: "workspace_premium", invoice: "request_quote", table: "table_restaurant", customer: "person_remove" };

/** Who cancelled what, who took which payment, who changed prices and codes. Read-only by design. */
export default function AuditPage() {
  const { t, date, time, lang } = useAdminT();
  const [kind, setKind] = useState<Kind>("all");
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [kind]);

  useEffect(() => {
    setRows(null);
    const p = new URLSearchParams({ take: String(PAGE), skip: String(page * PAGE) });
    if (kind !== "all") p.set("kind", kind);
    fetch(`/api/admin/audit?${p}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { entries: [], total: 0 }))
      .then((d) => {
        setRows(d.entries ?? []);
        setTotal(d.total ?? 0);
      })
      .catch(() => setRows([]));
  }, [kind, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <div className="mx-auto max-w-[64rem]">
      <PageHeader title={t("auditNav")} sub={t("auditSub")} />
      <Tabs<Kind>
        label={t("auditNav")}
        value={kind}
        onChange={setKind}
        options={[
          { value: "all", label: t("auditAll") },
          { value: "order", label: t("auditOrders") },
          { value: "cash", label: t("auditCash") },
          { value: "settings", label: t("auditSettings") },
          { value: "access", label: t("auditAccess") },
        ]}
      />
      <div className="mt-5">
        {rows === null ? (
          <div className="h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
        ) : rows.length === 0 ? (
          <Empty icon="fact_check" title={t("auditEmpty")} body={t("auditEmptyBody")} />
        ) : (
          <>
            <ul className="divide-y divide-s-line rounded-[16px] border border-s-line bg-s-surface">
              {rows.map((e) => (
                <li key={e.id} className="flex items-start gap-3 px-4 sm:gap-4 sm:px-5 py-3.5">
                  <Icon name={ICON[e.action.split(".")[0]] ?? "history"} size={20} className="mt-0.5 shrink-0 text-s-ink-3" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px]">
                      <span className="font-medium">{e.actorName}</span> <span className="text-s-ink-3">({roleLabel(e.actorRole, lang)})</span> · <span className="text-s-accent">{auditLabel(e.action, lang)}</span>
                    </p>
                    {e.detail && <p className="mt-0.5 break-words text-[13px] text-s-ink-2">{e.detail}</p>}
                    <p className="tabular mt-1 text-[12px] text-s-ink-3 sm:hidden">
                      {date(e.createdAt, { day: "numeric", month: "short" })} {time(e.createdAt)}
                    </p>
                  </div>
                  <span className="tabular hidden shrink-0 text-[12px] text-s-ink-3 sm:inline">
                    {date(e.createdAt, { day: "numeric", month: "short" })} {time(e.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <SButton size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  <Icon name="chevron_left" size={16} className="rtl:rotate-180" />
                  {t("cancel")}
                </SButton>
                <span className="tabular text-[13px] text-s-ink-3">
                  {page + 1} / {totalPages}
                </span>
                <SButton size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  {lang === "ar" ? "التالي" : lang === "en" ? "Next" : "Suivant"}
                  <Icon name="chevron_right" size={16} className="rtl:rotate-180" />
                </SButton>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
