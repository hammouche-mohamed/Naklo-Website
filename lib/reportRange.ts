/** Date range for owner reports: a preset (today / 7 / 30 / 90 days) or a custom from–to. */
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromKey = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));

export interface ReportRange {
  /** inclusive start (local midnight) and exclusive end (midnight after the last day) */
  start: Date;
  end: Date;
  days: number;
  prevStart: Date;
  custom: boolean;
}

export function parseRange(sp: URLSearchParams): ReportRange {
  const from = sp.get("from");
  const to = sp.get("to");
  if (from && to && ISO.test(from) && ISO.test(to)) {
    const start = fromKey(from);
    const last = fromKey(to);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(last.getTime()) && last >= start) {
      const days = Math.min(366, Math.round((last.getTime() - start.getTime()) / 86_400_000) + 1);
      return { start, end: addDays(start, days), days, prevStart: addDays(start, -days), custom: true };
    }
  }
  const req = Number(sp.get("days"));
  const days = [1, 7, 30, 90].includes(req) ? req : 7;
  const today = new Date();
  const start = addDays(new Date(today.getFullYear(), today.getMonth(), today.getDate()), -(days - 1));
  return { start, end: addDays(start, days), days, prevStart: addDays(start, -days), custom: false };
}
