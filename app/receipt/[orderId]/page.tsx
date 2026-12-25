"use client";

import ThemeToggle from "@/components/shared/ThemeToggle";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Icon } from "@/components/guest/ui";
import { useGuestLang, formatPrice } from "@/lib/guest/i18n";

interface OrderDetails {
  id: string;
  status?: string;
  total: number;
  createdAt: string;
  orderType?: string;
  paidAt?: string | null;
  specialInstructions?: string | null;
  table?: { number: string } | null;
  restaurant?: {
    name: string;
    address?: string | null;
    phone?: string | null;
    settings?: { vatRate: number } | null;
  } | null;
  items: { name: string; qty: number; price: number; notes?: string | null }[];
}

export default function ReceiptPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const router = useRouter();
  const { lang, t, dir } = useGuestLang();
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (!orderId) return;
    fetch(`/api/orders/${orderId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        setOrder(d.order);
        setState("ready");
        // Staff open receipts in a new tab from POS/Admin  -  print straight away there
        if (window.opener) setTimeout(() => window.print(), 500);
      })
      .catch(() => setState("error"));
  }, [orderId]);

  if (state === "loading") {
    return (
      <div dir={dir} className="guest grid place-items-center" aria-busy="true">
        <p className="text-[15px] text-g-ink-2">{t("loading")}</p>
      </div>
    );
  }

  if (state === "error" || !order) {
    return (
      <div dir={dir} className="guest grid place-items-center px-6 text-center">
        <div>
          <h1 className="font-dish text-[24px] font-semibold">{t("orderNotFound")}</h1>
          <p className="mt-1.5 text-[15px] text-g-ink-2">{t("orderNotFoundBody")}</p>
          <button
            type="button"
            onClick={() => router.back()}
            className="mt-6 inline-flex min-h-12 items-center rounded-2xl bg-g-brand px-6 font-semibold text-g-on-brand hover:bg-g-brand-press"
          >
            {t("back")}
          </button>
        </div>
      </div>
    );
  }

  if (order.status === "cancelled") {
    return (
      <div dir={dir} className="guest grid min-h-dvh place-items-center px-6 text-center">
        <div className="max-w-[22rem]">
          <h1 className="font-dish text-[28px] leading-tight">{t("statusCancelled")}</h1>
          <p className="mt-2 text-[15px] font-light text-g-ink-2">
            {lang === "ar"
              ? "لا يوجد إيصال للطلبات الملغاة."
              : lang === "en"
                ? "Cancelled orders do not have a receipt."
                : "Les commandes annulées n’ont pas de reçu."}
          </p>
          <button
            type="button"
            onClick={() => router.back()}
            className="mt-6 inline-flex min-h-12 items-center rounded-full bg-g-ink px-7 text-[15px] font-medium text-g-on-ink hover:opacity-90"
          >
            {t("back")}
          </button>
        </div>
      </div>
    );
  }

  const vatRate = order.restaurant?.settings?.vatRate ?? 0;
  // Menu prices are tax-inclusive: show the VAT contained in the total
  const vat = vatRate > 0 ? Math.round(order.total - order.total / (1 + vatRate / 100)) : 0;
  const date = new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-DZ", {
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: lang === "en" ? "h12" : "h23",
    numberingSystem: "latn",
  }).format(new Date(order.createdAt));
  const ref = order.id.slice(-6).toUpperCase();

  return (
    <div dir={dir} className="guest receipt-page px-4 py-6 print:bg-white print:p-0">
      <div className="mx-auto flex max-w-[360px] items-center justify-between pb-4 print:hidden">
        <button
          type="button"
          onClick={() => (window.opener ? window.close() : router.back())}
          className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold hover:bg-g-sunken"
        >
          <Icon name={dir === "rtl" ? "arrow_forward" : "arrow_back"} size={20} />
          {t("back")}
        </button>
        <ThemeToggle className="grid h-11 w-11 place-items-center rounded-full hover:bg-g-sunken" />
        <button
          type="button"
          onClick={() => window.print()}
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-g-ink px-4 text-[15px] font-semibold text-g-bg hover:opacity-90"
        >
          <Icon name="print" size={20} />
          {t("print")}
        </button>
      </div>

      <article className="receipt mx-auto max-w-[360px] rounded-[20px] bg-white px-6 py-7 text-[#1b1410] shadow-g-card print:max-w-none print:rounded-none print:px-0 print:py-2 print:shadow-none">
        <header className="text-center">
          <h1 translate="no" className="font-dish text-[24px] font-semibold leading-tight">
            {order.restaurant?.name ?? " - "}
          </h1>
          {order.restaurant?.address && <p className="mt-1 text-[13px] text-[#6b5d50]">{order.restaurant.address}</p>}
          {order.restaurant?.phone && <p className="tabular text-[13px] text-[#6b5d50]">{order.restaurant.phone}</p>}
        </header>

        <dl className="tabular mt-5 grid grid-cols-2 gap-y-1 border-y border-dashed border-[#d9cdbf] py-3 text-[13px]">
          <dt className="text-[#6b5d50]">{t("orderRef")}</dt>
          <dd className="text-end font-semibold">#{ref}</dd>
          <dt className="text-[#6b5d50]">{t("date")}</dt>
          <dd className="text-end">{date}</dd>
          <dt className="text-[#6b5d50]">{order.table ? t("table") : t("orderType")}</dt>
          <dd className="text-end">{order.table ? order.table.number : t("takeaway")}</dd>
        </dl>

        <ul className="mt-4 flex flex-col gap-2.5 text-[14px]">
          {order.items.map((it, i) => (
            <li key={i}>
              <div className="flex justify-between gap-3">
                <span className="min-w-0">
                  <span className="tabular me-2 font-semibold">{it.qty}×</span>
                  {it.name}
                </span>
                <span className="tabular shrink-0">{formatPrice(it.price * it.qty, lang)}</span>
              </div>
              {it.notes && <p className="ms-7 text-[12px] text-[#6b5d50]">{it.notes}</p>}
            </li>
          ))}
        </ul>

        <div className="mt-5 border-t border-dashed border-[#d9cdbf] pt-3">
          <div className="flex items-baseline justify-between">
            <span className="text-[16px] font-semibold">{t("total")}</span>
            <span className="tabular font-dish text-[24px] font-semibold">{formatPrice(order.total, lang)}</span>
          </div>
        </div>

        <footer className="mt-6 text-center">
          <p className="font-dish text-[16px] italic">{t("thanks")}</p>
          <p translate="no" className="mt-3 text-[11px] uppercase tracking-[0.12em] text-[#9a8b7c]">
            {t("poweredBy")}
          </p>
        </footer>
      </article>

      <style>{`
        @media print {
          @page { margin: 0; size: 80mm auto; }
          html, body { background: #fff !important; }
          .receipt-page { min-height: 0 !important; }
          .receipt { width: 72mm; margin: 0 auto; font-size: 12px; }
        }
      `}</style>
    </div>
  );
}
