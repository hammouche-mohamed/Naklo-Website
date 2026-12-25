"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/admin/AdminShell";
import { StatTile } from "@/components/admin/charts";
import { Empty, Icon, SButton } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm } from "@/lib/confirm";

interface StaffInfo {
  id: string;
  name: string;
  role: "WAITER" | "CASHIER";
  active: boolean;
  code: string;
  createdAt: string;
}
interface MonthRow {
  month: string;
  taken?: number;
  served?: number;
  paid?: number;
  revenue?: number;
  count?: number;
  total?: number;
  discounts?: number;
}
interface OrderRow {
  id: string;
  status: string;
  total: number;
  table: string | null;
  orderType: string;
  createdAt: string;
  took: boolean;
  served: boolean;
  paid: boolean;
}
interface BillRow {
  id: string;
  number: number;
  tableLabel: string | null;
  total: number;
  discount: number;
  createdAt: string;
}

const trackKey = (id: string) => `naklo_waiter_track_since_${id}`;

const TXT = {
  fr: {
    back: "Équipe",
    allMonths: "Tous les mois",
    dayFilter: "Jour",
    clearDay: "Effacer",
    monthly: "Suivi par mois",
    newTrack: "Nouveau suivi",
    keepHistory: "Garder tout l’historique",
    newTrackQ: "Démarrer un nouveau suivi ?",
    newTrackBody: "Les statistiques repartiront à zéro à partir de maintenant. Les anciennes commandes restent enregistrées.",
    trackingSince: "Suivi depuis le",
    taken: "Commandes prises",
    revenue: "Chiffre d’affaires",
    served: "Commandes servies",
    avgServe: "Temps moyen service",
    bills: "Tickets",
    discounts: "Remises",
    activity: "Activité",
    empty: "Aucune activité sur cette période.",
    took: "Prise",
    srv: "Servie",
    pay: "Encaissée",
    month: "Mois",
  },
  en: {
    back: "Team",
    allMonths: "All months",
    dayFilter: "Day",
    clearDay: "Clear",
    monthly: "Monthly tracking",
    newTrack: "Start new track",
    keepHistory: "Keep all history",
    newTrackQ: "Start a new tracking period?",
    newTrackBody: "Stats will restart from now on. Past orders remain safely saved.",
    trackingSince: "Tracking since",
    taken: "Orders taken",
    revenue: "Revenue",
    served: "Orders served",
    avgServe: "Avg serve time",
    bills: "Receipts",
    discounts: "Discounts",
    activity: "Activity",
    empty: "No activity in this period.",
    took: "Taken",
    srv: "Served",
    pay: "Paid",
    month: "Month",
  },
  ar: {
    back: "الفريق",
    allMonths: "كل الأشهر",
    dayFilter: "اليوم",
    clearDay: "مسح",
    monthly: "التتبع الشهري",
    newTrack: "بدء تتبع جديد",
    keepHistory: "الاحتفاظ بكل السجل",
    newTrackQ: "بدء فترة تتبع جديدة؟",
    newTrackBody: "ستبدأ الإحصائيات من الصفر ابتداءً من الآن. الطلبات السابقة تبقى محفوظة.",
    trackingSince: "التتبع منذ",
    taken: "طلبات مأخوذة",
    revenue: "الإيرادات",
    served: "طلبات مقدّمة",
    avgServe: "متوسط وقت التقديم",
    bills: "الوصولات",
    discounts: "التخفيضات",
    activity: "النشاط",
    empty: "لا يوجد نشاط في هذه الفترة.",
    took: "أُخذ",
    srv: "قُدّم",
    pay: "تحصيل",
    month: "الشهر",
  },
} as const;

