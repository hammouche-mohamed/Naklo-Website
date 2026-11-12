"use client";

import { Icon, SButton } from "@/components/staff/ui";
import { useStaffT } from "@/lib/staff/i18n";

export type PayMethod = "cash" | "card" | "other";

/** Taking a payment: choosing how the guest paid is also the confirmation. */
export default function PayDialog({
  open,
  total,
  busy,
  onPick,
  onClose,
}: {
  open: boolean;
  /** formatted amount, e.g. "3 800 DA" */
  total: string;
  busy?: boolean;
  onPick: (m: PayMethod) => void;
  onClose: () => void;
}) {
  const { t } = useStaffT();
  if (!open) return null;
  const opts: { m: PayMethod; icon: string; label: string }[] = [
    { m: "cash", icon: "payments", label: t("payCash") },
    { m: "card", icon: "credit_card", label: t("payCard") },
    { m: "other", icon: "account_balance_wallet", label: t("payOther") },
  ];
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-label={t("cfPay", { total })}>
      <div className="g-fade-in absolute inset-0 bg-black/65" onClick={busy ? undefined : onClose} aria-hidden="true" />
      <div className="g-rise relative w-full max-w-[26rem] rounded-[16px] border border-s-line bg-s-raised p-6">
        <h2 className="font-dish text-[30px] leading-tight text-balance">{t("cfPay", { total })}</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-s-ink-2">{t("payPickBody")}</p>
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          {opts.map((o) => (
            <button
              key={o.m}
              type="button"
              disabled={busy}
              onClick={() => onPick(o.m)}
              className="flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[12px] border border-s-line bg-s-surface text-[14px] font-medium transition-colors hover:border-s-accent hover:bg-s-accent-soft disabled:opacity-50"
            >
              <Icon name={o.icon} size={26} className="text-s-accent" />
              {o.label}
            </button>
          ))}
        </div>
        <SButton className="mt-4 w-full" onClick={onClose} disabled={busy}>
          {t("cancel")}
        </SButton>
      </div>
    </div>
  );
}
