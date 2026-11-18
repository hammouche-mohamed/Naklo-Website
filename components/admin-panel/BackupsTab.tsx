"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";

interface BackupFile {
  name: string;
  kind: "daily" | "weekly" | "monthly";
  bytes: number;
  at: string;
}
interface BackupInfo {
  files: BackupFile[];
  totalBytes: number;
  status: { time: string; ok: boolean; error?: string } | null;
  auto: boolean;
  health: { auto: boolean; every: number; keep: number; warn: number; warnCustom: boolean; lastAt: string | null; ageDays: number | null; overdue: boolean };
  folder: string;
  copyTo: boolean;
}

const when = (iso: string) => new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", numberingSystem: "latn" }).format(new Date(iso));
const size = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);
const KIND = { daily: "Quotidienne", weekly: "Hebdomadaire", monthly: "Mensuelle" } as const;

/** Backups: make one now (by hand), download it, keep it off this server. The newest few stay here; a warning appears when the last one is old. */
export default function BackupsTab() {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [info, setInfo] = useState<BackupInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ auto: false, every: "15", keep: "3", warn: "" });

  const load = useCallback(async () => {
    const r = await fetch("/api/admin-panel/backups", { cache: "no-store" });
    if (r.ok) {
      const d: BackupInfo = await r.json();
      setInfo(d);
      setForm({ auto: d.health.auto, every: String(d.health.every === 1 && !d.health.auto ? 15 : d.health.every), keep: String(d.health.keep), warn: d.health.warnCustom ? String(d.health.warn) : "" });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const runNow = async () => {
    if (!(await confirm({ title: "Lancer une sauvegarde maintenant ?", body: `Une copie complète de la base est créée. Seules les ${info?.health.keep ?? 3} plus récentes restent sur le serveur : téléchargez celle-ci ensuite.`, confirmLabel: "Sauvegarder" }))) return;
    setBusy(true);
    const r = await fetch("/api/admin-panel/backups", { method: "POST" });
    setBusy(false);
    if (r.ok) toast.show("Sauvegarde terminée");
    else toast.show((await r.json().catch(() => ({}))).error ?? "Échec de la sauvegarde");
    load();
  };

  const saveSettings = async () => {
    const summary = form.auto ? `Automatique : une sauvegarde tous les ${form.every} jour(s), on garde les ${form.keep} dernières.` : `Manuelle : on garde les ${form.keep} dernières.`;
    if (!(await confirm({ title: "Enregistrer ces réglages de sauvegarde ?", body: `${summary} Effet immédiat, sans redémarrage.`, confirmLabel: "Enregistrer" }))) return;
    setBusy(true);
    const r = await fetch("/api/admin-panel/backups", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ auto: form.auto, everyDays: Number(form.every), keep: Number(form.keep), warnDays: form.warn.trim() === "" ? null : Number(form.warn) }) });
    setBusy(false);
    if (r.ok) toast.show("Réglages enregistrés");
    else toast.show((await r.json().catch(() => ({}))).error ?? "Échec");
    load();
  };

  const download = async (f: BackupFile) => {
    if (!(await confirm({ title: "Télécharger cette sauvegarde ?", body: "Elle contient les données de tous les restaurants (clients, commandes, comptes). Gardez le fichier en lieu sûr.", confirmLabel: "Télécharger" }))) return;
    window.location.href = `/api/admin-panel/backups/${f.kind}/${encodeURIComponent(f.name)}`;
  };

  if (!info) return <div className="mt-5 h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;

  const newest = info.files.find((f) => f.kind === "daily");
  const stale = info.health.overdue;

  return (
    <section className="mt-5 space-y-4">
      <div className={`flex flex-wrap items-center gap-3 rounded-[14px] border px-4 py-3 ${stale ? "border-s-danger bg-s-danger-soft" : "border-s-line bg-s-surface"}`}>
        <Icon name={stale ? "warning" : "verified"} size={22} className={stale ? "text-s-danger" : "text-s-free"} />
        <div className="min-w-0 flex-1 text-[14px]">
          <p className="font-medium">{!newest ? "Aucune sauvegarde pour le moment" : stale ? `Sauvegarde trop ancienne : ${when(newest.at)} (il y a ${info.health.ageDays} j, seuil ${info.health.warn} j)` : `Dernière sauvegarde : ${when(newest.at)}`}</p>
          <p className="text-[12px] text-s-ink-3">
            {info.auto ? `Automatique tous les ${info.health.every} jour(s), après 03h00.` : "Manuelle : lancez-la vous-même, puis téléchargez le fichier."} Les {info.health.keep} plus récentes sont gardées. {info.files.length} fichier(s), {size(info.totalBytes)}.
            {!info.copyTo && " Pas de copie sur un second disque (BACKUP_COPY_TO)."}
          </p>
          {info.status && !info.status.ok && <p className="mt-1 text-[12px] text-s-danger">Dernier essai échoué : {info.status.error}</p>}
        </div>
        <SButton onClick={runNow} disabled={busy}>
          <Icon name="backup" size={18} />
          {busy ? "En cours…" : "Sauvegarder maintenant"}
        </SButton>
      </div>

      <div className="rounded-[14px] border border-s-line bg-s-surface p-4">
        <p className="s-label text-s-ink-3">Réglages</p>
        <label className="mt-3 flex items-start gap-3 text-[14px]">
          <input type="checkbox" checked={form.auto} onChange={(e) => setForm({ ...form, auto: e.target.checked })} className="mt-1 h-4 w-4" />
          <span>
            <span className="block font-medium">Sauvegarde automatique</span>
            <span className="block text-[12px] text-s-ink-3">Désactivée : vous lancez les sauvegardes vous-même et téléchargez le fichier.</span>
          </span>
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {([
            ["every", "Tous les (jours)", "si automatique"],
            ["keep", "Garder les (dernières)", "les plus anciennes sont supprimées"],
            ["warn", "Alerter après (jours)", "vide = automatique"],
          ] as const).map(([k, label, hint]) => (
            <label key={k} className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {label}
              <input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value.replace(/\D/g, "").slice(0, 3) })} inputMode="numeric" className="h-11 rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] focus:border-s-accent focus:outline-none" />
              <span className="text-[11px] text-s-ink-3">{hint}</span>
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SButton variant="primary" onClick={saveSettings} disabled={busy || !form.every || !form.keep}>Enregistrer</SButton>
          <p className="text-[12px] text-s-ink-3">Le dossier, la copie sur un second disque et le chemin de mysqldump se règlent dans le fichier .env du serveur.</p>
        </div>
      </div>

      {info.files.length === 0 ? (
        <Empty icon="backup" title="Pas encore de sauvegarde" body="Lancez la première maintenant, puis téléchargez-la et gardez-la ailleurs que sur ce serveur." />
      ) : (
        <ul className="divide-y divide-s-line rounded-[14px] border border-s-line">
          {info.files.map((f) => (
            <li key={`${f.kind}-${f.name}`} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Icon name="database" size={20} className="text-s-ink-3" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{f.name}</span>
                <span className="block text-[12px] text-s-ink-3">
                  {KIND[f.kind]} · {when(f.at)} · {size(f.bytes)}
                </span>
              </span>
              <SButton size="sm" onClick={() => download(f)}>
                <Icon name="download" size={16} />
                Télécharger
              </SButton>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[12px] text-s-ink-3">Fichiers sur le serveur : {info.folder}. Seules les plus récentes sont gardées ici (une vieille copie est un risque). Téléchargez chaque sauvegarde et gardez-la hors du serveur.</p>
      {toast.node}
    </section>
  );
}
