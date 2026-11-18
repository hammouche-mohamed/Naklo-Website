#!/usr/bin/env node
/**
 * Create (or complete) the .env file for you, and make up every secret you do not have to know.
 *
 *   npm run setup                         asks a few questions (press Enter to skip any of them)
 *   npm run setup -- --domain naklo.dz    no questions about the domain
 *   npm run setup -- --yes                no questions at all (defaults; fill the rest by hand later)
 *
 * What it generates by itself (random, strong, never printed to the screen):
 *   JWT_SECRET, CRON_SECRET_TOKEN, and the MySQL password inside DATABASE_URL (you create the database user with it: it prints the exact commands).
 * What it can NOT know (comes from outside): SMTP login, Chargily key. They stay empty for you to fill.
 *
 * It never overwrites a value that is already filled in: running it again only completes what is missing.
 * The file is written next to package.json as .env (private: only the owner can read it on Linux).
 * Test it without touching your real .env:  npm run setup -- --out /tmp/test.env --yes
 */
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import readline from "node:readline/promises";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const outPath = path.resolve(opt("out") || path.join(root, ".env"));
const template = readFileSync(path.join(root, ".env.example"), "utf8");
const unq = (v) => v.replace(/^["']|["']$/g, "");

// ---- what is already in the .env (kept as it is) ----
const existing = {};
if (existsSync(outPath)) {
  for (const line of readFileSync(outPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) existing[m[1]] = unq(m[2]);
  }
}
const filled = (k) => (existing[k] ?? "").length > 0 && !/CHANGE_ME/.test(existing[k]);
const values = {}; // what we set this time
const generated = [];
const set = (k, v, how) => { if (!filled(k)) { values[k] = v; if (how) generated.push(`${k}  ${how}`); } };

// ---- the questions ----
const interactive = process.stdin.isTTY && !flag("yes");
const rl = interactive ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
const ask = async (q, def) => {
  if (!rl) return def;
  const a = (await rl.question(`${q}${def ? ` [${def}]` : ""}: `)).trim();
  return a || def;
};

console.log(existsSync(outPath) ? `Completing ${outPath} (values already there are kept)\n` : `Creating ${outPath}\n`);

const domain = opt("domain") || (filled("NEXT_PUBLIC_ROOT_DOMAIN") ? existing.NEXT_PUBLIC_ROOT_DOMAIN : await ask("Your domain (without https://)", "naklo.dz"));
if (domain) {
  set("NEXT_PUBLIC_ROOT_DOMAIN", domain);
  set("NEXT_PUBLIC_APP_URL", `https://${domain}`);
  set("NEXT_PUBLIC_NAKLO_SITE", `https://${domain}`);
  set("MAIL_FROM_EMAIL", `no-reply@${domain}`);
}
if (!filled("NEXT_PUBLIC_NAKLO_EMAIL")) { const v = await ask("Contact e-mail shown on the site (Enter to keep the example)", ""); if (v) set("NEXT_PUBLIC_NAKLO_EMAIL", v); }
if (!filled("NEXT_PUBLIC_NAKLO_PHONE")) { const v = await ask("Contact phone shown on the site (Enter to keep the example)", ""); if (v) set("NEXT_PUBLIC_NAKLO_PHONE", v); }
if (!filled("NEXT_PUBLIC_NAKLO_LEGAL_NAME")) { const v = await ask("Company name for the legal pages (Enter to skip, set it later)", ""); if (v) set("NEXT_PUBLIC_NAKLO_LEGAL_NAME", v); }
rl?.close();

// ---- the secrets ----
set("JWT_SECRET", randomBytes(32).toString("hex"), "(64 random characters; changing it signs everybody out)");
set("CRON_SECRET_TOKEN", randomBytes(24).toString("hex"), "(protects the daily job)");
let dbPassword = null;
const dbUrl = existing.DATABASE_URL ?? "";
if (!dbUrl || /CHANGE_ME/.test(dbUrl)) {
  // letters and digits only: nothing to URL-encode, nothing a shell can misread
  dbPassword = randomBytes(18).toString("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 24);
  values.DATABASE_URL = `mysql://naklo_app:${dbPassword}@127.0.0.1:3306/naklo_db`;
  generated.push("DATABASE_URL  (MySQL user naklo_app, database naklo_db, random 24-character password)");
}

// ---- write: the template, with the filled values; existing values stay as they were ----
const all = { ...existing, ...values };
const out = template
  .split("\n")
  .map((line) => {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m || !(m[1] in all)) return line;
    const v = all[m[1]];
    return `${m[1]}="${String(v).replace(/"/g, '\\"')}"`;
  })
  .join("\n");
// anything the old .env had that the template does not know stays at the end
const known = new Set([...template.matchAll(/^#?\s*([A-Z0-9_]+)=/gm)].map((m) => m[1]));
const extra = Object.entries(existing).filter(([k]) => !known.has(k)).map(([k, v]) => `${k}="${v}"`);
writeFileSync(outPath, out.trimEnd() + (extra.length ? `\n\n# --- kept from your previous .env ---\n${extra.join("\n")}` : "") + "\n", { mode: 0o600 });
try { chmodSync(outPath, 0o600); } catch {}

// ---- what is left for you ----
console.log(generated.length ? "Generated for you:\n  " + generated.join("\n  ") : "Nothing to generate: every secret was already there.");
const missing = [];
const merged = (k) => all[k] ?? "";
for (const [k, why] of [["SMTP_HOST", "your mail server, so password codes and alerts are really sent"], ["SMTP_USER", "the mail account login"], ["SMTP_PASS", "the mail account password"], ["CHARGILY_SECRET_KEY", "from your Chargily dashboard, when the account is verified"]]) {
  if (!merged(k)) missing.push(`  ${k}  ${why}`);
}
if (missing.length) console.log("\nStill to fill in by hand (they come from outside, nobody can generate them):\n" + missing.join("\n"));

if (dbPassword) {
  console.log(`
Create the database and its user in MySQL with this password (run as the MySQL admin, e.g. "sudo mysql"):

  CREATE DATABASE naklo_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE USER 'naklo_app'@'127.0.0.1' IDENTIFIED BY '${dbPassword}';
  GRANT ALL PRIVILEGES ON naklo_db.* TO 'naklo_app'@'127.0.0.1';
  FLUSH PRIVILEGES;

(This is the only time the password is shown. It is also inside .env as DATABASE_URL.)
Then:  npx prisma db push   and   npm run admin:create   and   npm run build   and   npm start
`);
}
console.log(`Daily job (once a day, e.g. from crontab):
  curl -s -X POST -H "Authorization: Bearer $(grep '^CRON_SECRET_TOKEN' ${path.basename(outPath)} | cut -d'"' -f2)" ${domain ? `https://${domain}` : "https://YOUR-DOMAIN"}/api/cron/check-subscriptions
`);
