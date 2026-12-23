"use client";

import { useEffect, useState } from "react";
import { Card, PageHeader, useAdmin } from "@/components/admin/AdminShell";
import WaitersCard from "@/components/admin/WaitersCard";
import { Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useUnsavedChanges } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

const field =
  "h-12 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[16px] tracking-[0.12em] text-s-ink placeholder:tracking-normal placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

function randomCode() {
  // Unambiguous characters (no 0/O, 1/I)
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => a[n % a.length]).join("");
}

export default function TeamPage() {
  const { t } = useAdminT();
  const { restaurant, reload } = useAdmin();
  const toast = useStaffToast();
  const { t: ts, lang } = useStaffT();
  const cashierLabel = lang === "ar" ? "رمز الصندوق" : lang === "en" ? "Till code" : "Code de la caisse";
  const cashierHint = lang === "ar" ? "للصندوق عندما لا توجد حسابات شخصية لأمناء الصندوق. مع الحسابات الشخصية يستعمل كل واحد رمزه." : lang === "en" ? "Used by the till when there are no personal cashier accounts. With personal accounts, each cashier uses their own code." : "Utilisé par la caisse s'il n'y a pas de comptes caissiers personnels. Avec des comptes personnels, chacun utilise son propre code.";
  const tillDisabledBadge = lang === "ar" ? "غير مفعّل" : lang === "en" ? "Disabled" : "Désactivé";
  const tillDisabledNote = lang === "ar" ? "تم تعطيله لأن لديك حساب أمين صندوق شخصي نشط." : lang === "en" ? "Disabled because you have an active personal cashier account." : "Désactivé car vous avez un compte caissier personnel actif.";
  const confirm = useConfirm();
  const [kitchen, setKitchen] = useState("");
  const [cashier, setCashier] = useState("");
  const [hasActiveCashier, setHasActiveCashier] = useState(false);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState<null | "codes" | "pw">(null);

  useEffect(() => {
    if (!restaurant) return;
    setKitchen(restaurant.kitchenCode ?? "");
    setCashier(restaurant.cashierCode ?? "");
  }, [restaurant]);

  const dirty = pw.length > 0 || (!!restaurant && (kitchen !== (restaurant.kitchenCode ?? "") || cashier !== (restaurant.cashierCode ?? "")));
  useUnsavedChanges(dirty);

  const patch = async (body: Record<string, unknown>, which: "codes" | "pw") => {
    if (!(await confirm({ title: ts("cfSave"), body: ts("cfSaveBody"), confirmLabel: ts("cfBtnSave") }))) return;
    setBusy(which);
    try {
      const res = await fetch("/api/admin/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      toast.show(t("saved"));
      if (which === "pw") setPw("");
      reload();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(null);
    }
  };

  const codesChanged = !!restaurant && (kitchen !== (restaurant.kitchenCode ?? "") || cashier !== (restaurant.cashierCode ?? ""));
  const valid = (c: string) => c === "" || (c.length >= 4 && c.length <= 12);

  return (
    <div className="mx-auto max-w-[56rem]">
      <PageHeader title={t("team")} sub={t("teamIntro")} />

      <div className="grid gap-6">
        <Card title={t("howItWorks")}>
          <ol className="grid gap-4 p-5 sm:grid-cols-3">
            {[t("step1"), t("step2"), t("step3")].map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="font-dish tabular grid h-9 w-9 shrink-0 place-items-center rounded-full border border-s-line-strong text-[18px]">{i + 1}</span>
                <p className="text-[14px] leading-relaxed text-s-ink-2">{s}</p>
              </li>
            ))}
          </ol>
        </Card>

        <WaitersCard onActiveCashiersChange={setHasActiveCashier} />

        <Card title={`${t("kitchenCode")} · ${cashierLabel}`}>
          <form
            className="grid gap-5 p-5 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              patch({ kitchenCode: kitchen.trim(), cashierCode: cashier.trim() }, "codes");
            }}
          >
            {(
              [
                ["kitchen", t("kitchenCode"), kitchen, setKitchen, "skillet"],
                ["cashier", cashierLabel, cashier, setCashier, "point_of_sale"],
              ] as const
            ).map(([id, label, value, set, icon]) => {
              const original = (id === "kitchen" ? restaurant?.kitchenCode : restaurant?.cashierCode) ?? "";
              const changed = value !== original;
              const isDisabledTill = id === "cashier" && hasActiveCashier;
              return (
              <div key={id} className={isDisabledTill ? "opacity-55" : ""}>
                <label htmlFor={id} className="mb-1.5 flex flex-wrap items-center gap-2 text-[13px] text-s-ink-2">
                  <Icon name={icon} size={18} className={isDisabledTill ? "text-s-ink-3" : "text-s-accent"} />
                  <span>{label}</span>
                  {isDisabledTill && (
                    <span className="rounded-full border border-s-line-strong bg-s-raised px-2 py-0.5 text-[11px] font-medium text-s-ink-3">
                      {tillDisabledBadge}
                    </span>
                  )}
                </label>
                <div className="flex gap-2">
                  <input
                    id={id}
                    name={id}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={12}
                    disabled={isDisabledTill}
                    value={value}
                    onChange={(e) => set(e.target.value.toUpperCase())}
                    placeholder=" - "
                    aria-invalid={!isDisabledTill && !valid(value)}
                    className={`${field} tabular font-medium aria-[invalid=true]:border-s-danger disabled:cursor-not-allowed disabled:bg-s-raised disabled:text-s-ink-3`}
                  />
                  {changed && !isDisabledTill && (
                    <SButton onClick={() => set(original)} aria-label={`${t("cancel")}  -  ${label}`} title={`${t("cancel")} (${original || " - "})`}>
                      <Icon name="undo" size={18} />
                    </SButton>
                  )}
                  <SButton
                    disabled={isDisabledTill}
                    onClick={async () => {
                      if (await confirm({ title: ts("cfGen"), body: ts("cfGenBody"), confirmLabel: ts("cfBtnGen") })) set(randomCode());
                    }}
                    aria-label={`${t("generate")}  -  ${label}`} title={t("generate")}>
                    <Icon name="casino" size={18} />
                  </SButton>
                </div>
                {isDisabledTill && (
                  <p className="mt-1.5 text-[12px] text-s-ink-3">{tillDisabledNote}</p>
                )}
              </div>
              );
            })}
            <p className="text-[12px] text-s-ink-3 sm:col-span-2">{t("codeHint")} {cashierHint}</p>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <SButton type="submit" variant="primary" disabled={busy !== null || !valid(kitchen) || !valid(cashier)}>
                {busy === "codes" ? t("saving") : t("save")}
              </SButton>
              {codesChanged && (
                <SButton
                  onClick={() => {
                    setKitchen(restaurant?.kitchenCode ?? "");
                    setCashier(restaurant?.cashierCode ?? "");
                  }}
                  disabled={busy !== null}
                >
                  {t("cancel")}
                </SButton>
              )}
            </div>
          </form>
        </Card>

        <Card title={t("adminPassword")}>
          <form
            className="grid gap-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (pw.length >= 8) patch({ adminPassword: pw }, "pw");
            }}
          >
            <p className="text-[14px] text-s-ink-2">{t("adminPasswordHint")}</p>
            <input type="text" name="username" autoComplete="username" value={restaurant?.slug ?? ""} readOnly hidden />
            <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("newPassword")}
              <input
                type="password"
                name="new-password"
                autoComplete="new-password"
                minLength={8}
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                className="h-12 rounded-[10px] border border-s-line bg-s-bg px-3 text-[16px] focus:border-s-accent focus:outline-none"
              />
            </label>
            <div>
              <SButton type="submit" variant="primary" disabled={busy !== null || pw.length < 8}>
                {busy === "pw" ? t("saving") : t("save")}
              </SButton>
            </div>
          </form>
        </Card>
      </div>
      {toast.node}
    </div>
  );
}
