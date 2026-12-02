"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Empty, Icon, LoadFailed, SButton, useStaffToast } from "@/components/staff/ui";
import { CASHIER_TXT, fill } from "@/components/cashier/text";
import { discountAmount } from "@/lib/billMath";
import { useConfirm } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface OrderRow {
  id: string;
  ref: string;
  status: string;
  total: number;
  ready: boolean;
  items: { name: string; qty: number; price: number }[];
}
interface Group {
  key: string;
  tableId?: string;
  label: string;
  customerName?: string | null;
  orders: OrderRow[];
  payable: number;
  waiting: number;
  takeaway: boolean;
}
interface Data {
  me: { kind: string; name: string; canDiscount: boolean; owner: boolean };
  limitPct: number;
  till: { id: string; openedAt: string; openedBy: string | null; openingFloat: number } | null;
  tables: { tableId: string; label: string; orders: OrderRow[]; payable: number; waiting: number }[];
  takeaways: { label: string; customerName: string | null; orders: OrderRow[]; payable: number; waiting: number }[];
}
type Method = "cash" | "card" | "other";
const METHODS: { m: Method; icon: string }[] = [
  { m: "cash", icon: "payments" },
  { m: "card", icon: "credit_card" },
  { m: "other", icon: "account_balance_wallet" },
];
const field = "h-12 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[16px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

