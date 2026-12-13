import { spawn } from "node:child_process";
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { getPlatformSettings } from "@/lib/platform";
import { acquireLock } from "@/lib/distributedLock";

/**
 * Database backups made with scripts/backup.mjs: by hand from the platform panel, or automatically when BACKUP_AUTO=1 (see instrumentation.ts).
 * Files live in BACKUP_DIR (default ./backups): daily/ (the newest BACKUP_KEEP), weekly/, monthly/. The platform panel lists and downloads them.
 *
 * The settings (automatic on/off, every N days, keep N, warn after N days) are set in the platform panel > Sauvegardes.
 * Until you save them there, the .env gives the starting values: BACKUP_AUTO=1, BACKUP_EVERY_DAYS (default 1), BACKUP_KEEP (default 3), BACKUP_WARN_DAYS.
 * Where the files go (BACKUP_DIR, BACKUP_COPY_TO, MYSQLDUMP_PATH) belongs to the server and stays in the .env.
 */
const root = process.cwd();
export const backupDir = () => path.resolve(root, process.env.BACKUP_DIR || "backups");
const KINDS = ["daily", "weekly", "monthly"] as const;
export type BackupKind = (typeof KINDS)[number];
const NAME = /^naklo-[0-9A-Za-z-]+\.sql\.gz$/;

export interface BackupFile {
  name: string;
  kind: BackupKind;
  bytes: number;
  at: string;
}

export function listBackups(): BackupFile[] {
  const out: BackupFile[] = [];
  for (const kind of KINDS) {
    const dir = path.join(backupDir(), kind);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (!NAME.test(name)) continue;
      const st = statSync(path.join(dir, name));
      out.push({ name, kind, bytes: st.size, at: st.mtime.toISOString() });
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

/** The last run's outcome (written by the script). */
export function lastStatus(): { time: string; ok: boolean; error?: string; steps?: string[] } | null {
  try {
    return JSON.parse(readFileSync(path.join(backupDir(), "latest.json"), "utf8"));
  } catch {
    return null;
  }
}

/** A real file in the backup folders, or null: the name is checked against a strict pattern (no paths, no "..") before any disk access. */
export function backupPath(kind: string, name: string): string | null {
  if (!(KINDS as readonly string[]).includes(kind) || !NAME.test(name)) return null;
  const p = path.join(backupDir(), kind, name);
  return existsSync(p) ? p : null;
}
export const openBackup = (p: string) => createReadStream(p);

/** The settings that apply now: the panel's if saved there, else the .env, else the defaults. */
export async function backupSettings() {
  const p = await getPlatformSettings().catch(() => null);
  const num = (v: unknown, d: number) => Math.max(1, Math.round(Number(v) || d));
  const auto = p?.backupAuto ?? process.env.BACKUP_AUTO === "1";
  const every = num(p?.backupEveryDays ?? process.env.BACKUP_EVERY_DAYS, 1);
  const warnSaved = p?.backupWarnDays ?? (process.env.BACKUP_WARN_DAYS ? Number(process.env.BACKUP_WARN_DAYS) : null);
  return { auto, every, keep: num(p?.backupKeep ?? process.env.BACKUP_KEEP, 3), warn: warnSaved ? num(warnSaved, 7) : auto ? every + 3 : 7, warnCustom: !!warnSaved };
}

/** How fresh the newest backup is, against the warning threshold. */
export async function backupHealth() {
  const s = await backupSettings();
  const newest = listBackups()[0] ?? null;
  const ageDays = newest ? (Date.now() - new Date(newest.at).getTime()) / 86_400_000 : null;
  return { ...s, lastAt: newest?.at ?? null, ageDays: ageDays === null ? null : Math.floor(ageDays), overdue: ageDays === null || ageDays > s.warn };
}

const shared = globalThis as unknown as { __nakloBackupRunning?: boolean };

/** Run the backup script once (never two at the same time). Resolves with the result, never throws. */
export async function runBackup(): Promise<{ ok: boolean; error?: string }> {
  if (shared.__nakloBackupRunning) return { ok: false, error: "A backup is already running." };
  const lock = await acquireLock("backup:create", 30 * 60_000);
  if (!lock.acquired) return { ok: false, error: "A backup is already running on another worker." };
  shared.__nakloBackupRunning = true;
  const { keep } = await backupSettings();
  return new Promise((resolve) => {
    let out = "";
    const child = spawn(process.execPath, [path.join(root, "scripts", "backup.mjs")], { cwd: root, env: { ...process.env, BACKUP_KEEP: String(keep) }, windowsHide: true });
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => {
      shared.__nakloBackupRunning = false;
      resolve({ ok: false, error: e.message });
    });
    child.on("close", (code) => {
      shared.__nakloBackupRunning = false;
      void lock.release();
      resolve(code === 0 ? { ok: true } : { ok: false, error: out.trim().split("\n").slice(-2).join(" ").slice(0, 300) || `exit ${code}` });
    });
  });
}

/** Called by the scheduler: back up when the newest daily file is one period old (and it is after 03:00), or a day and a half over. */
export async function backupIfDue(): Promise<void> {
  const { auto, every } = await backupSettings();
  if (!auto) return;
  const newest = listBackups().find((b) => b.kind === "daily");
  const age = newest ? Date.now() - new Date(newest.at).getTime() : Infinity;
  const due = age > (every * 24 + 12) * 3_600_000 || (age > (every * 24 - 1) * 3_600_000 && new Date().getHours() >= 3);
  if (!due) return;
  const r = await runBackup();
  if (!r.ok) console.error("[BACKUP]", new Error(r.error ?? "backup failed"));
}
