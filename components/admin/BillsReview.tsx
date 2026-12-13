"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/admin/AdminShell";
import { Empty, Icon, SButton } from "@/components/staff/ui";
import { useStaffT } from "@/lib/staff/i18n";

interface Bill {
  id: string;
  number: number;
  tableLabel: string | null;
  subtotal: number;
  total: number;
  discount: number;
  discountKind: string | null;
  discountValue: number | null;
  discountReason: string | null;
  approvedBy: string | null;
  staffName: string;
  staffRole: string;
  createdAt: string;
  payments: { method: string; amount: number }[];
}

const TXT = {
  fr: { title: "Encaissements : qui a encaissé, remises, tickets", days: ["Aujourd'hui", "7 jours", "30 jours"], onlyDisc: "Seulement les remises", people: "Par personne", name: "Nom", bills: "Tickets", total: "Total", cash: "Espèces", card: "Carte", other: "Autre", disc: "Remises", none: "Aucun encaissement sur cette période.", table: "Table", takeaway: "À emporter", approved: "validée par {n}", reprint: "Ticket", role: { CASHIER: "Caissier", WAITER: "Serveur", OWNER: "Propriétaire" }, note: "Naklo ne voit pas l'argent : ces chiffres sont ce que le personnel a enregistré. Comparez la carte avec le ticket de fin de journée de votre terminal." },
  en: { title: "Payments: who took them, discounts, receipts", days: ["Today", "7 days", "30 days"], onlyDisc: "Discounts only", people: "By person", name: "Name", bills: "Receipts", total: "Total", cash: "Cash", card: "Card", other: "Other", disc: "Discounts", none: "No payment in this period.", table: "Table", takeaway: "Takeaway", approved: "approved by {n}", reprint: "Receipt", role: { CASHIER: "Cashier", WAITER: "Waiter", OWNER: "Owner" }, note: "Naklo does not see the money: these figures are what the staff recorded. Compare the card total with your terminal's end-of-day slip." },
  ar: { title: "التحصيل: من حصّل، التخفيضات، الوصولات", days: ["اليوم", "7 أيام", "30 يومًا"], onlyDisc: "التخفيضات فقط", people: "حسب الشخص", name: "الاسم", bills: "الوصولات", total: "المجموع", cash: "نقدًا", card: "بطاقة", other: "أخرى", disc: "التخفيضات", none: "لا تحصيل في هذه الفترة.", table: "طاولة", takeaway: "طلب خارجي", approved: "وافق عليها {n}", reprint: "وصل", role: { CASHIER: "أمين صندوق", WAITER: "نادل", OWNER: "المالك" }, note: "لا ترى Naklo المال: هذه الأرقام هي ما سجّله الفريق. قارن مجموع البطاقة بوصل نهاية اليوم من جهازك." },
} as const;

