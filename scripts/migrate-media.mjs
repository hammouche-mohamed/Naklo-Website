#!/usr/bin/env node
/**
 * Move photos that were uploaded BEFORE photos lived in the database (files in storage/uploads) into the database.
 *
 *   node scripts/migrate-media.mjs          show what would be moved (changes nothing)
 *   node scripts/migrate-media.mjs --yes    move them: each file becomes a Media row and every dish / logo / cover that used
 *                                           /media/<old file name> now points to /media/<new id>
 *
 * Files nothing points to are left alone (the daily clean-up never touches disk files; delete them by hand once you are happy).
 * Safe to run twice. A fresh server has nothing to move.
 */
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));
const { PrismaClient } = require("@prisma/client");

// read .env without any dependency
const env = { ...process.env };
try {
  for (const line of readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}
if (!process.env.DATABASE_URL && env.DATABASE_URL) process.env.DATABASE_URL = env.DATABASE_URL;

const apply = process.argv.includes("--yes");
const uploadDir = path.resolve(root, env.UPLOAD_DIR || "storage/uploads");
const prisma = new PrismaClient();
const SAFE = /^([a-z0-9]+)-[a-z0-9]+\.(jpg|png|webp)$/;
const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

if (!existsSync(uploadDir)) {
  console.log(`Nothing to do: ${uploadDir} does not exist.`);
  process.exit(0);
}
const files = readdirSync(uploadDir).filter((f) => SAFE.test(f));
console.log(`${files.length} photo file(s) on disk in ${uploadDir}`);

// the owner part of a file name is the restaurant id, lower-cased and cut to 24 characters (see the old upload route)
const key = (id) => id.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
const restaurants = await prisma.restaurant.findMany({ select: { id: true } });
const byKey = new Map(restaurants.map((r) => [key(r.id), r.id]));

let moved = 0, skipped = 0, rewritten = 0;
for (const f of files) {
  const [, owner, ext] = SAFE.exec(f);
  const restaurantId = byKey.get(owner);
  const oldUrl = `/media/${f}`;
  const [dishes, rests] = await Promise.all([
    prisma.menuItem.findMany({ where: { image: oldUrl }, select: { id: true } }),
    prisma.restaurant.findMany({ where: { OR: [{ logo: oldUrl }, { coverPhoto: oldUrl }] }, select: { id: true, logo: true, coverPhoto: true } }),
  ]);
  const used = dishes.length + rests.length;
  if (!restaurantId || !used) { skipped++; console.log(`skip ${f}: ${restaurantId ? "nothing uses it" : "restaurant not found"}`); continue; }
  console.log(`${apply ? "move" : "would move"} ${f} -> database (used by ${dishes.length} dish(es), ${rests.length} logo/cover)`);
  if (!apply) continue;
  const data = readFileSync(path.join(uploadDir, f));
  const hash = createHash("sha256").update(data).digest("hex");
  let row = await prisma.media.findUnique({ where: { restaurantId_hash: { restaurantId, hash } }, select: { id: true } });
  if (!row) row = await prisma.media.create({ data: { restaurantId, mime: MIME[ext], bytes: data.length, hash, data }, select: { id: true } });
  const newUrl = `/media/${row.id}`;
  await prisma.menuItem.updateMany({ where: { image: oldUrl }, data: { image: newUrl } });
  await prisma.restaurant.updateMany({ where: { logo: oldUrl }, data: { logo: newUrl } });
  await prisma.restaurant.updateMany({ where: { coverPhoto: oldUrl }, data: { coverPhoto: newUrl } });
  moved++;
  rewritten += used;
}
console.log(apply ? `Done: ${moved} photo(s) moved, ${rewritten} reference(s) updated, ${skipped} skipped.` : `Dry run: nothing changed. Add --yes to move them.`);
await prisma.$disconnect();
