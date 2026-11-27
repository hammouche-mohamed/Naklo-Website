// Error codes for every API error.
//   node scripts/error-codes.mjs          adds a  code: "AREA-NNN"  to any error response that has none (new codes continue the numbering)
//   node scripts/error-codes.mjs --list   writes docs/ERROR_CODES.md (code, status, route, message, what to do)
// Codes are written into the source, so they never change once shipped.
import fs from "fs";
import path from "path";

const ROOT = path.resolve(import.meta.dirname, "..");
const API = path.join(ROOT, "app", "api");

const AREAS = {
  "admin/sessions": "SES", "admin-panel/security": "SEC",
  "admin/access": "ACC", "admin-panel/logs": "LOG", "admin-panel/money": "MNY", "admin-panel/traffic": "TRF",
  "admin/addons": "ADD", "admin/audit": "AUD", "admin/branches": "BRN", "admin/cash": "CSH", "admin/customers": "CUS",
  "admin/dashboard": "DSH", "admin/ingredients": "ING", "admin/inventory": "INV", "admin/inventory-usage": "INV", "admin/menu": "MNU",
  "admin/notifications": "NTF", "admin/photo-background": "PHB", "admin/onboarding": "ONB", "admin/packs": "PCK", "admin/promotions": "PRM", "admin/reservations": "RSV",
  "admin/reviews": "REV", "admin/settings": "SET", "admin/stations": "STN", "admin/subscription": "SUB", "admin/support": "SUP",
  "admin/tables": "TBL", "admin/upload": "UPL", "admin/waiters": "STF",
  "admin-panel/backups": "BKP", "admin-panel/dashboard": "PLT", "admin-panel/errors": "PLT", "admin-panel/invoices": "PAY",
  "admin-panel/overview": "PLT", "admin-panel/platform": "PLT", "admin-panel/restaurants": "RMG", "admin-panel/support": "SUP",
  "admin-panel/me": "MEP", "admin-panel/assistants": "AST", "admin-panel/account": "ACC",
  webhooks: "HOK",
  auth: "AUT", cron: "CRN", health: "HLT", kitchen: "KIT", "log-error": "LOG", orders: "ORD", plans: "PLN", restaurants: "RST",
};

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name === "route.ts" ? [path.join(dir, e.name)] : []));
}
const rel = (f) => f.endsWith("proxy.ts") ? "proxy.ts (gateway)" : path.relative(API, f).replaceAll("\\", "/").replace(/\/route\.ts$/, "");
function areaOf(f) {
  if (f.endsWith("proxy.ts")) return "GWY";
  const r = rel(f);
  let best = "";
  for (const k of Object.keys(AREAS)) if ((r === k || r.startsWith(k + "/")) && k.length > best.length) best = k;
  return AREAS[best] ?? "API";
}

