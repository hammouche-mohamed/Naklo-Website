"use client";

import { useState } from "react";
import { Card, useAdmin } from "@/components/admin/AdminShell";
import { SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

const TXT = {
  fr: {
    title: "Mot de passe de connexion",
    hint: "Celui que vous tapez avec votre e-mail pour ouvrir l'application. Le changer déconnecte les autres appareils.",
    current: "Mot de passe actuel",
    next: "Nouveau mot de passe (8 caractères minimum)",
    again: "Répétez le nouveau mot de passe",
    mismatch: "Les deux mots de passe sont différents.",
    tooShort: "Le nouveau mot de passe doit contenir au moins 8 caractères.",
    sameAsCurrent: "Le nouveau mot de passe doit être différent de l'actuel.",
    missingCur: "Saisissez votre mot de passe actuel.",
    save: "Changer le mot de passe",
    cfTitle: "Changer votre mot de passe de connexion ?",
    cfBody: "Les autres appareils connectés seront déconnectés.",
    cfBtn: "Changer",
    done: "Mot de passe changé",
    temp: "Ce mot de passe a été créé par l'équipe Naklo : changez-le.",
    show: "Afficher",
    hide: "Masquer",
    emailTitle: "E-mail de connexion",
    emailHint: "Adresse utilisée pour vous connecter et recevoir les notifications.",
    newEmail: "Nouvelle adresse e-mail",
    emailSave: "Changer l'e-mail",
    emailDone: "E-mail modifié",
    emailBad: "Saisissez une adresse e-mail valide.",
  },
  en: {
    title: "Sign-in password",
    hint: "The one you type with your e-mail to open the app. Changing it signs the other devices out.",
    current: "Current password",
    next: "New password (at least 8 characters)",
    again: "Repeat the new password",
    mismatch: "The two passwords are different.",
    tooShort: "The new password must be at least 8 characters.",
    sameAsCurrent: "The new password must be different from the current one.",
    missingCur: "Enter your current password.",
    save: "Change the password",
    cfTitle: "Change your sign-in password?",
    cfBody: "The other signed-in devices will be signed out.",
    cfBtn: "Change",
    done: "Password changed",
    temp: "This password was made by the Naklo team: change it.",
    show: "Show",
    hide: "Hide",
    emailTitle: "Sign-in e-mail",
    emailHint: "Address used to sign in and receive notifications.",
    newEmail: "New e-mail address",
    emailSave: "Change e-mail",
    emailDone: "E-mail updated",
    emailBad: "Enter a valid e-mail address.",
  },
  ar: {
    title: "كلمة مرور الدخول",
    hint: "التي تكتبها مع بريدك الإلكتروني لفتح التطبيق. تغييرها يُخرج الأجهزة الأخرى.",
    current: "كلمة المرور الحالية",
    next: "كلمة المرور الجديدة (8 أحرف على الأقل)",
    again: "أعد كتابة كلمة المرور الجديدة",
    mismatch: "كلمتا المرور مختلفتان.",
    tooShort: "يجب أن تحتوي كلمة المرور الجديدة على 8 أحرف على الأقل.",
    sameAsCurrent: "يجب أن تختلف كلمة المرور الجديدة عن الحالية.",
    missingCur: "أدخل كلمة المرور الحالية.",
    save: "تغيير كلمة المرور",
    cfTitle: "تغيير كلمة مرور الدخول؟",
    cfBody: "ستُخرَج الأجهزة الأخرى المتصلة.",
    cfBtn: "تغيير",
    done: "تم تغيير كلمة المرور",
    temp: "أنشأ فريق Naklo كلمة المرور هذه: غيّرها.",
    show: "إظهار",
    hide: "إخفاء",
    emailTitle: "البريد الإلكتروني للدخول",
    emailHint: "العنوان المستخدم لتسجيل الدخول واستلام الإشعارات.",
    newEmail: "البريد الإلكتروني الجديد",
    emailSave: "تغيير البريد",
    emailDone: "تم تحديث البريد",
    emailBad: "أدخل بريدًا إلكترونيًا صالحًا.",
  },
} as const;

const field = "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink focus:border-s-accent focus:outline-none";

function PwInput({ value, onChange, autoComplete, minLength, show, onToggle, showLabel, hideLabel }: { value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number; show: boolean; onToggle: () => void; showLabel: string; hideLabel: string }) {
  return (
    <span className="relative block">
      <input type={show ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} value={value} onChange={(e) => onChange(e.target.value)} className={`${field} pe-20`} />
      <button type="button" onClick={onToggle} className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded-[8px] px-2.5 py-1.5 text-[12px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
        {show ? hideLabel : showLabel}
      </button>
    </span>
  );
}

/** Settings: the owner changes the sign-in password or e-mail. */
export default function AccountPasswordCard() {
  const { lang } = useStaffT();
  const x = TXT[lang];
  const { restaurant, reload } = useAdmin();
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [tempCleared, setTempCleared] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [emailPw, setEmailPw] = useState("");
  const [showEmailPw, setShowEmailPw] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    if (!cur) return setError(x.missingCur);
    if (next.length < 8) return setError(x.tooShort);
    if (next === cur) return setError(x.sameAsCurrent);
    if (next !== again) return setError(x.mismatch);
    if (!(await confirm({ title: x.cfTitle, body: x.cfBody, confirmLabel: x.cfBtn }))) return;
    setBusy(true);
    try {
      const r = await fetch("/api/admin/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ current: cur, next }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setError(d.error ?? "Error");
      toast.show(x.done);
      setSaved(true);
      setTempCleared(true);
      setCur("");
      setNext("");
      setAgain("");
      await reload();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError("");
    const cleaned = newEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleaned)) return setEmailError(x.emailBad);
    if (!emailPw) return setEmailError(x.missingCur);
    setEmailBusy(true);
    try {
      const r = await fetch("/api/admin/account/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: cleaned, password: emailPw }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setEmailError(d.error ?? "Error");
      toast.show(x.emailDone);
      setNewEmail("");
      setEmailPw("");
      reload();
    } finally {
      setEmailBusy(false);
    }
  };

  const hintReason = next.length > 0 && next.length < 8 ? x.tooShort : again.length > 0 && next !== again ? x.mismatch : cur && next && next === cur ? x.sameAsCurrent : "";

  return (
    <div id="account" className="grid gap-6">
      <Card title={x.title}>
        <form className="grid gap-4 p-5" onSubmit={submit} noValidate>
          <p className="text-[13px] leading-relaxed text-s-ink-2">{x.hint}</p>
          {restaurant?.passwordTemp && !tempCleared && <p className="rounded-[10px] border border-s-danger/40 bg-s-danger-soft px-3 py-2 text-[13px] text-s-danger">{x.temp}</p>}
          <input type="text" name="username" autoComplete="username" value={restaurant?.slug ?? ""} readOnly hidden />
          <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.current}
            <PwInput value={cur} onChange={setCur} autoComplete="current-password" show={showPw} onToggle={() => setShowPw((v) => !v)} showLabel={x.show} hideLabel={x.hide} />
          </label>
          <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.next}
            <PwInput value={next} onChange={setNext} autoComplete="new-password" minLength={8} show={showPw} onToggle={() => setShowPw((v) => !v)} showLabel={x.show} hideLabel={x.hide} />
          </label>
          <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.again}
            <PwInput value={again} onChange={setAgain} autoComplete="new-password" show={showPw} onToggle={() => setShowPw((v) => !v)} showLabel={x.show} hideLabel={x.hide} />
          </label>
          {(error || hintReason) && (
            <p role="alert" className="text-[13px] text-s-danger">
              {error || hintReason}
            </p>
          )}
          {saved && !error && !hintReason && (
            <p role="status" className="rounded-[10px] border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-700 dark:text-emerald-300">
              {x.done}
            </p>
          )}
          <div>
            <SButton type="submit" variant="primary" disabled={busy}>
              {x.save}
            </SButton>
          </div>
        </form>
      </Card>

      <Card title={x.emailTitle}>
        <form className="grid gap-4 p-5" onSubmit={submitEmail} noValidate>
          <p className="text-[13px] leading-relaxed text-s-ink-2">{x.emailHint}</p>
          <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.newEmail}
            <input type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={field} />
          </label>
          <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.current}
            <PwInput value={emailPw} onChange={setEmailPw} autoComplete="current-password" show={showEmailPw} onToggle={() => setShowEmailPw((v) => !v)} showLabel={x.show} hideLabel={x.hide} />
          </label>
          {emailError && (
            <p role="alert" className="text-[13px] text-s-danger">
              {emailError}
            </p>
          )}
          <div>
            <SButton type="submit" variant="primary" disabled={emailBusy}>
              {x.emailSave}
            </SButton>
          </div>
        </form>
      </Card>
      {toast.node}
    </div>
  );
}
