"use client";

import ThemeToggle from "@/components/shared/ThemeToggle";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useGuestLang, formatPrice } from "@/lib/guest/i18n";

interface Bill {
  id: string;
  number: number;
  tableLabel: string | null;
  subtotal: number;
  discount: number;
  discountKind: string | null;
  discountValue: number | null;
  discountReason: string | null;
  total: number;
  staffName: string;
  createdAt: string;
  payments: { method: string; amount: number }[];
  items: { name: string; qty: number; price: number; notes?: string | null }[];
}
interface Data {
  bill: Bill;
  restaurant: { name: string; address: string | null; phone: string | null; vatRate: number };
}

const L = {
  fr: { no: "Ticket n°", table: "Table", takeaway: "À emporter", date: "Date", by: "Servi par", subtotal: "Sous-total", discount: "Remise", total: "Total", cash: "Espèces", card: "Carte", other: "Autre", paid: "Payé", vat: "dont TVA", print: "Imprimer", close: "Fermer", thanks: "Merci de votre visite", err: "Ticket introuvable. Connectez-vous pour l'imprimer." },
  en: { no: "Receipt no.", table: "Table", takeaway: "Takeaway", date: "Date", by: "Served by", subtotal: "Subtotal", discount: "Discount", total: "Total", cash: "Cash", card: "Card", other: "Other", paid: "Paid", vat: "incl. VAT", print: "Print", close: "Close", thanks: "Thank you for your visit", err: "Receipt not found. Sign in to print it." },
  ar: { no: "وصل رقم", table: "طاولة", takeaway: "طلب خارجي", date: "التاريخ", by: "خدمك", subtotal: "المجموع الجزئي", discount: "تخفيض", total: "المجموع", cash: "نقدًا", card: "بطاقة", other: "أخرى", paid: "المدفوع", vat: "منها ضريبة", print: "طباعة", close: "إغلاق", thanks: "شكرًا لزيارتكم", err: "الوصل غير موجود. سجّل الدخول لطباعته." },
} as const;

/** The receipt of one bill (staff only: the data comes from the till API). Opens ready to print on an 80 mm roll or A4. */
export default function BillReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { lang, dir } = useGuestLang();
  const t = L[(["fr", "en", "ar"].includes(lang) ? lang : "fr") as "fr" | "en" | "ar"];
  const [data, setData] = useState<Data | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    fetch(`/api/caisse/bills/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        setData(d);
        setState("ready");
        if (window.opener) setTimeout(() => window.print(), 500); // opened from the till: print straight away
      })
      .catch(() => setState("error"));
  }, [id]);

  if (state !== "ready" || !data) {
    return (
      <div dir={dir} className="guest grid min-h-screen place-items-center px-6 text-center">
        <p className="text-[15px] text-g-ink-2">{state === "loading" ? "…" : t.err}</p>
      </div>
    );
  }
  const { bill, restaurant } = data;
  const vat = restaurant.vatRate > 0 ? Math.round(bill.total - bill.total / (1 + restaurant.vatRate / 100)) : 0;
  const when = new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-DZ", { dateStyle: "medium", timeStyle: "short", hourCycle: lang === "en" ? "h12" : "h23", numberingSystem: "latn" }).format(new Date(bill.createdAt));
  const m = (k: string) => (k === "card" ? t.card : k === "other" ? t.other : t.cash);

  return (
    <div dir={dir} className="guest receipt-page px-4 py-6 print:bg-white print:p-0">
      <div className="mx-auto flex max-w-[360px] items-center justify-between pb-4 print:hidden">
        <button type="button" onClick={() => (window.opener ? window.close() : history.back())} className="min-h-11 rounded-full px-4 text-[15px] font-semibold hover:bg-g-sunken">
          {t.close}
        </button>
        <ThemeToggle className="grid h-11 w-11 place-items-center rounded-full hover:bg-g-sunken" />
        <button type="button" onClick={() => window.print()} className="min-h-11 rounded-full bg-g-ink px-5 text-[15px] font-semibold text-g-bg hover:opacity-90">
          {t.print}
        </button>
      </div>

      <article className="receipt mx-auto max-w-[360px] rounded-[20px] bg-white px-6 py-7 text-[#1b1410] shadow-g-card print:max-w-none print:rounded-none print:px-0 print:py-2 print:shadow-none">
        <header className="text-center">
          <h1 translate="no" className="font-dish text-[24px] font-semibold leading-tight">
            {restaurant.name}
          </h1>
          {restaurant.address && <p className="mt-1 text-[13px] text-[#6b5d50]">{restaurant.address}</p>}
          {restaurant.phone && <p className="tabular text-[13px] text-[#6b5d50]">{restaurant.phone}</p>}
        </header>

        <dl className="tabular mt-5 grid grid-cols-2 gap-y-1 border-y border-dashed border-[#d9cdbf] py-3 text-[13px]">
          <dt className="text-[#6b5d50]">{t.no}</dt>
          <dd className="text-end font-semibold">{bill.number}</dd>
          <dt className="text-[#6b5d50]">{t.date}</dt>
          <dd className="text-end">{when}</dd>
          <dt className="text-[#6b5d50]">{bill.tableLabel ? t.table : "·"}</dt>
          <dd className="text-end">{bill.tableLabel ?? t.takeaway}</dd>
          <dt className="text-[#6b5d50]">{t.by}</dt>
          <dd className="text-end">{bill.staffName}</dd>
        </dl>

        <ul className="mt-4 flex flex-col gap-2.5 text-[14px]">
          {bill.items.map((it, i) => (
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

        <div className="mt-5 border-t border-dashed border-[#d9cdbf] pt-3 text-[14px]">
          {bill.discount > 0 && (
            <>
              <div className="flex justify-between">
                <span>{t.subtotal}</span>
                <span className="tabular">{formatPrice(bill.subtotal, lang)}</span>
              </div>
              <div className="flex justify-between">
                <span>
                  {t.discount}
                  {bill.discountKind === "percent" && bill.discountValue ? ` (${bill.discountValue}%)` : ""}
                </span>
                <span className="tabular">− {formatPrice(bill.discount, lang)}</span>
              </div>
            </>
          )}
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-[16px] font-semibold">{t.total}</span>
            <span className="tabular font-dish text-[24px] font-semibold">{formatPrice(bill.total, lang)}</span>
          </div>
          {vat > 0 && (
            <p className="tabular mt-1 text-end text-[12px] text-[#6b5d50]">
              {t.vat} ({restaurant.vatRate}%) {formatPrice(vat, lang)}
            </p>
          )}
          {bill.payments.length > 0 && (
            <ul className="tabular mt-3 text-[13px] text-[#6b5d50]">
              {bill.payments.map((p, i) => (
                <li key={i} className="flex justify-between">
                  <span>
                    {t.paid} · {m(p.method)}
                  </span>
                  <span>{formatPrice(p.amount, lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <footer className="mt-6 text-center">
          <p className="font-dish text-[16px] italic">{t.thanks}</p>
          <p translate="no" className="mt-3 text-[11px] uppercase tracking-[0.12em] text-[#9a8b7c]">
            Naklo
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
