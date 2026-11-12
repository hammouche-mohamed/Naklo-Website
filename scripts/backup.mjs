#!/usr/bin/env node
/**
 * Naklo backup: one command, run it every night.
 *
 *   node scripts/backup.mjs            make today's backup, then tidy old ones
 *
 * What it keeps (a "grandfather-father-son" rotation, so storage never grows without limit):
 *   - the last 7 DAILY backups        (backups/daily)
 *   - the last 4 WEEKLY backups       (backups/weekly   - the Sunday one)
 *   - the last 3 MONTHLY backups      (backups/monthly  - the 1st of the month)
 * Photos never change once uploaded (their file names are unique), so they are MIRRORED, not duplicated:
 * only new photos are copied (backups/uploads), and nothing is stored twice.
 *
 * Settings (all optional, in .env):
 *   BACKUP_DIR        where backups go            (default ./backups)
 *   BACKUP_COPY_TO    a SECOND location, e.g. an external drive or a synced cloud folder (strongly recommended)
 *   KEEP_DAYS                                     (default 14: daily backups older than this are DELETED automatically, but the newest 7 always stay)
 *   KEEP_WEEKLY / KEEP_MONTHLY                    (default 0 = off: no long-term copies)
 *   MYSQLDUMP_PATH    full path to mysqldump if it is not on the PATH
 *   UPLOAD_DIR        where photos live (default ./storage/uploads)
 */
