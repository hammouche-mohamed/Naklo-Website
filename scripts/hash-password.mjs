#!/usr/bin/env node
/**
 * Make a password hash yourself (bcrypt, cost 12 - the same as the app) and print the SQL to create the platform super admin.
 *
 *   npm run hash -- "a long strong password (12+ characters)" you@domain.dz
 *
 * Nothing is stored or sent anywhere: copy the output into your SQL client (phpMyAdmin, mysql CLI...).
 */
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
const require = createRequire(import.meta.url);
const bcrypt = require("bcryptjs");
const [password, email] = process.argv.slice(2);
if (!password || password.length < 12) {
  console.error('Usage: npm run hash -- "a long strong password (12+ characters)" [you@domain.dz]');
  process.exit(1);
}
const hash = await bcrypt.hash(password, 12);
console.log(`\nbcrypt hash:\n${hash}\n`);
if (email) {
  const id = "c" + randomBytes(12).toString("hex");
  console.log(`SQL (platform super admin):\nINSERT INTO \`User\` (id, email, passwordHash, name, role, createdAt, updatedAt)\nVALUES ('${id}', '${email.toLowerCase().replace(/'/g, "''")}', '${hash}', 'Platform admin', 'SUPER_ADMIN', NOW(3), NOW(3));\n`);
}