/** Owner: who took payments, what discounts were given and why, and every receipt (reprintable). */
export default function BillsReview() {
  const { lang, price, time } = useStaffT();
  const x = TXT[lang];
  const [period, setPeriod] = useState(0);
  const [onlyDisc, setOnlyDisc] = useState(false);
  const [bills, setBills] = useState<Bill[] | null>(null);

  useEffect(() => {
    const days = [1, 7, 30][period];
    setBills(null);
    fetch(`/api/caisse/bills?days=${days}${onlyDisc ? "&discounts=1" : ""}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { bills: [] }))
      .then((d) => setBills(d.bills ?? []))
      .catch(() => setBills([]));
  }, [period, onlyDisc]);

  const people = useMemo(() => {
    const m = new Map<string, { name: string; role: string; bills: number; total: number; cash: number; card: number; other: number; disc: number }>();
    for (const b of bills ?? []) {
      const r = m.get(b.staffName) ?? { name: b.staffName, role: b.staffRole, bills: 0, total: 0, cash: 0, card: 0, other: 0, disc: 0 };
      r.bills++;
      r.total += b.total;
      r.disc += b.discount;
      for (const p of b.payments) r[p.method === "card" ? "card" : p.method === "other" ? "other" : "cash"] += p.amount;
      m.set(b.staffName, r);
    }
    return [...m.values()].sort((a, b) => b.total - a.total);
  }, [bills]);

  const when = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-DZ", { day: "numeric", month: "short", numberingSystem: "latn" }).format(new Date(iso)) + " " + time(iso);

  return (
    <Card title={x.title}>
      <div className="flex flex-wrap items-center gap-3 border-b border-s-line px-5 py-3">
        <div className="flex flex-wrap gap-1.5" role="group">
          {x.days.map((d, i) => (
            <button key={d} type="button" onClick={() => setPeriod(i)} aria-pressed={period === i} className={`min-h-9 whitespace-nowrap rounded-full border px-3.5 text-[13px] ${period === i ? "border-s-accent bg-s-accent-soft font-medium" : "border-s-line"}`}>
              {d}
            </button>
          ))}
        </div>
        <label className="ms-auto flex items-center gap-2 text-[13px] text-s-ink-2">
          <input type="checkbox" checked={onlyDisc} onChange={(e) => setOnlyDisc(e.target.checked)} className="h-4 w-4" />
          {x.onlyDisc}
        </label>
      </div>
      <p className="px-5 pt-3 text-[12px] text-s-ink-3">{x.note}</p>

      {bills === null ? (
        <div className="m-5 h-24 animate-pulse rounded-[12px] bg-s-raised" aria-busy="true" />
      ) : bills.length === 0 ? (
        <div className="p-5">
          <Empty icon="receipt_long" title={x.none} />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto px-5 pt-4">
            <table className="w-full min-w-[34rem] text-[13px]">
              <caption className="s-label pb-2 text-start text-s-ink-3">{x.people}</caption>
              <thead>
                <tr className="text-start text-s-ink-3">
                  {[x.name, x.bills, x.total, x.cash, x.card, x.other, x.disc].map((h, i) => (
                    <th key={h} className={`pb-1.5 font-normal ${i === 0 ? "text-start" : "text-end"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular">
                {people.map((p) => (
                  <tr key={p.name} className="border-t border-s-line">
                    <td className="py-2">
                      {p.name} <span className="text-[11px] text-s-ink-3">{x.role[p.role as keyof typeof x.role] ?? p.role}</span>
                    </td>
                    <td className="text-end">{p.bills}</td>
                    <td className="text-end font-medium">{price(p.total)}</td>
                    <td className="text-end">{price(p.cash)}</td>
                    <td className="text-end">{price(p.card)}</td>
                    <td className="text-end">{price(p.other)}</td>
                    <td className={`text-end ${p.disc > 0 ? "text-s-accent" : ""}`}>{p.disc > 0 ? `− ${price(p.disc)}` : " - "}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-4 divide-y divide-s-line border-t border-s-line">
            {bills.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[13px]">
                <span className="font-dish tabular w-12 text-[22px] leading-none">#{b.number}</span>
                <div className="min-w-0 flex-1">
                  <p>
                    {b.tableLabel ? `${x.table} ${b.tableLabel}` : x.takeaway} · <span className="tabular font-medium">{price(b.total)}</span> · {b.staffName}
                  </p>
                  <p className="tabular text-[12px] text-s-ink-3">
                    {when(b.createdAt)} · {b.payments.map((p) => `${p.method === "card" ? x.card : p.method === "other" ? x.other : x.cash} ${price(p.amount)}`).join(" + ") || " - "}
                  </p>
                  {b.discount > 0 && (
                    <p className="text-[12px] text-s-accent">
                      {x.disc} − {price(b.discount)}
                      {b.discountKind === "percent" && b.discountValue ? ` (${b.discountValue}%)` : ""} · {b.discountReason}
                      {b.approvedBy ? ` · ${x.approved.replace("{n}", b.approvedBy)}` : ""}
                    </p>
                  )}
                </div>
                <SButton size="sm" onClick={() => window.open(`/receipt/bill/${b.id}`, "_blank")}>
                  <Icon name="print" size={16} />
                  {x.reprint}
                </SButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
