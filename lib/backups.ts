import { spawn } from "node:child_process";
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Automatic database backups, run by the app itself every night (see instrumentation.ts) with scripts/backup.mjs.
 * Files live in BACKUP_DIR (default ./backups): daily/ (the last 7 at least), weekly/, monthly/. The platform panel lists and downloads them.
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

const shared = globalThis as unknown as { __nakloBackupRunning?: boolean };

/** Run the backup script once (never two at the same time). Resolves with the result, never throws. */
export function runBackup(): Promise<{ ok: boolean; error?: string }> {
  if (shared.__nakloBackupRunning) return Promise.resolve({ ok: false, error: "A backup is already running." });
  shared.__nakloBackupRunning = true;
  return new Promise((resolve) => {
    let out = "";
    const child = spawn(process.execPath, [path.join(root, "scripts", "backup.mjs")], { cwd: root, env: process.env, windowsHide: true });
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => {
      shared.__nakloBackupRunning = false;
      resolve({ ok: false, error: e.message });
    });
    child.on("close", (code) => {
      shared.__nakloBackupRunning = false;
      resolve(code === 0 ? { ok: true } : { ok: false, error: out.trim().split("\n").slice(-2).join(" ").slice(0, 300) || `exit ${code}` });
    });
  });
}

/** Called by the scheduler: back up when the newest daily file is more than 23 hours old (and it is after 03:00), or more than 36 hours old. */
export async function backupIfDue(): Promise<void> {
  const newest = listBackups().find((b) => b.kind === "daily");
  const age = newest ? Date.now() - new Date(newest.at).getTime() : Infinity;
  const due = age > 36 * 3_600_000 || (age > 23 * 3_600_000 && new Date().getHours() >= 3);
  if (!due) return;
  const r = await runBackup();
  if (!r.ok) console.error("[BACKUP]", new Error(r.error ?? "backup failed"));
}
