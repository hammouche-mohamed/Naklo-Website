import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { actorOf, audit } from "@/lib/audit";
import { backupDir, backupHealth, lastStatus, listBackups, runBackup } from "@/lib/backups";
import { rateLimit } from "@/lib/rateLimit";
import { prisma } from "@/lib/db";
import { getPlatformSettings } from "@/lib/platform";

/** Platform owners only: the list of backups and the last run's result. */
export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "BKP-004" }, { status: 401 });
  const files = listBackups();
  const health = await backupHealth();
  return NextResponse.json({
    files,
    totalBytes: files.reduce((n, f) => n + f.bytes, 0),
    status: lastStatus(),
    health, // { auto, every, keep, warn, warnCustom, lastAt, ageDays, overdue }
    auto: health.auto,
    folder: backupDir(),
    copyTo: Boolean(process.env.BACKUP_COPY_TO),
  });
}

/** "Back up now". */
export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "BKP-005" }, { status: 401 });
  if (!(await rateLimit(`backup-now:${session.userId}`, 6, 60 * 60_000))) return NextResponse.json({ error: "Too many backups requested, try again later.", code: "BKP-006" }, { status: 429 });
  const r = await runBackup();
  await audit(null, actorOf(session), r.ok ? "backup.run" : "backup.failed", r.error ?? null);
  return r.ok ? NextResponse.json({ success: true }) : NextResponse.json({ error: r.error ?? "Backup failed", code: "BKP-007" }, { status: 500 });
}

/** Backup settings: automatic on/off, every N days, keep N, warn after N days (blank = automatic). They apply at once, no restart. */
export async function PATCH(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "BKP-008" }, { status: 401 });
  const b = await request.json().catch(() => ({}));
  const int = (v: unknown, min: number, max: number) => (Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : null);
  const every = int(b.everyDays, 1, 90);
  const keep = int(b.keep, 1, 30);
  const warn = b.warnDays === null || b.warnDays === "" || b.warnDays === undefined ? null : int(b.warnDays, 1, 180);
  if (typeof b.auto !== "boolean" || every === null || keep === null || (b.warnDays !== null && b.warnDays !== "" && b.warnDays !== undefined && warn === null)) {
    return NextResponse.json({ error: "Check the numbers: every 1-90 days, keep 1-30 backups, warning after 1-180 days (or empty).", code: "BKP-009" }, { status: 400 });
  }
  await getPlatformSettings(); // makes sure the row exists
  await prisma.platformSettings.update({ where: { id: "platform" }, data: { backupAuto: b.auto, backupEveryDays: every, backupKeep: keep, backupWarnDays: warn } });
  await audit(null, actorOf(session), "backup.settings", `automatic ${b.auto ? "on" : "off"}, every ${every} day(s), keep ${keep}, warn ${warn ?? "automatic"}`);
  return NextResponse.json({ success: true, health: await backupHealth() });
}