import { spawn } from "node:child_process";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, copyFileSync, rmSync, writeFileSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { createGzip, createGunzip } from "node:zlib";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---- read .env without any dependency ----
const env = { ...process.env };
try {
  for (const line of readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}

// never fewer than the last 7 daily backups, whatever .env says
const KEEP_DAYS = Math.max(7, +(env.KEEP_DAYS || 14));
const KEEP = { weekly: +(env.KEEP_WEEKLY || 0), monthly: +(env.KEEP_MONTHLY || 0) };
const backupDir = path.resolve(root, env.BACKUP_DIR || "backups");
const uploadDir = path.resolve(root, env.UPLOAD_DIR || "storage/uploads");
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const status = { time: now.toISOString(), ok: false, steps: [] };
const log = (m) => { console.log(m); status.steps.push(m); };

function fail(msg) {
  console.error("BACKUP FAILED:", msg);
  status.error = msg;
  try { mkdirSync(backupDir, { recursive: true }); writeFileSync(path.join(backupDir, "latest.json"), JSON.stringify(status, null, 2)); } catch {}
  process.exit(1);
}

// ---- database connection from DATABASE_URL ----
let db;
try {
  const u = new URL(env.DATABASE_URL);
  db = { host: u.hostname, port: u.port || "3306", user: decodeURIComponent(u.username), pass: decodeURIComponent(u.password), name: u.pathname.replace(/^\//, "") };
} catch {
  fail("DATABASE_URL is missing or not a mysql:// address in .env");
}

const dump = env.MYSQLDUMP_PATH || "mysqldump";
mkdirSync(path.join(backupDir, "daily"), { recursive: true });
mkdirSync(path.join(backupDir, "weekly"), { recursive: true });
mkdirSync(path.join(backupDir, "monthly"), { recursive: true });

// ---- 1. dump the database, compressed ----
const target = path.join(backupDir, "daily", `naklo-${day}.sql.gz`);
{
  const child = spawn(dump, ["--host", db.host, "--port", db.port, "--user", db.user, "--single-transaction", "--routines", "--default-character-set=utf8mb4", db.name], { env: { ...process.env, MYSQL_PWD: db.pass } });
  let err = "";
  child.stderr.on("data", (d) => (err += d));
  const exited = new Promise((resolve) => {
    child.on("error", (e) => fail(`cannot run mysqldump (${e.message}). Set MYSQLDUMP_PATH in .env to its full path.`));
    child.on("close", resolve);
  });
  try {
    await Promise.all([pipeline(child.stdout, createGzip({ level: 9 }), createWriteStream(target)), exited]);
  } catch (e) {
    fail(e.message);
  }
  const code = await exited;
  if (code !== 0) fail(`mysqldump exited with ${code}: ${err.trim().slice(0, 300)}`);
}
const size = statSync(target).size;
if (size < 200) fail("the dump is empty");
// quick sanity check: a real dump contains CREATE TABLE
let sawCreate = false;
await new Promise((resolve) => {
  const gunzip = createReadStream(target).pipe(createGunzip());
  let tail = "";
  gunzip.on("data", (d) => {
    if (sawCreate) return;
    const text = tail + d.toString("utf8");
    if (text.includes("CREATE TABLE")) sawCreate = true;
    tail = text.slice(-50);
  });
  gunzip.on("end", resolve);
  gunzip.on("error", () => resolve());
});
if (!sawCreate) fail("the dump does not look like a database backup (no tables found)");
log(`database dumped: ${path.relative(root, target)} (${(size / 1024).toFixed(0)} KB)`);

// ---- 2. photos: copy only the new ones ----
const mirror = path.join(backupDir, "uploads");
let copied = 0;
if (existsSync(uploadDir)) {
  mkdirSync(mirror, { recursive: true });
  for (const f of readdirSync(uploadDir)) {
    const to = path.join(mirror, f);
    if (!existsSync(to)) { copyFileSync(path.join(uploadDir, f), to); copied++; }
  }
}
log(`photos: ${copied} new file(s) copied to backups/uploads`);

// ---- 3. weekly (Sunday) and monthly (1st) copies ----
const copyTo = (dir, name) => copyFileSync(target, path.join(backupDir, dir, name));
const week = Math.ceil(((now - new Date(now.getFullYear(), 0, 1)) / 86400000 + new Date(now.getFullYear(), 0, 1).getDay() + 1) / 7);
if (KEEP.weekly > 0 && now.getDay() === 0) { copyTo("weekly", `naklo-${now.getFullYear()}-W${pad(week)}.sql.gz`); log("weekly copy saved"); }
if (KEEP.monthly > 0 && now.getDate() === 1) { copyTo("monthly", `naklo-${now.getFullYear()}-${pad(now.getMonth() + 1)}.sql.gz`); log("monthly copy saved"); }

// ---- 4. delete old backups: a stolen or leaked old dump is a risk, so nothing lives longer than needed ----
//  daily: anything older than KEEP_DAYS (default 14) goes, but the newest 7 always stay. weekly / monthly: only if enabled.
const dailyFiles = readdirSync(path.join(backupDir, "daily")).filter((f) => f.endsWith(".sql.gz")).sort().reverse();
dailyFiles.forEach((f, i) => {
  const p = path.join(backupDir, "daily", f);
  if (i >= 7 && Date.now() - statSync(p).mtimeMs > KEEP_DAYS * 86_400_000) { rmSync(p); log(`removed old daily backup ${f} (older than ${KEEP_DAYS} days)`); }
});
for (const [dir, keep] of Object.entries(KEEP)) {
  const d = path.join(backupDir, dir);
  if (!existsSync(d)) continue;
  for (const old of readdirSync(d).filter((f) => f.endsWith(".sql.gz")).sort().reverse().slice(keep)) { rmSync(path.join(d, old)); log(`removed old ${dir} backup ${old}`); }
}

// ---- 4b. disk guard: if all backups together pass BACKUP_MAX_MB (default 3000), drop the oldest monthly, then weekly copies. The last 7 daily ones are never touched.
const MAX_BYTES = +(env.BACKUP_MAX_MB || 3000) * 1024 * 1024;
const dirSize = (d) => (existsSync(d) ? readdirSync(d).reduce((n, f) => n + statSync(path.join(d, f)).size, 0) : 0);
const totalSize = () => ["daily", "weekly", "monthly", "uploads"].reduce((n, d) => n + dirSize(path.join(backupDir, d)), 0);
for (const dir of ["monthly", "weekly"]) {
  const files = existsSync(path.join(backupDir, dir)) ? readdirSync(path.join(backupDir, dir)).filter((f) => f.endsWith(".sql.gz")).sort() : [];
  while (totalSize() > MAX_BYTES && files.length) { const old = files.shift(); rmSync(path.join(backupDir, dir, old)); log(`disk guard: removed ${dir} backup ${old}`); }
}
if (totalSize() > MAX_BYTES) log(`warning: backups use ${(totalSize() / 1048576).toFixed(0)} MB (limit ${MAX_BYTES / 1048576} MB) even with only the 7 daily ones kept: raise BACKUP_MAX_MB or free disk space`);

// ---- 5. a second location (external drive / synced cloud folder) ----
if (env.BACKUP_COPY_TO) {
  try {
    const second = path.resolve(env.BACKUP_COPY_TO);
    mkdirSync(second, { recursive: true });
    copyFileSync(target, path.join(second, path.basename(target)));
    const olds = readdirSync(second).filter((f) => f.startsWith("naklo-") && f.endsWith(".sql.gz")).sort().reverse();
    for (const old of olds.filter((f, i) => i >= 7 && Date.now() - statSync(path.join(second, f)).mtimeMs > KEEP_DAYS * 86_400_000)) rmSync(path.join(second, old));
    log(`second copy saved to ${second}`);
  } catch (e) { fail(`could not write the second copy: ${e.message}`); }
} else {
  log("tip: set BACKUP_COPY_TO in .env so a copy also lives on another drive or in a synced cloud folder");
}

status.ok = true;
status.databaseKB = Math.round(size / 1024);
writeFileSync(path.join(backupDir, "latest.json"), JSON.stringify(status, null, 2));
console.log("BACKUP OK");
