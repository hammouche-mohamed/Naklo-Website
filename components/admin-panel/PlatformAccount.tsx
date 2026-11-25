"use client";

import { useState } from "react";
import { SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
const fieldCls = "mt-1.5 block h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink focus:border-s-accent focus:outline-none";

/** A platform user changes their own sign-in password (this also clears the "temporary password" notice). */
export default function PlatformAccount({ email, temp, onChanged }: { email: string; temp: boolean; onChanged: () => void }) {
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

  return (
    <section className="mt-6 max-w-[28rem] space-y-4 rounded-[16px] border border-s-line bg-s-surface p-5">
      <h2 className="font-dish text-[26px] leading-none">Mon compte</h2>
      <p className="text-[13px] text-s-ink-3">{email}</p>
      {temp && <p className="rounded-[10px] border border-s-danger/40 bg-s-danger-soft px-3 py-2 text-[13px] text-s-danger">Votre mot de passe est provisoire : choisissez le vôtre maintenant.</p>}
      <form className="grid gap-3" onSubmit={submit}>
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <label className="block text-[13px] text-s-ink-2">Mot de passe actuel<input type="password" autoComplete="current-password" className={fieldCls} value={cur} onChange={(e) => setCur(e.target.value)} /></label>
        <label className="block text-[13px] text-s-ink-2">Nouveau mot de passe (8 caractères minimum)<input type="password" autoComplete="new-password" minLength={8} className={fieldCls} value={next} onChange={(e) => setNext(e.target.value)} /></label>
        <label className="block text-[13px] text-s-ink-2">Répétez-le<input type="password" autoComplete="new-password" className={fieldCls} value={again} onChange={(e) => setAgain(e.target.value)} /></label>
        {error && <p role="alert" className="text-[13px] text-s-danger">{error}</p>}
        <div>
          <SButton type="submit" variant="primary" disabled={busy || !cur || next.length < 8}>Enregistrer</SButton>
        </div>
      </form>
      {toast.node}
    </section>
  );
}
