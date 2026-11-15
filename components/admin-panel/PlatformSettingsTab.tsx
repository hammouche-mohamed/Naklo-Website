"use client";

import { useEffect, useState } from "react";
import { Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm, useUnsavedChanges, type ConfirmOptions } from "@/lib/confirm";

const field = "h-11 w-full rounded-[10px] border border-s-line bg-s-surface px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

interface S {
  defaultTrialDays: number; healthDays: number; reminderDays: string; summaryMinOrders: number; kitPriceDzd: number;
  smtpHost: string | null; smtpPort: number | null; smtpSecure: boolean; smtpUser: string | null; smtpPassSet: boolean; fromName: string | null; fromEmail: string | null;
  supportName: string | null; supportEmail: string | null; supportPhone: string | null; supportHours: string | null; supportMessage: string | null; supportReplyHours: number; supportWelcome: string | null;
}
interface Form {
  defaultTrialDays: string; healthDays: string; reminderDays: string; summaryMinOrders: string; kitPriceDzd: string;
  smtpHost: string; smtpPort: string; smtpSecure: boolean; smtpUser: string; smtpPass: string; fromName: string; fromEmail: string;
  supportName: string; supportEmail: string; supportPhone: string; supportHours: string; supportMessage: string; supportReplyHours: string; supportWelcome: string;
}