/** The till: pick a table, see the total, record how it was paid (cash / card / split), with an optional discount and reason. Naklo never moves the money. */
export default function CashierDesk() {
  const { lang, price } = useStaffT();
  const x = CASHIER_TXT[lang];
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sel, setSel] = useState<string | null>(null);

  // payment form
  const [discOn, setDiscOn] = useState(false);
  const [kind, setKind] = useState<"percent" | "amount">("percent");
  const [value, setValue] = useState("");
  const [reasonIdx, setReasonIdx] = useState(0);
  const [reasonText, setReasonText] = useState("");
  const [pw, setPw] = useState("");
  const [needPw, setNeedPw] = useState(false);
  const [split, setSplit] = useState(false);
  const [method, setMethod] = useState<Method>("cash");
  const [lines, setLines] = useState<{ method: Method; amount: string }[]>([
    { method: "cash", amount: "" },
    { method: "card", amount: "" },
  ]);
  const [received, setReceived] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ billId: string; number: number; total: number } | null>(null);

  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/caisse", { cache: "no-store" });
      if (r.status === 403) return setError(lang === "fr" ? "Les paiements sont gérés par la direction." : lang === "ar" ? "التحصيل من اختصاص الإدارة." : "Payments are handled by management.");
      if (r.ok) {
        setData(await r.json());
        setError("");
        setFailed(false);
      } else setFailed(true);
    } catch {
      setFailed(true);
    }
  }, [lang]);
  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 8000);
    return () => clearInterval(id);
  }, [load]);

  const groups: Group[] = useMemo(() => {
    if (!data) return [];
    const t = data.tables.map((g) => ({ key: `t:${g.tableId}`, tableId: g.tableId, label: g.label, orders: g.orders, payable: g.payable, waiting: g.waiting, takeaway: false }));
    const k = data.takeaways.map((g, i) => ({ key: `k:${g.orders[0].id}:${i}`, label: x.takeaway, customerName: g.customerName, orders: g.orders, payable: g.payable, waiting: g.waiting, takeaway: true }));
    return [...t, ...k];
  }, [data, x.takeaway]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? groups.filter((g) => g.label.toLowerCase().includes(q) || (g.customerName ?? "").toLowerCase().includes(q)) : groups;
  }, [groups, search]);

  const current = groups.find((g) => g.key === sel) ?? null;

  // arriving from the floor ("/caisse?table=05"): open that table's bill straight away
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (arrived || !groups.length) return;
    setArrived(true);
    const want = new URLSearchParams(window.location.search).get("table");
    if (!want) return;
    const g = groups.find((x) => !x.takeaway && x.label.toLowerCase() === want.toLowerCase());
    if (g) setSel(g.key);
    window.history.replaceState({}, "", window.location.pathname);
  }, [groups, arrived]);
  // keep the form clean when another table is picked
  const pick = (key: string | null) => {
    setSel(key);
    setDone(null);
    setDiscOn(false);
    setValue("");
    setReasonIdx(0);
    setReasonText("");
    setPw("");
    setNeedPw(false);
    setSplit(false);
    setMethod("cash");
    setLines([{ method: "cash", amount: "" }, { method: "card", amount: "" }]);
    setReceived("");
  };

  const payOrders = current?.orders.filter((o) => o.ready) ?? [];
  const subtotal = payOrders.reduce((s, o) => s + o.total, 0);
  const discValue = Math.max(0, Math.round(Number(value) || 0));
  const off = discOn && discValue > 0 ? discountAmount(subtotal, { kind, value: discValue }) : 0;
  const due = subtotal - off;
  const pct = subtotal > 0 ? (off * 100) / subtotal : 0;
  const limit = data?.limitPct ?? 10;
  const aboveLimit = !!data && !data.me.owner && pct > limit;
  const reason = reasonIdx === x.reasons.length - 1 ? reasonText.trim() : x.reasons[reasonIdx];
  const splitSum = lines.reduce((s, l) => s + (Math.round(Number(l.amount)) || 0), 0);
  const left = due - splitSum;
  const change = method === "cash" && !split && received !== "" ? Math.max(0, Math.round(Number(received)) - due) : 0;

  const discountOk = !discOn || off === 0 || (reason.length >= 3 && (!aboveLimit || pw.length > 0));
  const payOk = !!current && payOrders.length > 0 && discountOk && (split ? left === 0 : true) && (!discOn || discValue === 0 || (kind === "percent" ? discValue <= 100 : discValue <= subtotal));

  const methodLabel = (m: Method) => (m === "cash" ? x.cash : m === "card" ? x.card : x.other);

  const submit = async () => {
    if (!current || !payOk) return;
    const how = split ? `${x.mixed} (${lines.filter((l) => Number(l.amount) > 0).map((l) => `${methodLabel(l.method)} ${price(Number(l.amount))}`).join(" + ")})` : methodLabel(method);
    const ok = await confirm({ title: x.cfTitle, body: fill(x.cfBody, { table: current.takeaway ? x.takeaway : `${x.table} ${current.label}`, total: price(due), how }), confirmLabel: x.cfBtn });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch("/api/caisse/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderIds: payOrders.map((o) => o.id),
          ...(split ? { payments: lines.map((l) => ({ method: l.method, amount: Math.round(Number(l.amount)) || 0 })) } : { method }),
          ...(discOn && off > 0 ? { discount: { kind, value: discValue, reason }, approvalPassword: pw || undefined } : {}),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (d.needsApproval) setNeedPw(true);
        throw new Error(d.error || x.failed);
      }
      setDone({ billId: d.billId, number: d.number, total: d.total });
      setPw("");
      load();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : x.failed, "error");
    } finally {
      setBusy(false);
    }
  };

  const printReceipt = (id: string) => window.open(`/receipt/bill/${id}`, "_blank");

  return (
    <div className="mx-auto max-w-[90rem] px-4 pb-10 pt-6 md:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-dish text-[44px] leading-none">{x.title}</h1>
          <p className="mt-1 max-w-[40rem] text-[14px] text-s-ink-3">{x.sub}</p>
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          {x.tableNumber}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const exact = groups.find((g) => !g.takeaway && g.label.toLowerCase() === search.trim().toLowerCase()) ?? (shown.length === 1 ? shown[0] : null);
                if (exact) pick(exact.key);
              }
            }}
            inputMode="numeric"
            autoComplete="off"
            placeholder={x.tableHint}
            aria-label={x.tableNumber}
            className={`${field} tabular w-60 text-[20px] font-medium`}
          />
        </label>
      </div>

      {!data && !error && (failed ? <div className="mt-5"><LoadFailed onRetry={load} /></div> : <div className="mt-5 h-40 animate-pulse rounded-[14px] bg-s-surface" aria-busy="true" />)}

      {data && !data.till && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-[12px] border border-s-accent/40 bg-s-accent-soft px-4 py-3 text-[14px]">
          <Icon name="lock" size={20} className="text-s-accent" />
          <span className="min-w-0 flex-1">{x.tillClosed}</span>
          <Link href="/caisse/till" className="font-medium text-s-accent underline underline-offset-2">
            {x.openTill}
          </Link>
        </div>
      )}
      {error && <p className="mt-6 rounded-[12px] border border-s-line bg-s-surface p-5 text-[15px] text-s-ink-2">{error}</p>}

      {data && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_28rem]">
          {/* tables with a bill waiting */}
          <section aria-label={x.orders}>
            {shown.length === 0 ? (
              <Empty icon="point_of_sale" title={search ? x.noTable : x.nothing} />
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {shown.map((g) => {
                  const active = g.key === sel;
                  return (
                    <li key={g.key}>
                      <button
                        type="button"
                        onClick={() => pick(g.key)}
                        aria-pressed={active}
                        className={`flex aspect-[5/4] w-full flex-col justify-between rounded-[14px] border p-4 text-start transition-colors active:scale-[0.98] ${active ? "border-s-accent bg-s-accent-soft" : g.payable > 0 ? "border-s-line-strong bg-s-surface hover:bg-s-raised" : "border-s-line bg-s-bg opacity-70 hover:bg-s-surface"}`}
                      >
                        <span className="flex items-center justify-between gap-2 text-[11px] text-s-ink-3">
                          <span className="s-label !text-[10px]">{g.takeaway ? x.takeaway : x.table}</span>
                          {g.waiting > 0 && <span className="rounded-full border border-s-line-strong px-2 py-0.5 text-[10px]">{fill(x.waiting, { n: g.waiting })}</span>}
                        </span>
                        <span className="font-dish tabular text-[44px] leading-none">{g.takeaway ? (g.customerName ?? "·") : g.label}</span>
                        <span className="tabular text-[16px] font-medium">{price(g.payable)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* the bill */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            {done ? (
              <div className="g-rise rounded-[16px] border border-s-free/50 bg-s-surface p-6 text-center">
                <Icon name="check_circle" size={44} className="text-s-free" fill />
                <p className="font-dish mt-2 text-[34px] leading-none">{x.done}</p>
                <p className="tabular mt-3 text-[26px] font-medium">{price(done.total)}</p>
                <p className="mt-1 text-[14px] text-s-ink-3">{fill(x.receiptNo, { n: done.number })}</p>
                <div className="mt-6 grid gap-2.5">
                  <SButton variant="primary" size="lg" onClick={() => printReceipt(done.billId)}>
                    <Icon name="print" size={20} />
                    {x.print}
                  </SButton>
                  <SButton onClick={() => pick(null)}>{x.next}</SButton>
                </div>
              </div>
            ) : !current ? (
              <div className="rounded-[16px] border border-dashed border-s-line p-8 text-center text-[14px] text-s-ink-3">{x.sub}</div>
            ) : (
              <div className="rounded-[16px] border border-s-line bg-s-surface p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-dish text-[34px] leading-none">{current.takeaway ? x.takeaway : `${x.table} ${current.label}`}</h2>
                  <button type="button" onClick={() => pick(null)} aria-label="×" className="grid h-9 w-9 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover">
                    <Icon name="close" size={20} />
                  </button>
                </div>

                <ul className="mt-4 max-h-[16rem] divide-y divide-s-line overflow-y-auto text-[14px]">
                  {payOrders.map((o) => (
                    <li key={o.id} className="py-2.5">
                      <div className="flex justify-between gap-3">
                        <span className="tabular text-s-ink-3">#{o.ref}</span>
                        <span className="tabular font-medium">{price(o.total)}</span>
                      </div>
                      <p className="mt-0.5 text-[13px] text-s-ink-2">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
                    </li>
                  ))}
                </ul>
                {current.waiting > 0 && <p className="mt-2 text-[12px] text-s-ink-3">{fill(x.waiting, { n: current.waiting })}</p>}
                {current.tableId && (
                  <a href={`/caisse/floor?tableId=${encodeURIComponent(current.tableId)}`} className="mt-3 flex items-start gap-2 rounded-[10px] border border-dashed border-s-line px-3 py-2.5 text-[13px] text-s-ink-2 hover:bg-s-hover">
                    <Icon name="add_circle" size={18} className="mt-0.5 text-s-accent" />
                    <span>
                      <span className="block font-medium text-s-ink">{x.addOrder}</span>
                      <span className="block text-[12px] text-s-ink-3">{x.addOrderHint}</span>
                    </span>
                  </a>
                )}

                {payOrders.length === 0 ? (
                  <p className="mt-5 text-[14px] text-s-ink-3">{x.nothing}</p>
                ) : (
                  <>
                    <dl className="mt-4 grid gap-1.5 border-t border-s-line pt-4 text-[14px]">
                      <div className="flex justify-between">
                        <dt className="text-s-ink-3">{x.subtotal}</dt>
                        <dd className="tabular">{price(subtotal)}</dd>
                      </div>
                      {off > 0 && (
                        <div className="flex justify-between text-s-accent">
                          <dt>{x.discount}</dt>
                          <dd className="tabular">− {price(off)}</dd>
                        </div>
                      )}
                      <div className="flex items-baseline justify-between pt-1">
                        <dt className="text-[15px] font-medium">{x.due}</dt>
                        <dd className="font-dish tabular text-[38px] leading-none">{price(due)}</dd>
                      </div>
                    </dl>

                    {/* discount */}
                    {data.me.canDiscount && (
                      <div className="mt-4 border-t border-s-line pt-4">
                        <button type="button" onClick={() => setDiscOn((v) => !v)} className="flex items-center gap-2 text-[14px] font-medium text-s-accent" aria-expanded={discOn}>
                          <Icon name={discOn ? "remove_circle" : "sell"} size={18} />
                          {discOn ? x.noDiscount : x.addDiscount}
                        </button>
                        {discOn && (
                          <div className="mt-3 grid gap-3">
                            <div className="grid grid-cols-2 gap-2">
                              {(["percent", "amount"] as const).map((k) => (
                                <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k} className={`min-h-11 rounded-[10px] border text-[13px] ${kind === k ? "border-s-accent bg-s-accent-soft" : "border-s-line"}`}>
                                  {k === "percent" ? x.percent : x.amount}
                                </button>
                              ))}
                            </div>
                            <input value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" placeholder={x.value} aria-label={x.value} className={`${field} tabular`} />
                            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                              {x.reason}
                              <select value={reasonIdx} onChange={(e) => setReasonIdx(Number(e.target.value))} className={field}>
                                {x.reasons.map((r, i) => (
                                  <option key={r} value={i}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {reasonIdx === x.reasons.length - 1 && <input value={reasonText} onChange={(e) => setReasonText(e.target.value)} maxLength={100} placeholder={x.otherReason} aria-label={x.otherReason} className={field} />}
                            {(aboveLimit || needPw) && off > 0 && (
                              <div className="rounded-[10px] border border-s-accent/40 bg-s-accent-soft p-3">
                                <p className="text-[13px]">{fill(x.aboveLimit, { n: limit })}</p>
                                <input type="password" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={x.ownerPassword} aria-label={x.ownerPassword} className={`${field} mt-2`} />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* how it was paid */}
                    <div className="mt-4 border-t border-s-line pt-4">
                      <div className="flex items-center justify-between">
                        <p className="text-[14px] font-medium">{x.how}</p>
                        <button type="button" onClick={() => setSplit((v) => !v)} className="text-[13px] text-s-accent underline underline-offset-2">
                          {split ? x.splitOff : x.split}
                        </button>
                      </div>
                      {!split ? (
                        <>
                          <div className="mt-3 grid grid-cols-3 gap-2">
                            {METHODS.map((o) => (
                              <button key={o.m} type="button" onClick={() => setMethod(o.m)} aria-pressed={method === o.m} className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-[12px] border text-[13px] font-medium ${method === o.m ? "border-s-accent bg-s-accent-soft" : "border-s-line bg-s-bg hover:border-s-line-strong"}`}>
                                <Icon name={o.icon} size={24} className="text-s-accent" />
                                {methodLabel(o.m)}
                              </button>
                            ))}
                          </div>
                          {method === "cash" && (
                            <div className="mt-3 grid grid-cols-2 gap-2">
                              <input value={received} onChange={(e) => setReceived(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric" placeholder={x.received} aria-label={x.received} className={`${field} tabular`} />
                              <div className="flex items-center justify-between rounded-[10px] border border-s-line px-3 text-[13px]">
                                <span className="text-s-ink-3">{x.change}</span>
                                <span className="tabular text-[17px] font-medium">{price(change)}</span>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="mt-3 grid gap-2">
                          {lines.map((l, i) => (
                            <div key={i} className="grid grid-cols-[8.5rem_1fr] gap-2">
                              <select value={l.method} onChange={(e) => setLines(lines.map((z, j) => (j === i ? { ...z, method: e.target.value as Method } : z)))} className={field} aria-label={x.how}>
                                {METHODS.map((o) => (
                                  <option key={o.m} value={o.m}>
                                    {methodLabel(o.m)}
                                  </option>
                                ))}
                              </select>
                              <input value={l.amount} onChange={(e) => setLines(lines.map((z, j) => (j === i ? { ...z, amount: e.target.value.replace(/[^0-9]/g, "") } : z)))} inputMode="numeric" placeholder="0" aria-label={x.amount} className={`${field} tabular`} />
                            </div>
                          ))}
                          <p className={`tabular text-[13px] ${left === 0 ? "text-s-free" : "text-s-danger"}`}>
                            {left === 0 ? "✓" : x.remaining} {left === 0 ? "" : price(left)}
                          </p>
                        </div>
                      )}
                    </div>

                    <SButton variant="primary" size="lg" className="mt-5 w-full" disabled={busy || !payOk} onClick={submit}>
                      <Icon name="point_of_sale" size={20} />
                      {x.validate} · {price(due)}
                    </SButton>
                  </>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
      {toast.node}
    </div>
  );
}
