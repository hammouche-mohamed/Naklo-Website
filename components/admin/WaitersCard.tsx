"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/admin/AdminShell";
import { Drawer, Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Row {
  id: string;
  name: string;
  code: string;
  active: boolean;
  role?: "WAITER" | "CASHIER";
  canPay?: boolean;
  canDiscount?: boolean;
  till?: { bills: number; total: number; discounts: number };
  stats?: { taken: number; revenue: number; served: number; paid: number; avgServeMins: number | null };
}

const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";
const TXT = {
  fr: { waiter: "Serveur", cashier: "Caissier", role: "Rôle", mayPay: "Peut encaisser", mayPayHint: "Il enregistre le paiement des tables (espèces, carte, mixte).", mayDiscount: "Peut faire une remise", mayDiscountHint: "Jusqu'à la limite fixée dans les réglages ; au-dessus, il faut votre mot de passe.", cashierHint: "Le caissier a son propre écran : encaisser, tiroir-caisse, tickets. Il ne voit ni le menu, ni les prix, ni les statistiques.", till: "{n} tickets · {total} · remises {d}", payOn: "encaisse", payOff: "n'encaisse pas", addCashier: "Ajouter un caissier" },
  en: { waiter: "Waiter", cashier: "Cashier", role: "Role", mayPay: "May take payments", mayPayHint: "Records the payment of tables (cash, card, split).", mayDiscount: "May give a discount", mayDiscountHint: "Up to the limit set in the settings; above it your password is needed.", cashierHint: "The cashier has their own screen: take payments, cash drawer, receipts. They see no menu, prices or statistics.", till: "{n} receipts · {total} · discounts {d}", payOn: "takes payments", payOff: "no payments", addCashier: "Add a cashier" },
  ar: { waiter: "نادل", cashier: "أمين صندوق", role: "الدور", mayPay: "يمكنه التحصيل", mayPayHint: "يسجّل دفع الطاولات (نقدًا، بطاقة، مختلط).", mayDiscount: "يمكنه منح تخفيض", mayDiscountHint: "حتى الحد المحدد في الإعدادات؛ فوقه تلزم كلمة مرورك.", cashierHint: "لأمين الصندوق شاشته الخاصة: التحصيل، الدرج، الوصولات. لا يرى القائمة ولا الأسعار ولا الإحصائيات.", till: "{n} وصل · {total} · تخفيضات {d}", payOn: "يحصّل", payOff: "لا يحصّل", addCashier: "إضافة أمين صندوق" },
} as const;
const randomPin = () => String(Math.floor(1000 + Math.random() * 9000));

/** Personal waiter accounts: name + personal code, with 30-day performance. */
export default function WaitersCard({ onActiveCashiersChange }: { onActiveCashiersChange?: (hasActive: boolean) => void } = {}) {
  const { t, price, num } = useAdminT();
  const { t: ts, lang } = useStaffT();
  const x = TXT[lang];
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const [form, setForm] = useState({ name: "", code: "", role: "WAITER" as "WAITER" | "CASHIER", canPay: false, canDiscount: true });
  const [initial, setInitial] = useState("");
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(0); // 0 = unlimited

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/waiters", { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        const staffList: Row[] = d.staff ?? [];
        setRows(staffList);
        setLimit(d.limit ?? 0);
        onActiveCashiersChange?.(staffList.some((s) => s.active && s.role === "CASHIER"));
      }
      else {
        setRows([]);
        onActiveCashiersChange?.(false);
      }
    } catch {
      setRows([]);
      onActiveCashiersChange?.(false);
    }
  }, [onActiveCashiersChange]);
  useEffect(() => {
    load();
  }, [load]);

  const open = (x: Row | "new") => {
    const f = x === "new" ? { name: "", code: "", role: "WAITER" as const, canPay: false, canDiscount: true } : { name: x.name, code: x.code, role: (x.role ?? "WAITER") as "WAITER" | "CASHIER", canPay: x.canPay === true, canDiscount: x.canDiscount !== false };
    setForm(f);
    setInitial(JSON.stringify(f));
    setEdit(x);
  };
  const dirty = edit !== null && JSON.stringify(form) !== initial;
  const close = useGuardedClose(dirty, () => setEdit(null));

  const save = async () => {
    if (!form.name.trim()) return;
    const isNew = edit === "new";
    if (!(await confirm({ title: ts(isNew ? "cfAdd" : "cfSave"), body: ts(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: ts(isNew ? "cfBtnAdd" : "cfBtnSave") }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/waiters", {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isNew ? { name: form.name, code: form.code || undefined, role: form.role, canPay: form.role === "WAITER" ? form.canPay : undefined, canDiscount: form.canDiscount } : { id: (edit as Row).id, name: form.name, code: form.code, ...(form.role === "WAITER" ? { canPay: form.canPay } : { canDiscount: form.canDiscount }) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.upgrade ? t("limitReachedWaiters", { n: data.limit ?? limit }) : data.error);
      toast.show(t("saved"));
      setEdit(null);
      load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (r: Row) => {
    if (!(await confirm({ title: ts("cfSave"), body: ts("cfSaveBody"), confirmLabel: ts("cfBtnSave") }))) return;
    await fetch("/api/admin/waiters", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, active: !r.active }) });
    load();
  };

  const remove = async (r: Row) => {
    if (!(await confirm({ title: t("deleteWaiterQ", { name: r.name }), body: t("deleteWaiterBody"), confirmLabel: t("delete"), danger: true }))) return;
    const res = await fetch(`/api/admin/waiters?id=${r.id}`, { method: "DELETE" });
    toast.show(res.ok ? t("saved") : t("failed"), res.ok ? "ok" : "error");
    load();
  };

  return (
    <>
      <Card
        title={t("waitersTitle")}
        action={
          <SButton size="sm" variant="primary" onClick={() => open("new")}>
            <Icon name="person_add" size={16} />
            {t("addWaiter")}
          </SButton>
        }
      >
        <p className="px-5 pt-4 text-[13px] leading-relaxed text-s-ink-3">{t("waitersHint")}</p>
        {rows && (() => {
          const waiterCount = rows.filter((r) => r.active && r.role !== "CASHIER").length;
          return (
            <p className="tabular px-5 pt-2 text-[13px] text-s-ink-2">
              {limit > 0 ? t("waitersUsed", { n: waiterCount, max: limit }) : t("waitersUsedUnlimited", { n: waiterCount })}
              {limit > 0 && waiterCount >= limit && (
                <>
                  {" · "}
                  <a href="/subscription" className="text-s-accent underline underline-offset-2">
                    {t("upgradeToPro")}
                  </a>
                </>
              )}
            </p>
          );
        })()}
        {rows === null ? (
          <div className="m-5 h-16 animate-pulse rounded-[12px] bg-s-raised" aria-busy="true" />
        ) : rows.length === 0 ? (
          <div className="p-5">
            <Empty icon="badge" title={t("noWaiters")} body={t("noWaitersBody")} />
          </div>
        ) : (
          <ul className="divide-y divide-s-line">
            {rows.map((r) => (
              <li key={r.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 ${r.active ? "" : "opacity-60"}`}>
                <Link href={`/staff/${r.id}`} className="flex min-w-0 flex-1 items-center gap-4 hover:opacity-80">
                  <span className="font-dish grid h-11 w-11 shrink-0 place-items-center rounded-full bg-s-accent-soft text-[22px] text-s-accent">{r.name.charAt(0).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[16px] font-medium">
                      <span className="truncate underline-offset-2 hover:underline">{r.name}</span>
                      {r.role === "CASHIER" && <span className="rounded-full bg-s-accent-soft px-2 py-0.5 text-[11px] text-s-accent">{x.cashier}</span>}
                      {r.role !== "CASHIER" && <span className="rounded-full border border-s-line px-2 py-0.5 text-[11px] text-s-ink-3">{r.canPay === false ? x.payOff : x.payOn}</span>}
                      {!r.active && <span className="rounded-full border border-s-line-strong px-2 py-0.5 text-[11px] text-s-ink-3">{t("waiterInactive")}</span>}
                    </p>
                    {r.role === "CASHIER" && r.till && <p className="tabular mt-0.5 text-[12px] text-s-ink-3">{x.till.replace("{n}", String(r.till.bills)).replace("{total}", price(r.till.total)).replace("{d}", price(r.till.discounts))}</p>}
                    {r.stats && r.role !== "CASHIER" && (
                      <p className="tabular mt-0.5 text-[12px] text-s-ink-3">
                        {num(r.stats.taken)} {t("statTaken")} · {price(r.stats.revenue)} · {num(r.stats.served)} {t("statServed")}
                        {r.stats.avgServeMins !== null && ` · ${r.stats.avgServeMins} min ${t("statAvg")}`}
                      </p>
                    )}
                  </div>
                </Link>
                <span className="tabular rounded-[8px] border border-s-line bg-s-bg px-2.5 py-1 text-[14px] tracking-[0.18em]" title={t("personalCodeLbl")}>
                  {r.code}
                </span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => open(r)} aria-label={`${t("edit")} ${r.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                    <Icon name="edit" size={18} />
                  </button>
                  <button type="button" onClick={() => toggle(r)} aria-label={r.active ? t("disable") : t("enable")} title={r.active ? t("disable") : t("enable")} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
                    <Icon name={r.active ? "toggle_on" : "toggle_off"} size={22} />
                  </button>
                  <button type="button" onClick={() => remove(r)} aria-label={`${t("delete")} ${r.name}`} className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger">
                    <Icon name="delete" size={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Drawer open={edit !== null} onClose={close} label={t("addWaiter")} width={440}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{edit === "new" ? t("addWaiter") : form.name || t("edit")}</h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 px-6 py-6">
            {edit === "new" && (
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={x.role}>
                {(["WAITER", "CASHIER"] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={form.role === k} onClick={() => setForm({ ...form, role: k })} className={`min-h-11 rounded-[10px] border text-[14px] ${form.role === k ? "border-s-accent bg-s-accent-soft font-medium" : "border-s-line"}`}>
                    {k === "WAITER" ? x.waiter : x.cashier}
                  </button>
                ))}
              </div>
            )}
            {form.role === "CASHIER" && <p className="text-[12px] text-s-ink-3">{x.cashierHint}</p>}
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("waiterName")}
              <input name="waiter-name" autoComplete="off" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} />
            </label>
            <div>
              <label htmlFor="waiter-code" className="text-[13px] text-s-ink-2">
                {t("personalCodeLbl")}
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="waiter-code"
                  name="waiter-code"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={12}
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder={edit === "new" ? t("autoCode") : ""}
                  className={`${field} tabular tracking-[0.18em]`}
                />
                {edit !== "new" && edit && form.code !== edit.code && (
                  <SButton onClick={() => setForm({ ...form, code: edit.code })} aria-label={t("cancel")} title={`${t("cancel")} (${edit.code})`}>
                    <Icon name="undo" size={18} />
                  </SButton>
                )}
                <SButton
                  onClick={async () => {
                    if (await confirm({ title: ts("cfGen"), body: ts("cfGenBody"), confirmLabel: ts("cfBtnGen") })) setForm({ ...form, code: randomPin() });
                  }}
                  aria-label={t("generate")}
                  title={t("generate")}
                >
                  <Icon name="casino" size={18} />
                </SButton>
              </div>
              <p className="mt-1.5 text-[12px] text-s-ink-3">{t("personalCodeHint")}</p>
            </div>
            {form.role === "WAITER" ? (
              <label className="flex items-start gap-3 rounded-[10px] border border-s-line p-3 text-[14px]">
                <input type="checkbox" checked={form.canPay} onChange={(e) => setForm({ ...form, canPay: e.target.checked })} className="mt-1 h-4 w-4" />
                <span>
                  <span className="block font-medium">{x.mayPay}</span>
                  <span className="block text-[12px] text-s-ink-3">{x.mayPayHint}</span>
                </span>
              </label>
            ) : (
              <label className="flex items-start gap-3 rounded-[10px] border border-s-line p-3 text-[14px]">
                <input type="checkbox" checked={form.canDiscount} onChange={(e) => setForm({ ...form, canDiscount: e.target.checked })} className="mt-1 h-4 w-4" />
                <span>
                  <span className="block font-medium">{x.mayDiscount}</span>
                  <span className="block text-[12px] text-s-ink-3">{x.mayDiscountHint}</span>
                </span>
              </label>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={close}>{t("cancel")}</SButton>
            <SButton type="submit" variant="primary" disabled={busy || !form.name.trim()}>
              {busy ? t("saving") : t("save")}
            </SButton>
          </div>
        </form>
      </Drawer>
      {toast.node}
    </>
  );
}
