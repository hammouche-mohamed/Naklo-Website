"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, SButton } from "@/components/staff/ui";
import { useStaffT } from "@/lib/staff/i18n";

const TXT = {
  fr: {
    accountTitle: "Mot de passe oublié",
    adminTitle: "Mot de passe de gestion oublié",
    accountIntro: "Entrez l'e-mail de votre compte. Nous vous envoyons un code à 6 chiffres.",
    adminIntro: "Pour votre sécurité, saisissez de nouveau l'e-mail du restaurant. Nous y envoyons un code à 6 chiffres.",
    email: "E-mail du restaurant",
    send: "Envoyer le code",
    sentTo: "Si cette adresse correspond à un compte, un code vient d'être envoyé. Il est valable 3 minutes.",
    sentAdmin: "Un code vient d'être envoyé à l'e-mail du restaurant. Il est valable 3 minutes.",
    code: "Code reçu par e-mail (6 chiffres)",
    password: "Nouveau mot de passe",
    again: "Répétez le mot de passe",
    hint: "8 caractères minimum.",
    mismatch: "Les deux mots de passe sont différents.",
    short: "8 caractères minimum.",
    change: "Changer le mot de passe",
    resend: "Renvoyer un code",
    done: "Mot de passe changé.",
    doneAccount: "Vous pouvez vous connecter avec le nouveau mot de passe.",
    doneAdmin: "Vous pouvez ouvrir l'espace gestion avec le nouveau mot de passe.",
    login: "Se connecter",
    back: "Retour",
    failed: "Échec, réessayez.",
    tooMany: "Trop de demandes. Réessayez plus tard.",
  },
  en: {
    accountTitle: "Forgot password",
    adminTitle: "Forgot the management password",
    accountIntro: "Enter your account e-mail. We send you a 6-digit code.",
    adminIntro: "For your security, type the restaurant e-mail again. We send a 6-digit code to it.",
    email: "Restaurant e-mail",
    send: "Send the code",
    sentTo: "If this address matches an account, a code has just been sent. It is valid for 3 minutes.",
    sentAdmin: "A code has just been sent to the restaurant e-mail. It is valid for 3 minutes.",
    code: "Code received by e-mail (6 digits)",
    password: "New password",
    again: "Repeat the password",
    hint: "At least 8 characters.",
    mismatch: "The two passwords are different.",
    short: "At least 8 characters.",
    change: "Change the password",
    resend: "Send a new code",
    done: "Password changed.",
    doneAccount: "You can sign in with the new password.",
    doneAdmin: "You can open the management area with the new password.",
    login: "Sign in",
    back: "Back",
    failed: "Failed, try again.",
    tooMany: "Too many requests. Try again later.",
  },
  ar: {
    accountTitle: "نسيت كلمة المرور",
    adminTitle: "نسيت كلمة مرور الإدارة",
    accountIntro: "أدخل البريد الإلكتروني لحسابك. سنرسل لك رمزًا من 6 أرقام.",
    adminIntro: "لأمانك، اكتب بريد المطعم الإلكتروني مرة أخرى. سنرسل إليه رمزًا من 6 أرقام.",
    email: "البريد الإلكتروني للمطعم",
    send: "إرسال الرمز",
    sentTo: "إذا كان هذا العنوان مرتبطًا بحساب فقد أُرسل رمز للتو. صالح لمدة 3 دقائق.",
    sentAdmin: "أُرسل رمز للتو إلى بريد المطعم. صالح لمدة 3 دقائق.",
    code: "الرمز المستلم بالبريد (6 أرقام)",
    password: "كلمة المرور الجديدة",
    again: "أعد كتابة كلمة المرور",
    hint: "8 أحرف على الأقل.",
    mismatch: "كلمتا المرور مختلفتان.",
    short: "8 أحرف على الأقل.",
    change: "تغيير كلمة المرور",
    resend: "إرسال رمز جديد",
    done: "تم تغيير كلمة المرور.",
    doneAccount: "يمكنك تسجيل الدخول بكلمة المرور الجديدة.",
    doneAdmin: "يمكنك فتح منطقة الإدارة بكلمة المرور الجديدة.",
    login: "تسجيل الدخول",
    back: "رجوع",
    failed: "فشل، حاول مجددًا.",
    tooMany: "طلبات كثيرة. حاول لاحقًا.",
  },
} as const;

const field =
  "h-12 w-full rounded-[10px] border border-s-line bg-s-surface px-3.5 text-[16px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none aria-[invalid=true]:border-s-danger";

