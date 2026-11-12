"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/admin/AdminShell";
import { Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm } from "@/lib/confirm";

interface State {
  domainIncluded: boolean;
  domainPlanName: string | null;
  customDomain: string | null;
  customDomainStatus: string | null;
}

/** What the owner can add: their own web address (top plan), NFC cards, printed QR stands, an extra branch. */
export default function AddonsCard() {
  const { t } = useAdminT();
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [s, setS] = useState<State | null>(null);
  const [domain, setDomain] = useState("");
  const [qty, setQty] = useState<Record<string, string>>({ nfc: "20", stand: "10" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/addons", { cache: "no-store" });
    if (r.ok) {
      const d: State = await r.json();
      setS(d);
      setDomain(d.customDomain ?? "");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const post = async (body: object, ask: { title: string; body: string; confirmLabel: string }, ok: string) => {
    if (!(await confirm(ask))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/addons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error);
      toast.show(ok);
      load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  if (!s) return null;
  const field = "h-11 rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] focus:border-s-accent focus:outline-none";

  const physical = (key: "nfc" | "stand", icon: string, title: string, body: string) => (
    <li key={key} className="flex flex-wrap items-center gap-4 px-5 py-4">
      <Icon name={icon} size={26} className="text-s-accent" />
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-[15px] font-medium">{title}</p>
        <p className="text-[13px] text-s-ink-3">{body}</p>
      </div>
      <label className="flex items-center gap-2 text-[13px] text-s-ink-3">
        {t("addonQty")}
        <input inputMode="numeric" value={qty[key]} onChange={(e) => setQty({ ...qty, [key]: e.target.value })} className={`${field} tabular !h-10 !w-20 text-center`} />
      </label>
      <SButton disabled={busy} onClick={() => post({ type: key, quantity: Number(qty[key]) || 1 }, { title: t("addonConfirmTitle"), body: t("addonConfirmBody"), confirmLabel: t("addonRequest") }, t("addonSent"))}>
        {t("addonRequest")}
      </SButton>
    </li>
  );

  return (
    <Card className="mt-6">
      <div className="border-b border-s-line px-5 py-4">
        <h2 className="font-dish text-[26px] leading-none">{t("addonsTitle")}</h2>
        <p className="mt-1.5 text-[13px] text-s-ink-3">{t("addonsSub")}</p>
      </div>
      <ul className="divide-y divide-s-line">
        {/* custom domain: the top plan only */}
        <li className="px-5 py-4">
          <div className="flex items-start gap-4">
            <Icon name="language" size={26} className={s.domainIncluded ? "text-s-accent" : "text-s-ink-3"} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium">{t("addonDomain")}</p>
              <p className="text-[13px] text-s-ink-3">{t("addonDomainBody")}</p>
              {!s.domainIncluded ? (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-s-hover px-3 py-1 text-[12px] text-s-ink-2">
                  <Icon name="lock" size={14} />
                  {t("addonDomainLocked", { plan: s.domainPlanName ?? "Max" })}
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder={t("addonDomainPh")} spellCheck={false} autoComplete="off" className={`${field} min-w-60 flex-1`} />
                    <SButton variant="primary" disabled={busy || !domain.trim() || domain.trim() === s.customDomain} onClick={() => post({ type: "domain", domain }, { title: t("addonDomainConfirmTitle"), body: t("addonDomainConfirmBody"), confirmLabel: t("addonDomainSave") }, t("addonSent"))}>
                      {t("addonDomainSave")}
                    </SButton>
                    {s.customDomain && (
                      <SButton disabled={busy} onClick={() => post({ type: "domain", domain: null }, { title: t("addonDomainRemove"), body: s.customDomain ?? "", confirmLabel: t("addonDomainRemove") }, t("addonSent"))}>
                        {t("addonDomainRemove")}
                      </SButton>
                    )}
                  </div>
                  {s.customDomain && (
                    <p className={`text-[13px] ${s.customDomainStatus === "verified" ? "text-s-free" : "text-s-busy"}`}>{s.customDomainStatus === "verified" ? `● ${t("addonDomainVerified")}` : `● ${t("addonDomainPending")}`}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </li>
        {physical("nfc", "contactless", t("addonNfc"), t("addonNfcBody"))}
        {physical("stand", "qr_code_2", t("addonStand"), t("addonStandBody"))}
        <li className="flex flex-wrap items-center gap-4 px-5 py-4">
          <Icon name="storefront" size={26} className="text-s-accent" />
          <div className="min-w-0 flex-1 basis-56">
            <p className="text-[15px] font-medium">{t("addonBranch")}</p>
            <p className="text-[13px] text-s-ink-3">{t("addonBranchBody")}</p>
          </div>
          <Link href="/branches" className="inline-flex min-h-11 items-center rounded-[10px] border border-s-line px-4 text-[14px] hover:bg-s-hover">
            {t("addonOpen")}
          </Link>
        </li>
      </ul>
      {toast.node}
    </Card>
  );
}
