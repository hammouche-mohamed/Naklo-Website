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
  folder: string;
  copyTo: boolean;
}

const when = (iso: string) => new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", numberingSystem: "latn" }).format(new Date(iso));
const size = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);
const KIND = { daily: "Quotidienne", weekly: "Hebdomadaire", monthly: "Mensuelle" } as const;

/** Nightly automatic backups: the last 7 days are always kept. Download any of them, or make one now. */
export default function BackupsTab() {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [info, setInfo] = useState<BackupInfo | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin-panel/backups", { cache: "no-store" });
    if (r.ok) setInfo(await r.json());
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const runNow = async () => {
    if (!(await confirm({ title: "Lancer une sauvegarde maintenant ?", body: "Une copie complète de la base est créée. Les sauvegardes de plus de 14 jours sont supprimées automatiquement.", confirmLabel: "Sauvegarder" }))) return;
    setBusy(true);
    const r = await fetch("/api/admin-panel/backups", { method: "POST" });
    setBusy(false);
    if (r.ok) toast.show("Sauvegarde terminée");
    else toast.show((await r.json().catch(() => ({}))).error ?? "Échec de la sauvegarde");
    load();
  };

  const download = async (f: BackupFile) => {
    if (!(await confirm({ title: "Télécharger cette sauvegarde ?", body: "Elle contient les données de tous les restaurants (clients, commandes, comptes). Gardez le fichier en lieu sûr.", confirmLabel: "Télécharger" }))) return;
    window.location.href = `/api/admin-panel/backups/${f.kind}/${encodeURIComponent(f.name)}`;
  };

  if (!info) return <div className="mt-5 h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;

  const newest = info.files.find((f) => f.kind === "daily");
  const stale = !newest || Date.now() - new Date(newest.at).getTime() > 36 * 3_600_000;

  return (
    <section className="mt-5 space-y-4">
      <div className={`flex flex-wrap items-center gap-3 rounded-[14px] border px-4 py-3 ${stale ? "border-s-danger bg-s-danger-soft" : "border-s-line bg-s-surface"}`}>
        <Icon name={stale ? "warning" : "verified"} size={22} className={stale ? "text-s-danger" : "text-s-free"} />
        <div className="min-w-0 flex-1 text-[14px]">
          <p className="font-medium">{stale ? "Aucune sauvegarde récente" : `Dernière sauvegarde : ${when(newest!.at)}`}</p>
          <p className="text-[12px] text-s-ink-3">
            {info.auto ? "Automatique chaque nuit (après 03h00)." : "Automatique désactivée sur ce serveur (mode développement)."} {info.files.length} fichier(s), {size(info.totalBytes)}.
            {!info.copyTo && " Pas de copie sur un second disque (BACKUP_COPY_TO)."}
          </p>
          {info.status && !info.status.ok && <p className="mt-1 text-[12px] text-s-danger">Dernier essai échoué : {info.status.error}</p>}
        </div>
        <SButton onClick={runNow} disabled={busy}>
          <Icon name="backup" size={18} />
          {busy ? "En cours…" : "Sauvegarder maintenant"}
        </SButton>
      </div>

      {info.files.length === 0 ? (
        <Empty icon="backup" title="Pas encore de sauvegarde" body="La première est créée automatiquement la nuit. Vous pouvez aussi en lancer une maintenant." />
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
      <p className="text-[12px] text-s-ink-3">Fichiers sur le serveur : {info.folder}. Les sauvegardes de plus de 14 jours sont supprimées automatiquement (par sécurité) ; les 7 plus récentes sont toujours gardées.</p>
      {toast.node}
    </section>
  );
}
