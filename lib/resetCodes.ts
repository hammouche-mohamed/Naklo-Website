import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";

/**
 * Codes e-mailed to reset a password (6 digits, 3 minutes, 5 tries). Only a keyed hash is stored.
 * purpose "account": the sign-in password (asked on the login page).
 * purpose "admin":   the owner / management password (asked from inside the restaurant, after typing the restaurant e-mail again).
 */
export type ResetPurpose = "account" | "admin";
const TTL_MS = 3 * 60_000;
const MAX_TRIES = 5;
const COOLDOWN_MS = 60_000;

const secret = () => process.env.JWT_SECRET || "naklo-dev-only-secret-do-not-use-in-production";
const hash = (userId: string, purpose: string, code: string) => createHmac("sha256", secret()).update(`${userId}|${purpose}|${code}`).digest("hex");

/** Make a new code for this person (the previous one stops working). Returns null during the 1-minute pause after the last one. */
export async function issueCode(userId: string, purpose: ResetPurpose): Promise<string | null> {
  const last = await prisma.resetCode.findFirst({ where: { userId, purpose }, orderBy: { createdAt: "desc" } });
  if (last && Date.now() - last.createdAt.getTime() < COOLDOWN_MS) return null;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await prisma.resetCode.deleteMany({ where: { userId, purpose } });
  await prisma.resetCode.create({ data: { userId, purpose, codeHash: hash(userId, purpose, code), expiresAt: new Date(Date.now() + TTL_MS) } });
  // forget codes that are long dead
  await prisma.resetCode.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 24 * 3_600_000) } } }).catch(() => {});
  return code;
}

/** Check a typed code. A good code is used up; a wrong one counts as a try, and 5 wrong tries kill the code. */
export async function checkCode(userId: string, purpose: ResetPurpose, typed: string): Promise<"ok" | "wrong" | "expired"> {
  const row = await prisma.resetCode.findFirst({ where: { userId, purpose, usedAt: null }, orderBy: { createdAt: "desc" } });
  if (!row || row.expiresAt.getTime() < Date.now() || row.attempts >= MAX_TRIES) return "expired";
  // count the try first, so parallel guesses cannot beat the limit
  const upd = await prisma.resetCode.updateMany({ where: { id: row.id, attempts: { lt: MAX_TRIES }, usedAt: null }, data: { attempts: { increment: 1 } } });
  if (upd.count === 0) return "expired";
  const a = Buffer.from(hash(userId, purpose, String(typed).trim()));
  const b = Buffer.from(row.codeHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "wrong";
  const used = await prisma.resetCode.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  return used.count === 1 ? "ok" : "expired";
}
