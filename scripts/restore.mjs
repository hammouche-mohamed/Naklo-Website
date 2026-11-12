#!/usr/bin/env node
/**
 * Restore the database from a backup file.
 *
 *   node scripts/restore.mjs backups/daily/naklo-2026-11-12.sql.gz --yes
 *
 * ⚠ This REPLACES everything in the database with the backup's content. Without --yes it only shows what it would do.
 * Photos are not touched (they are in backups/uploads: copy them back into the uploads folder if they are missing).
 * Always practise a restore on a spare database first: a backup you have never restored is a hope, not a backup.
 */
import { spawn } from "node:child_process";
import { createReadStream, readFileSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env };
try {
  for (const line of readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}

const file = process.argv[2];
const yes = process.argv.includes("--yes");
if (!file) {
  console.error("Usage: node scripts/restore.mjs <backup.sql.gz> --yes");
  process.exit(1);
}
const u = new URL(env.DATABASE_URL);
const db = { host: u.hostname, port: u.port || "3306", user: decodeURIComponent(u.username), pass: decodeURIComponent(u.password), name: u.pathname.replace(/^\//, "") };
console.log(`Backup : ${file}\nTarget : database "${db.name}" on ${db.host}:${db.port}`);
if (!yes) {
  console.log("\nNothing was changed. Add --yes to really restore (this REPLACES the current data).");
  process.exit(0);
}
const mysql = env.MYSQL_PATH || "mysql";
const child = spawn(mysql, ["--host", db.host, "--port", db.port, "--user", db.user, "--default-character-set=utf8mb4", db.name], { env: { ...process.env, MYSQL_PWD: db.pass }, stdio: ["pipe", "inherit", "inherit"] });
child.on("error", (e) => {
  console.error(`cannot run mysql (${e.message}). Set MYSQL_PATH in .env to its full path.`);
  process.exit(1);
});
await pipeline(createReadStream(path.resolve(file)), createGunzip(), child.stdin);
child.on("close", (code) => {
  console.log(code === 0 ? "RESTORE OK" : `RESTORE FAILED (mysql exited with ${code})`);
  process.exit(code ?? 1);
});
