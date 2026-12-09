"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AuthFrame from "@/components/site/AuthFrame";
import Kw from "@/components/shared/Kw";
import { Icon, SButton } from "@/components/staff/ui";
import { useAuthT } from "@/lib/site/auth-i18n";
import { ROOT_HOST, slugProblem } from "@/lib/hosts";

const field =
  "h-12 w-full rounded-[10px] border border-s-line bg-s-surface px-3.5 text-[16px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none aria-[invalid=true]:border-s-danger";

const suggest = () => {
  // unambiguous characters (no 0/O, 1/I)
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => a[n % a.length]).join("");
};

/** Self-service sign-up with the free trial the platform admin configured. */
export default function SignupPage() {
  const { t } = useAuthT();
  const router = useRouter();
  const [trialDays, setTrialDays] = useState<number | null>(null);
  const [planName, setPlanName] = useState("");
  const [requestedSubdomain, setRequestedSubdomain] = useState("");
  const [f, setF] = useState({ restaurantName: "", ownerName: "", email: "", phone: "", password: "", managementPassword: "", kitchenCode: "", waiterCode: "", cashierCode: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // suggested team codes (editable); generated in the browser so the server render stays the same
  useEffect(() => {
    setF((x) => ({ ...x, kitchenCode: x.kitchenCode || suggest(), waiterCode: x.waiterCode || suggest(), cashierCode: x.cashierCode || suggest() }));
  }, []);
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("subdomain")?.trim().toLowerCase() ?? "";
    if (slugProblem(requested) === null) setRequestedSubdomain(requested);
  }, []);
  useEffect(() => {
    fetch("/api/auth/signup", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setTrialDays(typeof d.trialDays === "number" ? d.trialDays : null);
        setPlanName(d.trialPlan?.name ?? "");
      })
      .catch(() => {});
  }, []);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (f.password.length < 8) return setError({ msg: t("weakPassword"), field: "password" });
    if (f.managementPassword && f.managementPassword.length < 8) return setError({ msg: t("weakPassword"), field: "managementPassword" });
    for (const k of ["kitchenCode", "waiterCode", "cashierCode"] as const) if (!/^[A-Za-z0-9]{4,12}$/.test(f[k])) return setError({ msg: t("codeFormat"), field: k });
    setBusy(true);
    try {
      const payload = requestedSubdomain ? { ...f, subdomain: requestedSubdomain } : f;
      const res = await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const d = await res.json().catch(() => ({}));
      if (res.ok) return router.push(d.redirect || "/select-role");
      if (res.status === 429) setError({ msg: t("tooMany") });
      else if (d.exists) setError({ msg: t("emailTaken"), field: "email" });
      else setError({ msg: d.error || t("signupFailed"), field: d.field });
    } catch {
      setError({ msg: t("signupFailed") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <h1 className="font-dish text-[44px] leading-[1.02] text-balance">
        <Kw text={t("signupTitle")} />
      </h1>
      {trialDays !== null && trialDays > 0 && <p className="mt-3 text-[15px] text-s-ink-2">{t("signupSub", { n: String(trialDays) })}</p>}
      {trialDays !== null && trialDays > 0 && planName && <p className="mt-1 text-[13px] text-s-ink-3">{t("signupPlan", { plan: planName })}</p>}
      {requestedSubdomain && (
        <div className="mt-4 rounded-[12px] border border-s-line bg-s-raised px-4 py-3">
          <p className="text-[13px] font-medium text-s-ink">{t("claimAddress", { address: `${requestedSubdomain}.${ROOT_HOST || "nakloapp.com"}` })}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-s-ink-3">{t("claimAddressHint")}</p>
        </div>
      )}

      <form className="mt-8 flex flex-col gap-4" onSubmit={submit} noValidate>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          {t("restaurantName")}
          <input name="organization" autoComplete="organization" required value={f.restaurantName} onChange={set("restaurantName")} className={field} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
            {t("yourName")}
            <input name="name" autoComplete="name" required value={f.ownerName} onChange={set("ownerName")} aria-invalid={error?.field === "name"} className={field} />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
            {t("phone")}
            <input name="tel" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} className={`${field} tabular`} />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          {t("email")}
          <input name="email" type="email" autoComplete="email" inputMode="email" required value={f.email} onChange={set("email")} aria-invalid={error?.field === "email"} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          {t("password")}
          <span className="relative">
            <input name="password" type={show ? "text" : "password"} autoComplete="new-password" required minLength={8} value={f.password} onChange={set("password")} aria-invalid={error?.field === "password"} className={`${field} pe-20`} />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute end-2 top-1/2 -translate-y-1/2 rounded-[8px] px-2.5 py-2.5 text-[12px] text-s-ink-3 hover:text-s-ink">
              {show ? t("hide") : t("show")}
            </button>
          </span>
          <span className="text-[12px] text-s-ink-3">{t("passwordHint")}</span>
        </label>

        <fieldset className="rounded-[14px] border border-s-line p-4">
          <legend className="px-2 text-[13px] font-medium text-s-ink">{t("teamAccess")}</legend>
          <p className="text-[12px] text-s-ink-3">{t("teamAccessHint")}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {(
              [
                ["kitchenCode", t("kitchenCodeL")],
                ["waiterCode", t("waiterCodeL")],
                ["cashierCode", t("cashierCodeL")],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {label}
                <input name={k} autoComplete="off" spellCheck={false} maxLength={12} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} aria-invalid={error?.field === k} className={`${field} tabular tracking-[0.15em]`} />
              </label>
            ))}
          </div>
          <label className="mt-3 flex flex-col gap-1.5 text-[13px] text-s-ink-2">
            {t("ownerPwL")}
            <input name="managementPassword" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} value={f.managementPassword} onChange={set("managementPassword")} aria-invalid={error?.field === "managementPassword"} className={field} />
            <span className="text-[12px] text-s-ink-3">{t("ownerPwHint")}</span>
          </label>
        </fieldset>

        {error && (
          <p role="alert" className="flex items-center gap-2 text-[14px] text-s-danger">
            <Icon name="error" size={18} />
            {error.msg}
          </p>
        )}

        <p className="text-[12px] leading-relaxed text-s-ink-3">
          {t("agreePre")}{" "}
          <Link href="/terms" target="_blank" className="text-s-accent underline underline-offset-2">{t("termsLink")}</Link> {t("agreeAnd")}{" "}
          <Link href="/privacy" target="_blank" className="text-s-accent underline underline-offset-2">{t("privacyLink")}</Link>.
        </p>

        <SButton type="submit" variant="primary" size="lg" className="mt-2 w-full" disabled={busy}>
          {busy ? <Icon name="progress_activity" size={18} className="animate-spin" /> : t("createAccount")}
        </SButton>
      </form>

      <p className="mt-8 text-[14px] text-s-ink-2">
        {t("haveAccount")}{" "}
        <Link href="/login" className="text-s-accent underline underline-offset-2">
          {t("signIn")}
        </Link>
      </p>
    </AuthFrame>
  );
}
