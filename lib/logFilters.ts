import type { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";

/** ?from=2026-11-01&to=2026-11-15 (whole days, inclusive) -> a Prisma date filter, or undefined */
export function dateRange(sp: URLSearchParams): { gte?: Date; lte?: Date } | undefined {
  const f = sp.get("from"), t = sp.get("to");
  const out: { gte?: Date; lte?: Date } = {};
  if (f && /^\d{4}-\d{2}-\d{2}$/.test(f)) out.gte = new Date(`${f}T00:00:00`);
  if (t && /^\d{4}-\d{2}-\d{2}$/.test(t)) out.lte = new Date(`${t}T23:59:59.999`);
  return out.gte || out.lte ? out : undefined;
}

export const clampInt = (v: string | null, def: number, min: number, max: number) => Math.min(max, Math.max(min, Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.floor(Number(v)) : def));

export const clean = (v: string | null, max = 80) => (v ?? "").trim().slice(0, max);

export async function isSuperAdmin(request: NextRequest) {
  const s = await getSessionFromRequest(request);
  return s?.role === "SUPER_ADMIN" ? s : null;
}

/** CSV cell: quotes doubled, and a leading = + - @ neutralised so a spreadsheet never runs it as a formula */
export const csvCell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
