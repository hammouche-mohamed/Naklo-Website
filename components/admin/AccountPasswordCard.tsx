"use client";

import { useState } from "react";
import { Card, useAdmin } from "@/components/admin/AdminShell";
import { SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

const TXT = {
  fr: { title: "Mot de passe de connexion", hint: "Celui que vous tapez avec votre e-mail pour ouvrir l'application. Le changer déconnecte les autres appareils.", current: "Mot de passe actuel", next: "Nouveau mot de passe (8 caractères minimum)", again: "Répétez le nouveau mot de passe", mismatch: "Les deux mots de passe sont différents.", save: "Changer le mot de passe", cfTitle: "Changer votre mot de passe de connexion ?", cfBody: "Les autres appareils connectés seront déconnectés.", cfBtn: "Changer", done: "Mot de passe changé", temp: "Ce mot de passe a été créé par l'équipe Naklo : changez-le." },
  en: { title: "Sign-in password", hint: "The one you type with your e-mail to open the app. Changing it signs the other devices out.", current: "Current password", next: "New password (at least 8 characters)", again: "Repeat the new password", mismatch: "The two passwords are different.", save: "Change the password", cfTitle: "Change your sign-in password?", cfBody: "The other signed-in devices will be signed out.", cfBtn: "Change", done: "Password changed", temp: "This password was made by the Naklo team: change it." },
  ar: { title: "كلمة مرور الدخول", hint: "التي تكتبها مع بريدك الإلكتروني لفتح التطبيق. تغييرها يُخرج الأجهزة الأخرى.", current: "كلمة المرور الحالية", next: "كلمة المرور الجديدة (8 أحرف على الأقل)", again: "أعد كتابة كلمة المرور الجديدة", mismatch: "كلمتا المرور مختلفتان.", save: "تغيير كلمة المرور", cfTitle: "تغيير كلمة مرور الدخول؟", cfBody: "ستُخرَج الأجهزة الأخرى المتصلة.", cfBtn: "تغيير", done: "تم تغيير كلمة المرور", temp: "أنشأ فريق Naklo كلمة المرور هذه: غيّرها." },
} as const;
const field = "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink focus:border-s-accent focus:outline-none";

/** Settings: the owner changes the password they sign in with (this also clears the "temporary access" alert). */
export default function AccountPasswordCard() {
  const { lang } = useStaffT();
  const x = TXT[lang];
  const { restaurant, reload } = useAdmin();
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (next !== again) return setError(x.mismatch);
    if (!(await confirm({ title: x.cfTitle, body: x.cfBody, confirmLabel: x.cfBtn }))) return;
    setBusy(true);
    try {
      const r = await fetch("/api/admin/account/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current: cur, next }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setError(d.error ?? "Error");
      toast.show(x.done);
      setCur("");
      setNext("");
      setAgain("");
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="account">
      <Card title={x.title}>
        <form className="grid gap-4 p-5" onSubmit={submit}>
          <p className="text-[13px] leading-relaxed text-s-ink-2">{x.hint}</p>
          {restaurant?.passwordTemp && <p className="rounded-[10px] border border-s-danger/40 bg-s-danger-soft px-3 py-2 text-[13px] text-s-danger">{x.temp}</p>}
          <input type="text" name="username" autoComplete="username" value={restaurant?.slug ?? ""} readOnly hidden />
          <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.current}
            <input type="password" name="current-password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} className={field} />
          </label>
          <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.next}
            <input type="password" name="new-password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} className={field} />
          </label>
          <label className="flex max-w-[24rem] flex-col gap-1.5 text-[13px] text-s-ink-2">
            {x.again}
            <input type="password" name="new-password-2" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
          </label>
          {error && (
            <p role="alert" className="text-[13px] text-s-danger">
              {error}
            </p>
          )}
          <div>
            <SButton type="submit" variant="primary" disabled={busy || !cur || next.length < 8}>
              {x.save}
            </SButton>
          </div>
        </form>
      </Card>
      {toast.node}
    </div>
  );
}
