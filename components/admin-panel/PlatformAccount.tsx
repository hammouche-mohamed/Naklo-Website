"use client";

import { useState } from "react";
import { SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
const fieldCls = "mt-1.5 block h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink focus:border-s-accent focus:outline-none";

function PwField({ value, onChange, autoComplete, minLength, show, onToggle }: { value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number; show: boolean; onToggle: () => void }) {
  return (
    <span className="relative block">
      <input type={show ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} className={`${fieldCls} pe-20`} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={onToggle} className="absolute end-1.5 top-1/2 mt-[3px] -translate-y-1/2 rounded-[8px] px-2.5 py-1.5 text-[12px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink">
        {show ? "Masquer" : "Afficher"}
      </button>
    </span>
  );
}

/** A platform user changes their own sign-in password or e-mail. */
export default function PlatformAccount({ email, temp, onChanged }: { email: string; temp: boolean; onChanged: () => void }) {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [newEmail, setNewEmail] = useState("");
  const [emailPw, setEmailPw] = useState("");
  const [showEmailPw, setShowEmailPw] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!cur) return setError("Saisissez votre mot de passe actuel.");
    if (next.length < 8) return setError("Le nouveau mot de passe doit contenir au moins 8 caractères.");
    if (next === cur) return setError("Le nouveau mot de passe doit être différent de l’actuel.");
    if (next !== again) return setError("Les deux mots de passe ne sont pas identiques.");
    if (!(await confirm({ title: "Changer le mot de passe ?", body: "Vos autres appareils seront déconnectés.", confirmLabel: "Changer" }))) return;
    setBusy(true);
    try {
      const r = await fetch("/api/admin-panel/account/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current: cur, next }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setError(d.error ?? "Échec");
      toast.show("Mot de passe changé");
      setCur("");
      setNext("");
      setAgain("");
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError("");
    const cleaned = newEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleaned)) return setEmailError("Adresse e-mail invalide.");
    if (!emailPw) return setEmailError("Saisissez votre mot de passe actuel.");
    setEmailBusy(true);
    try {
      const r = await fetch("/api/admin-panel/account/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: cleaned, password: emailPw }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setEmailError(d.error ?? "Échec");
      toast.show("Adresse e-mail modifiée");
      setNewEmail("");
      setEmailPw("");
      onChanged();
    } finally {
      setEmailBusy(false);
    }
  };

  const hintReason = next.length > 0 && next.length < 8 ? "8 caractères minimum." : again.length > 0 && next !== again ? "Les deux mots de passe ne sont pas identiques." : cur && next && next === cur ? "Le nouveau mot de passe doit être différent de l’actuel." : "";

  return (
    <div className="mt-6 grid max-w-[28rem] gap-6">
      <section className="space-y-4 rounded-[16px] border border-s-line bg-s-surface p-5">
        <h2 className="font-dish text-[26px] leading-none">Mon compte</h2>
        <p className="text-[13px] text-s-ink-3">{email}</p>
        {temp && <p className="rounded-[10px] border border-s-danger/40 bg-s-danger-soft px-3 py-2 text-[13px] text-s-danger">Votre mot de passe est provisoire : choisissez le vôtre maintenant.</p>}
        <form className="grid gap-3" onSubmit={submit} noValidate>
          <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
          <label className="block text-[13px] text-s-ink-2">
            Mot de passe actuel
            <PwField value={cur} onChange={setCur} autoComplete="current-password" show={showPw} onToggle={() => setShowPw((v) => !v)} />
          </label>
          <label className="block text-[13px] text-s-ink-2">
            Nouveau mot de passe (8 caractères minimum)
            <PwField value={next} onChange={setNext} autoComplete="new-password" minLength={8} show={showPw} onToggle={() => setShowPw((v) => !v)} />
          </label>
          <label className="block text-[13px] text-s-ink-2">
            Répétez-le
            <PwField value={again} onChange={setAgain} autoComplete="new-password" show={showPw} onToggle={() => setShowPw((v) => !v)} />
          </label>
          {(error || hintReason) && <p role="alert" className="text-[13px] text-s-danger">{error || hintReason}</p>}
          <div>
            <SButton type="submit" variant="primary" disabled={busy}>Enregistrer</SButton>
          </div>
        </form>
      </section>

      <section className="space-y-4 rounded-[16px] border border-s-line bg-s-surface p-5">
        <h2 className="font-dish text-[22px] leading-none">Changer mon e-mail</h2>
        <form className="grid gap-3" onSubmit={submitEmail} noValidate>
          <label className="block text-[13px] text-s-ink-2">
            Nouvelle adresse e-mail
            <input type="email" autoComplete="email" className={fieldCls} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          </label>
          <label className="block text-[13px] text-s-ink-2">
            Mot de passe actuel
            <PwField value={emailPw} onChange={setEmailPw} autoComplete="current-password" show={showEmailPw} onToggle={() => setShowEmailPw((v) => !v)} />
          </label>
          {emailError && <p role="alert" className="text-[13px] text-s-danger">{emailError}</p>}
          <div>
            <SButton type="submit" variant="primary" disabled={emailBusy}>Changer l’e-mail</SButton>
          </div>
        </form>
      </section>
      {toast.node}
    </div>
  );
}