// error: "literal" | `template` | any other expression up to , or }
const RX = /NextResponse\.json\(\s*\{\s*error:\s*("(?:[^"\\\n]|\\.)*"(?!\s*[:?])|`(?:[^`\\]|\\.)*`|(?![`"])[^,}\n]+?(?=\s*[,}]))(\s*)(,?)/g;
// also  NextResponse.json({ error }  (shorthand)
const RX2 = /NextResponse\.json\(\{ error \}/g;

const PROXY = path.join(ROOT, "proxy.ts");
const files = [...walk(API).sort(), PROXY];
const used = {}; // area -> highest number
const CODE_RX = /code:\s*"([A-Z]{3})-(\d{3})"/g;
for (const f of files) for (const m of fs.readFileSync(f, "utf8").matchAll(CODE_RX)) used[m[1]] = Math.max(used[m[1]] ?? 0, Number(m[2]));

const rows = [];
let added = 0;
const write = !process.argv.includes("--list");
for (const f of files) {
  let src = fs.readFileSync(f, "utf8");
  const area = areaOf(f);
  src = src.replace(RX, (m, lit, ws, comma, offset) => {
    const after = src.slice(offset + m.length, offset + m.length + 260);
    const stmtEnd = after.search(/NextResponse\.json\(/);
    const win = stmtEnd === -1 ? after : after.slice(0, stmtEnd);
    const st = /status:\s*(\d{3})/.exec(win);
    const existing = /code:\s*(?:[^"\n]*?)"([A-Z]{3}-\d{3})"/.exec(after.split(/status:/)[0]);
    if (existing) {
      rows.push({ code: existing[1], status: st ? st[1] : "200", file: rel(f), msg: lit.replace(/^["`]|["`]$/g, "") });
      return m;
    }
    if (!write) return m;
    used[area] = (used[area] ?? 0) + 1;
    const code = `${area}-${String(used[area]).padStart(3, "0")}`;
    added++;
    rows.push({ code, status: st ? st[1] : "200", file: rel(f), msg: /^["`]/.test(lit) ? lit.slice(1, -1) : "(message built by the server)" });
    return `NextResponse.json({ error: ${lit}, code: "${code}"${comma ? "," : ""}${comma ? ws : ""}`;
  });
  src = src.replace(RX2, (m) => {
    if (!write) return m;
    used[area] = (used[area] ?? 0) + 1;
    const code = `${area}-${String(used[area]).padStart(3, "0")}`;
    added++;
    rows.push({ code, status: "?", file: rel(f), msg: "(message built by the server)" });
    return `NextResponse.json({ error, code: "${code}" }`;
  });
  if (write) fs.writeFileSync(f, src);
}
if (write) console.log(`added ${added} code(s)`);

if (!write) {
  const WHAT = {
    400: "The request was incomplete or invalid. Ask what they typed; fix the data.",
    401: "Not signed in, or the session ended. Ask them to sign in again.",
    403: "Signed in but not allowed (wrong role, or the restaurant is locked).",
    404: "The thing no longer exists (deleted, or wrong restaurant).",
    409: "A conflict: it was already done, already used, or the state changed meanwhile.",
    413: "File or request too large.",
    429: "Too many tries from the same person/IP. Wait a few minutes.",
    500: "Server or database problem. Look for this code in the server log (and /admin-panel errors).",
    503: "A needed service (database, mail) is down. Check /api/health.",
  };
  const NOTES = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "error-notes.json"), "utf8"));
  // the till logic (lib/bills.ts) returns its own codes through fail(status, "BIL-xxx", "message"): list them too
  const billsSrc = fs.readFileSync(path.join(ROOT, "lib", "bills.ts"), "utf8");
  for (const m of billsSrc.matchAll(/fail\((\d{3}),\s*"(BIL-\d{3})",\s*("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)/g)) {
    if (!rows.some((r) => r.code === m[2])) rows.push({ code: m[2], status: m[1], file: "lib/bills (payment at the till)", msg: m[3].slice(1, -1) });
  }
  rows.sort((a, b) => a.code.localeCompare(b.code));
  let md = "# Naklo error codes\n\nEvery error the app shows ends with its code, for example `(SUB-004)`. Ask the user for the code, find it here.\n\n";
  md += "Regenerate this file with `npm run errors:list`. Codes are never reused.\n\n";
  let cur = "";
  for (const r of rows) {
    const area = r.code.slice(0, 3);
    if (area !== cur) {
      cur = area;
      md += `\n## ${area}\n\n| Code | HTTP | Where | What the user sees | What it means / what to do |\n|---|---|---|---|---|\n`;
    }
    const msg = r.msg.replace(/\|/g, "\\|").replace(/\$\{[^}]*\}/g, "…");
    md += `| \`${r.code}\` | ${r.status} | ${r.file} | ${msg} | ${NOTES[r.code] ?? WHAT[r.status] ?? ""} |\n`;
  }
  fs.mkdirSync(path.join(ROOT, "docs"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "docs", "ERROR_CODES.md"), md);
  console.log(`wrote docs/ERROR_CODES.md (${rows.length} codes)`);
}
