"use client";

import { LogoWordmark } from "@/components/shared/Logo";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdmin } from "@/components/admin/AdminShell";
import { QrSvg, tableQrUrl, shareUrlFor } from "@/components/admin/Qr";
import { qrKey } from "@/lib/qrCode";
import { Icon, SButton } from "@/components/staff/ui";
import type { StaffTable } from "@/components/staff/types";
import { useAdminT } from "@/lib/admin/i18n";

/** A4 sheet of table cards: restaurant, table number, QR, trilingual call to action. */
export default function PrintQrPage() {
  const { t } = useAdminT();
  const { restaurant } = useAdmin();
  const [tables, setTables] = useState<StaffTable[] | null>(null);
  const [qrBase, setQrBase] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/tables", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setTables(d?.tables ?? []);
        setQrBase(d?.qrBaseUrl ?? null);
        setSlug(d?.restaurantSlug ?? null);
      })
      .catch(() => setTables([]));
  }, []);

  const cards = [
    ...(tables ?? []).filter((tb) => tb.activation !== "off").map((tb) => ({ key: tb.id, label: `${t("table")} ${tb.number}`, big: tb.number, url: tableQrUrl(qrKey(tb), qrBase) })),
    ...(slug ? [{ key: "takeaway", label: t("takeaway"), big: "", url: shareUrlFor(slug, qrBase) }] : []),
  ];

  return (
    <div className="mx-auto max-w-[80rem]">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/table-manager" className="inline-flex min-h-11 items-center gap-2 text-[14px] text-s-ink-2 hover:text-s-ink">
          <Icon name="arrow_back" size={20} className="rtl:rotate-180" />
          {t("tables")}
        </Link>
        <SButton variant="primary" onClick={() => window.print()} disabled={!cards.length}>
          <Icon name="print" size={18} />
          {t("print")}
        </SButton>
      </div>

      <div className="qr-sheet grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-0">
        {cards.map((c) => (
          <article key={c.key} className="qr-card flex flex-col items-center rounded-[14px] border border-s-line bg-white px-6 pb-6 pt-7 text-center text-[#17130f]">
            <p translate="no" className="font-dish text-[24px] leading-tight">
              {restaurant?.name ?? ""}
            </p>
            {c.big ? (
              <p className="mt-1 text-[11px] uppercase tracking-[0.24em] text-[#6b6157]">{t("table")}</p>
            ) : (
              <p className="mt-1 text-[11px] uppercase tracking-[0.24em] text-[#6b6157]">{t("takeaway")}</p>
            )}
            {c.big && <p className="font-dish tabular text-[56px] leading-none">{c.big}</p>}
            <QrSvg value={c.url} size={200} className="mt-4" />
            <p className="mt-4 text-[13px] leading-relaxed">
              Scannez pour commander
              <br />
              Scan to order
              <br />
              <span lang="ar">امسح للطلب</span>
            </p>
            <LogoWordmark height={16} className="mx-auto mt-4 text-[#17130f] opacity-80" />
          </article>
        ))}
      </div>

      <style>{`
        @media print {
          @page { size: A4; margin: 0; }
          html, body, .staff { background: #fff !important; }
          .qr-sheet { display: grid !important; grid-template-columns: 1fr 1fr !important; padding: 10mm; }
          .qr-card { border: 1px dashed #c9c2b8 !important; border-radius: 0 !important; break-inside: avoid; height: 135mm; justify-content: center; }
        }
      `}</style>
    </div>
  );
}
