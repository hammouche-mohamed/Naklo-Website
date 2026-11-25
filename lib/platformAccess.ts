import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest, type SessionPayload } from "@/lib/auth";
import { PERM_KEYS, isPerm, type Perm } from "@/lib/platformPerms";

export type PlatformSession = SessionPayload & { isSuper: boolean; perms: Set<Perm>; assistant: boolean };

const cache = new Map<string, { at: number; perms: Perm[] | null }>();
const TTL = 15_000;
export const forgetAssistant = (userId: string) => void cache.delete(userId);

export function parsePerms(raw: string | null | undefined): Perm[] {
  try {
    const a = JSON.parse(raw ?? "[]");
    return Array.isArray(a) ? a.filter(isPerm) : [];
  } catch {
    return [];
  }
}

/** The assistant's permissions, always read from the database (never from the cookie); null = disabled / gone. */
async function assistantPerms(userId: string): Promise<Perm[] | null> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < TTL) return hit.perms;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, permissions: true, disabledAt: true } });
  const perms = u && u.role === "PLATFORM_ASSISTANT" && !u.disabledAt ? parsePerms(u.permissions) : null;
  cache.set(userId, { at: Date.now(), perms });
  return perms;
}

/**
 * Gate for every platform API. The super admin passes everything; a platform assistant passes only with ALL the needed permissions.
 * Returns null when refused. Pass nothing to accept any platform user (no permission needed), "super" for super admin only.
 */
export async function platformAccess(request: NextRequest, need?: Perm | Perm[] | "super"): Promise<PlatformSession | null> {
  const s = await getSessionFromRequest(request);
  if (!s) return null;
  if (s.role === "SUPER_ADMIN") return { ...s, isSuper: true, perms: new Set(PERM_KEYS), assistant: false };
  if (s.role !== "PLATFORM_ASSISTANT" || need === "super") return null;
  const perms = await assistantPerms(s.userId);
  if (!perms) return null;
  const needs = need === undefined ? [] : Array.isArray(need) ? need : [need];
  if (!needs.every((n) => perms.includes(n))) return null;
  return { ...s, name: `${s.name} (assistant)`, isSuper: false, perms: new Set(perms), assistant: true };
}
