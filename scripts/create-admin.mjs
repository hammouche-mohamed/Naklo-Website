#!/usr/bin/env node
/**
 * Create (or reset) the platform super admin with YOUR e-mail and a strong password. Use this on a real server instead of the demo seed.
 *
 *   npm run admin:create -- you@domain.dz "a long strong password (12+ characters)"
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try {
  for (const line of readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {}
const [email, password] = process.argv.slice(2);
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !password || password.length < 12) {
  console.error('Usage: npm run admin:create -- you@domain.dz "a long strong password (12+ characters)"');
  process.exit(1);
}
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash(password, 12);
await prisma.user.upsert({ where: { email: email.toLowerCase() }, update: { passwordHash, role: "SUPER_ADMIN" }, create: { email: email.toLowerCase(), passwordHash, name: "Platform admin", role: "SUPER_ADMIN" } });
console.log(`Platform admin ready: ${email.toLowerCase()}`);
await prisma.$disconnect();