/**
 * Forgot password, with a code sent by e-mail.
 *  mode "account": the sign-in password (login page).
 *  mode "admin":   the owner / management password (role screen: the owner is signed in, types the restaurant e-mail again).
 */
export default function ResetFlow({ mode, onBack, defaultEmail = "" }: { mode: "account" | "admin"; onBack?: () => void; defaultEmail?: string }) {
  const { lang } = useStaffT();
  const x = TXT[lang];
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [email, setEmail] = useState(defaultEmail);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setEmail(defaultEmail), [defaultEmail]);

  const post = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, d };
  };
  const fail = (r: { status: number; d: { error?: string } }) => setError(r.status === 429 ? x.tooMany : r.d.error || x.failed);

  const request = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await post(mode === "admin" ? "/api/auth/admin-reset/request" : "/api/auth/forgot-password", { email });
      if (r.ok) setStep("code");
      else fail(r);
    } catch {
      setError(x.failed);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (pw.length < 8) return setError(x.short);
    if (pw !== pw2) return setError(x.mismatch);
    setBusy(true);
    try {
      const r = await post(mode === "admin" ? "/api/auth/admin-reset/confirm" : "/api/auth/reset-password", mode === "admin" ? { code, password: pw } : { email, code, password: pw });
      if (r.ok) setStep("done");
      else fail(r);
    } catch {
      setError(x.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="g-rise">
      <h1 className="font-dish text-[40px] leading-[1.02] text-balance">{mode === "admin" ? x.adminTitle : x.accountTitle}</h1>

      {step === "email" && (
        <form className="mt-6 flex flex-col gap-4" onSubmit={request} noValidate>
          <p className="text-[15px] text-s-ink-2">{mode === "admin" ? x.adminIntro : x.accountIntro}</p>
          <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.email}
            <input name="email" type="email" autoComplete="email" inputMode="email" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </label>
          {error && <Err text={error} />}
          <SButton type="submit" variant="primary" size="lg" className="w-full" disabled={busy || !email.includes("@")}>
            {busy ? <Icon name="progress_activity" size={18} className="animate-spin" /> : x.send}
          </SButton>
          {onBack && (
            <button type="button" onClick={onBack} className="text-[14px] text-s-ink-2 underline underline-offset-2">
              {x.back}
            </button>
          )}
        </form>
      )}

      {step === "code" && (
        <form className="mt-6 flex flex-col gap-4" onSubmit={confirm} noValidate>
          <p className="flex items-start gap-2 text-[14px] text-s-ink-2">
            <Icon name="mark_email_read" size={20} className="mt-0.5 shrink-0 text-s-accent" />
            {mode === "admin" ? x.sentAdmin : x.sentTo}
          </p>
          <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.code}
            <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${field} tabular text-[22px] tracking-[0.4em]`} />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.password}
            <input name="new-password" type="password" autoComplete="new-password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} className={field} />
            <span className="text-[12px] text-s-ink-3">{x.hint}</span>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.again}
            <input name="new-password-2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={field} />
          </label>
          {error && <Err text={error} />}
          <SButton type="submit" variant="primary" size="lg" className="w-full" disabled={busy || code.length !== 6 || !pw}>
            {busy ? <Icon name="progress_activity" size={18} className="animate-spin" /> : x.change}
          </SButton>
          <button type="button" onClick={() => request()} disabled={busy} className="text-[14px] text-s-accent underline underline-offset-2">
            {x.resend}
          </button>
        </form>
      )}

      {step === "done" && (
        <div className="mt-6 flex flex-col gap-4">
          <p className="flex items-center gap-2 text-[17px] font-medium text-s-free">
            <Icon name="check_circle" size={22} fill />
            {x.done}
          </p>
          <p className="text-[15px] text-s-ink-2">{mode === "admin" ? x.doneAdmin : x.doneAccount}</p>
          {mode === "admin" ? (
            onBack && (
              <SButton variant="primary" size="lg" onClick={onBack}>
                {x.back}
              </SButton>
            )
          ) : (
            <Link href="/login" className="inline-flex min-h-14 items-center justify-center rounded-[10px] bg-s-accent px-6 text-[16px] font-medium text-s-on-accent">
              {x.login}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function Err({ text }: { text: string }) {
  return (
    <p role="alert" className="flex items-center gap-2 text-[14px] text-s-danger">
      <Icon name="error" size={18} />
      {text}
    </p>
  );
}
