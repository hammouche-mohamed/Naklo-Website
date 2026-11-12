#!/usr/bin/env node
/**
 * Self-hosted icon font: no third-party CDN, works offline, tiny.
 *
 *   npm run icons            rebuild public/fonts/material-symbols.woff2 with exactly the icons the code uses
 *   npm run icons -- --check list icons used in the code that the font does not contain (exit 1 if any)
 *
 * It scans every string in app/, components/ and lib/ that is a Material Symbols name, asks Google Fonts for a font
 * containing only those icons (about 30 KB instead of megabytes), and saves it. Run it after adding a new icon.
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "public", "fonts", "material-symbols.woff2");
const LIST = path.join(root, "public", "fonts", "material-symbols.icons.json");
const CODEPOINTS = "https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined%5BFILL%2CGRAD%2Copsz%2Cwght%5D.codepoints";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|css)$/.test(f)) out.push(p);
  }
  return out;
}

const all = new Set((await (await fetch(CODEPOINTS)).text()).split("\n").map((l) => l.split(" ")[0]).filter(Boolean));
const used = new Set();
for (const dir of ["app", "components", "lib"]) {
  for (const file of walk(path.join(root, dir))) {
    for (const m of readFileSync(file, "utf8").matchAll(/["'`]([a-z][a-z0-9_]{1,40})["'`]/g)) if (all.has(m[1])) used.add(m[1]);
  }
}
const names = [...used].sort();

if (process.argv.includes("--check")) {
  const have = existsSync(LIST) ? new Set(JSON.parse(readFileSync(LIST, "utf8"))) : new Set();
  const missing = names.filter((n) => !have.has(n));
  console.log(missing.length ? `Icons missing from the font: ${missing.join(", ")}\nRun: npm run icons` : `Icon font is complete (${have.size} icons).`);
  process.exit(missing.length ? 1 : 0);
}

const url = `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,0&icon_names=${names.join(",")}&display=block`;
const css = await (await fetch(url, { headers: { "User-Agent": UA } })).text();
const src = css.match(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/)?.[1];
if (!src) {
  console.error("Google Fonts did not return a font file:\n" + css.slice(0, 300));
  process.exit(1);
}
const font = Buffer.from(await (await fetch(src)).arrayBuffer());
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, font);
writeFileSync(LIST, JSON.stringify(names));
console.log(`${names.length} icons -> public/fonts/material-symbols.woff2 (${(font.length / 1024).toFixed(0)} KB)`);