const toForm = (s: S): Form => ({
  defaultTrialDays: String(s.defaultTrialDays), healthDays: String(s.healthDays), reminderDays: s.reminderDays, summaryMinOrders: String(s.summaryMinOrders), kitPriceDzd: String(s.kitPriceDzd ?? 0),
  smtpHost: s.smtpHost ?? "", smtpPort: s.smtpPort ? String(s.smtpPort) : "", smtpSecure: s.smtpSecure, smtpUser: s.smtpUser ?? "", smtpPass: "",
  fromName: s.fromName ?? "", fromEmail: s.fromEmail ?? "",
  supportName: s.supportName ?? "", supportEmail: s.supportEmail ?? "", supportPhone: s.supportPhone ?? "", supportHours: s.supportHours ?? "", supportMessage: s.supportMessage ?? "", supportReplyHours: String(s.supportReplyHours), supportWelcome: s.supportWelcome ?? "",
});

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-s-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-s-ink-3">{hint}</span>}
    </label>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[16px] border border-s-line p-5">
      <h2 className="font-dish text-[24px] leading-none">{title}</h2>
      {sub && <p className="mt-1.5 text-[13px] text-s-ink-3">{sub}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Free trial, e-mail (SMTP), alerts and your support contact: all set here, nothing in the code. */
export default function PlatformSettingsTab() {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [f, setF] = useState<Form | null>(null);
  const [passSet, setPassSet] = useState(false);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [testTo, setTestTo] = useState("");

  const load = async () => {
    const r = await fetch("/api/admin-panel/platform", { cache: "no-store" });
    if (!r.ok) return;
    const s: S = (await r.json()).settings;
    const form = toForm(s);
    setF(form);
    setPassSet(s.smtpPassSet);
    setSaved(JSON.stringify(form));
  };
  useEffect(() => {
    load();
  }, []);
  const dirty = !!f && JSON.stringify(f) !== saved;
  useUnsavedChanges(dirty);

  if (!f) return <div className="mt-5 h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  const save = async () => {
    if (!(await confirm({ title: "Enregistrer les réglages de la plateforme ?", body: "Ils s’appliquent tout de suite (essais, e-mails, support).", confirmLabel: "Enregistrer" }))) return;
    setBusy(true);
    const res = await fetch("/api/admin-panel/platform", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    setBusy(false);
    if (res.ok) {
      toast.show("Réglages enregistrés");
      load();
    } else toast.show("Échec de l’enregistrement", "error");
  };
  const cancel = async () => {
    if (!(await confirm({ title: "Annuler les modifications ?", body: "Les valeurs reviennent à la dernière version enregistrée.", confirmLabel: "Annuler les modifications", danger: true }))) return;
    setF(JSON.parse(saved));
  };
  const post = async (body: { action: string; to?: string }, ask: ConfirmOptions) => {
    if (!(await confirm(ask))) return;
    setBusy(true);
    const res = await fetch("/api/admin-panel/platform", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.show(d.error || "Échec", "error");
    toast.show(body.action === "test" ? "E-mail de test envoyé" : `Rappels : ${d.sent ?? 0} envoyés, ${d.failed ?? 0} échecs${d.notConfigured ? " (e-mail non configuré)" : ""}`);
  };

  return (
    <section className="mt-5 space-y-5">
      <Section title="Essai gratuit et alertes" sub="Durée par défaut de l’essai à l’inscription. Vous pouvez la prolonger pour un restaurant précis depuis sa fiche. Une succursale n’a jamais de nouvel essai.">
        <Row label="Durée de l’essai (jours)" hint="0 = pas d’essai"><input inputMode="numeric" value={f.defaultTrialDays} onChange={set("defaultTrialDays")} className={`${field} tabular`} /></Row>
        <Row label="Alerte « aucune commande » après (jours)"><input inputMode="numeric" value={f.healthDays} onChange={set("healthDays")} className={`${field} tabular`} /></Row>
        <Row label="Résumés par e-mail : à partir de (commandes)" hint="Le résumé de la première semaine et le résumé mensuel ne partent qu'à partir de ce nombre de commandes, pour ne jamais envoyer un bilan décevant."><input inputMode="numeric" value={f.summaryMinOrders} onChange={set("summaryMinOrders")} className={`${field} tabular`} /></Row>
        <Row label="Rappels avant la fin (jours, séparés par une virgule)" hint="Ex. 7,1 : un e-mail 7 jours puis 1 jour avant."><input value={f.reminderDays} onChange={set("reminderDays")} className={`${field} tabular`} /></Row>
      </Section>

      <Section title="E-mails automatiques" sub="Factures, reçus et rappels partent de ce compte SMTP. Tant qu’il n’est pas rempli, rien n’est envoyé et rien ne plante.">
        <Row label="Serveur SMTP"><input value={f.smtpHost} onChange={set("smtpHost")} placeholder="smtp.exemple.com" className={field} /></Row>
        <Row label="Port"><input inputMode="numeric" value={f.smtpPort} onChange={set("smtpPort")} placeholder="587" className={`${field} tabular`} /></Row>
        <Row label="Utilisateur"><input value={f.smtpUser} onChange={set("smtpUser")} autoComplete="off" className={field} /></Row>
        <Row label="Mot de passe" hint={passSet ? "Un mot de passe est enregistré. Laissez vide pour le garder." : undefined}><input type="password" value={f.smtpPass} onChange={set("smtpPass")} autoComplete="new-password" className={field} /></Row>
        <Row label="Nom de l’expéditeur"><input value={f.fromName} onChange={set("fromName")} placeholder="Naklo" className={field} /></Row>
        <Row label="Adresse de l’expéditeur"><input type="email" value={f.fromEmail} onChange={set("fromEmail")} className={field} /></Row>
        <label className="flex items-center gap-2 text-[14px] sm:col-span-2"><input type="checkbox" checked={f.smtpSecure} onChange={set("smtpSecure")} className="h-4 w-4" />Connexion sécurisée directe (SSL, port 465)</label>
        <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
          <div className="min-w-56 flex-1"><Row label="Envoyer un e-mail de test à"><input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} className={field} /></Row></div>
          <SButton disabled={busy || dirty || !testTo} onClick={() => post({ action: "test", to: testTo }, { title: "Envoyer un e-mail de test ?", body: `Un message sera envoyé à ${testTo}.`, confirmLabel: "Envoyer" })}><Icon name="mail" size={18} />Tester</SButton>
          <SButton disabled={busy || dirty} onClick={() => post({ action: "reminders" }, { title: "Lancer les rappels maintenant ?", body: "Les restaurants concernés reçoivent leur e-mail (un seul par échéance).", confirmLabel: "Lancer" })}><Icon name="notifications_active" size={18} />Lancer les rappels</SButton>
        </div>
        {dirty && <p className="text-[12px] text-s-ink-3 sm:col-span-2">Enregistrez d’abord pour tester avec les nouveaux réglages.</p>}
      </Section>

      <Section title="Kit de table (carte NFC + support QR)" sub="Achat unique, le restaurateur le garde : ce n'est pas un abonnement. Quand un restaurant passe à une offre qui autorise plus de tables, vous recevez une tâche « kits à fabriquer » : seulement pour les NOUVELLES tables, ceux des anciennes tables existent déjà.">
        <Row label="Prix d'un kit par table (DA)" hint="0 = sur devis. Sert à calculer la somme à facturer lors d'une montée d'offre."><input inputMode="numeric" value={f.kitPriceDzd} onChange={set("kitPriceDzd")} className={`${field} tabular`} /></Row>
      </Section>

      <Section title="Vos coordonnées pour les restaurateurs" sub="Seuls les propriétaires de restaurant voient ces informations, dans leur page Support. Ni les clients ni le personnel n’y ont accès.">
        <Row label="Nom affiché"><input value={f.supportName} onChange={set("supportName")} className={field} /></Row>
        <Row label="E-mail de support"><input type="email" value={f.supportEmail} onChange={set("supportEmail")} className={field} /></Row>
        <Row label="Téléphone"><input type="tel" value={f.supportPhone} onChange={set("supportPhone")} className={`${field} tabular`} /></Row>
        <Row label="Horaires de réponse"><input value={f.supportHours} onChange={set("supportHours")} placeholder="Dim–jeu, 9h–18h" className={field} /></Row>
        <Row label="Délai de réponse promis (heures)" hint="Affiché aux restaurateurs. Un message resté sans réponse plus longtemps passe en rouge dans votre boîte."><input inputMode="numeric" value={f.supportReplyHours} onChange={set("supportReplyHours")} className={`${field} tabular`} /></Row>
        <label className="block sm:col-span-2"><span className="mb-1.5 block text-[13px] text-s-ink-2">Réponse automatique à un nouveau message</span><textarea value={f.supportWelcome} onChange={set("supportWelcome")} rows={3} placeholder="Bonjour, c’est Mohamed. Je lis chaque message moi-même et je vous réponds sous 24 h." className={`${field} h-auto py-2.5`} /><span className="mt-1 block text-[12px] text-s-ink-3">Envoyée tout de suite en votre nom : le restaurateur sait que son message est arrivé.</span></label>
        <label className="block sm:col-span-2"><span className="mb-1.5 block text-[13px] text-s-ink-2">Message d’accueil</span><textarea value={f.supportMessage} onChange={set("supportMessage")} rows={3} className={`${field} h-auto py-2.5`} /></label>
      </Section>

      <div className="sticky bottom-3 flex justify-end gap-2">
        <SButton disabled={!dirty || busy} onClick={cancel}>Annuler</SButton>
        <SButton variant="primary" disabled={!dirty || busy} onClick={save}>Enregistrer</SButton>
      </div>
    </section>
  );
}