export default function StaffProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { lang, t, price, date, time, num } = useAdminT();
  const x = TXT[(["fr", "en", "ar"].includes(lang) ? lang : "fr") as "fr" | "en" | "ar"];
  const confirm = useConfirm();

  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [since, setSince] = useState<string>("");
  const [staff, setStaff] = useState<StaffInfo | null>(null);
  const [months, setMonths] = useState<MonthRow[]>([]);
  const [summary, setSummary] = useState<Record<string, number | null>>({});
  const [rows, setRows] = useState<(OrderRow | BillRow)[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    try {
      setSince(localStorage.getItem(trackKey(id)) ?? "");
    } catch {}
  }, [id]);

  const load = useCallback(async () => {
    setLoading(true);
    const p = new URLSearchParams();
    if (month && !day) p.set("month", month);
    if (day) p.set("day", day);
    if (since) p.set("since", since);
    try {
      const r = await fetch(`/api/admin/waiters/${encodeURIComponent(id)}?${p}`, { cache: "no-store" });
      if (!r.ok) {
        setMissing(true);
        return;
      }
      const d = await r.json();
      setStaff(d.staff);
      setMonths(d.months ?? []);
      setSummary(d.summary ?? {});
      setRows(d.rows ?? []);
      setMissing(false);
    } catch {
      setMissing(true);
    } finally {
      setLoading(false);
    }
  }, [id, month, day, since]);

  useEffect(() => {
    load();
  }, [load]);

  const startNewTrack = async () => {
    if (!(await confirm({ title: x.newTrackQ, body: x.newTrackBody, confirmLabel: x.newTrack }))) return;
    const now = new Date().toISOString();
    setSince(now);
    setMonth("");
    setDay("");
    try {
      localStorage.setItem(trackKey(id), now);
    } catch {}
  };

  const keepHistory = () => {
    setSince("");
    try {
      localStorage.removeItem(trackKey(id));
    } catch {}
  };

  const isCashier = staff?.role === "CASHIER";

  return (
    <div className="mx-auto max-w-[64rem]">
      <Link href="/staff" className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-[14px] text-s-ink-3 hover:text-s-ink">
        <Icon name="arrow_back" size={18} className="rtl:rotate-180" />
        {x.back}
      </Link>

      {missing ? (
        <Empty icon="person_off" title={t("failed")} />
      ) : (
        <>
          <PageHeader
            title={staff?.name ?? "…"}
            sub={
              staff
                ? `${isCashier ? (lang === "ar" ? "أمين صندوق" : lang === "en" ? "Cashier" : "Caissier") : (lang === "ar" ? "نادل" : lang === "en" ? "Waiter" : "Serveur")} · ${staff.code}${since ? ` · ${x.trackingSince} ${date(since, { day: "numeric", month: "short", year: "numeric" })}` : ""}`
                : undefined
            }
            actions={
              since ? (
                <SButton size="sm" onClick={keepHistory}>
                  <Icon name="history" size={16} />
                  {x.keepHistory}
                </SButton>
              ) : (
                <SButton size="sm" onClick={startNewTrack}>
                  <Icon name="restart_alt" size={16} />
                  {x.newTrack}
                </SButton>
              )
            }
          />

          <div className="mb-5 flex flex-wrap items-center gap-3">
            <select
              aria-label={x.month}
              value={day ? "" : month}
              onChange={(e) => {
                setDay("");
                setMonth(e.target.value);
              }}
              className="h-11 rounded-[10px] border border-s-line bg-s-surface px-3 text-[14px] focus:border-s-accent focus:outline-none"
            >
              <option value="">{x.allMonths}</option>
              {months.map((m) => (
                <option key={m.month} value={m.month}>
                  {m.month}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 text-[13px] text-s-ink-3">
              {x.dayFilter}
              <input
                type="date"
                value={day}
                onChange={(e) => setDay(e.target.value)}
                className="h-11 rounded-[10px] border border-s-line bg-s-surface px-3 text-[14px] text-s-ink focus:border-s-accent focus:outline-none"
              />
            </label>
            {day && (
              <SButton size="sm" variant="quiet" onClick={() => setDay("")}>
                {x.clearDay}
              </SButton>
            )}
          </div>

          {loading ? (
            <div className="h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
          ) : (
            <div className="grid gap-6">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {isCashier ? (
                  <>
                    <StatTile label={x.bills} value={num(Number(summary.bills ?? 0))} />
                    <StatTile label={x.revenue} value={price(Number(summary.total ?? 0))} />
                    <StatTile label={x.discounts} value={price(Number(summary.discounts ?? 0))} />
                  </>
                ) : (
                  <>
                    <StatTile label={x.taken} value={num(Number(summary.taken ?? 0))} />
                    <StatTile label={x.revenue} value={price(Number(summary.revenue ?? 0))} />
                    <StatTile label={x.served} value={num(Number(summary.served ?? 0))} />
                    <StatTile label={x.avgServe} value={summary.avgServeMins != null ? `${summary.avgServeMins} min` : "—"} />
                  </>
                )}
              </div>

              {months.length > 0 && (
                <Card title={x.monthly}>
                  <ul className="divide-y divide-s-line">
                    {months.map((m) => (
                      <li key={m.month}>
                        <button
                          type="button"
                          onClick={() => {
                            setDay("");
                            setMonth(m.month === month ? "" : m.month);
                          }}
                          className={`flex w-full flex-wrap items-center justify-between gap-2 px-5 py-3 text-start text-[14px] hover:bg-s-hover ${month === m.month && !day ? "bg-s-accent-soft/50" : ""}`}
                        >
                          <span className="tabular font-medium">{m.month}</span>
                          <span className="tabular text-[13px] text-s-ink-2">
                            {isCashier
                              ? `${num(m.count ?? 0)} ${x.bills.toLowerCase()} · ${price(m.total ?? 0)}`
                              : `${num(m.taken ?? 0)} ${x.taken.toLowerCase()} · ${num(m.served ?? 0)} ${x.served.toLowerCase()} · ${price(m.revenue ?? 0)}`}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              <Card title={x.activity}>
                {rows.length === 0 ? (
                  <p className="px-5 py-8 text-center text-[13px] text-s-ink-3">{x.empty}</p>
                ) : (
                  <ul className="divide-y divide-s-line">
                    {isCashier
                      ? (rows as BillRow[]).map((b) => (
                          <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[14px]">
                            <span className="min-w-0">
                              <span className="tabular font-medium">#{b.number}</span>
                              {b.tableLabel && <span className="text-s-ink-3"> · {t("table")} {b.tableLabel}</span>}
                            </span>
                            <span className="tabular text-[13px] text-s-ink-2">
                              {price(b.total)}
                              {b.discount > 0 && ` (−${price(b.discount)})`}
                              {" · "}
                              {date(b.createdAt, { day: "numeric", month: "short" })} {time(b.createdAt)}
                            </span>
                          </li>
                        ))
                      : (rows as OrderRow[]).map((o) => (
                          <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[14px]">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="tabular font-medium">#{o.id.slice(-4).toUpperCase()}</span>
                              <span className="text-s-ink-3">{o.table ? `${t("table")} ${o.table}` : t("takeaway")}</span>
                              {o.took && <span className="rounded-full bg-s-accent-soft px-2 py-0.5 text-[11px] text-s-accent">{x.took}</span>}
                              {o.served && <span className="rounded-full border border-s-line px-2 py-0.5 text-[11px] text-s-ink-2">{x.srv}</span>}
                              {o.paid && <span className="rounded-full border border-s-free/40 px-2 py-0.5 text-[11px] text-s-free">{x.pay}</span>}
                            </span>
                            <span className="tabular text-[13px] text-s-ink-2">
                              {price(o.total)} · {date(o.createdAt, { day: "numeric", month: "short" })} {time(o.createdAt)}
                            </span>
                          </li>
                        ))}
                  </ul>
                )}
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
