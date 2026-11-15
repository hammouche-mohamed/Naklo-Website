import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { actorOf, audit } from "@/lib/audit";
import { backupDir, lastStatus, listBackups, runBackup } from "@/lib/backups";
import { rateLimit } from "@/lib/rateLimit";

/** Platform owners only: the list of backups and the last run's result. */
export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "BKP-004" }, { status: 401 });
  const files = listBackups();
  return NextResponse.json({
    files,
    totalBytes: files.reduce((n, f) => n + f.bytes, 0),
    status: lastStatus(),
    auto: process.env.BACKUP_AUTO === "1" || (process.env.NODE_ENV === "production" && process.env.BACKUP_AUTO !== "0"),
    folder: backupDir(),
    copyTo: Boolean(process.env.BACKUP_COPY_TO),
  });
}

/** "Back up now". */
export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "BKP-005" }, { status: 401 });
  if (!rateLimit(`backup-now:${session.userId}`, 6, 60 * 60_000)) return NextResponse.json({ error: "Too many backups requested, try again later.", code: "BKP-006" }, { status: 429 });
  const r = await runBackup();
  await audit(null, actorOf(session), r.ok ? "backup.run" : "backup.failed", r.error ?? null);
  return r.ok ? NextResponse.json({ success: true }) : NextResponse.json({ error: r.error ?? "Backup failed", code: "BKP-007" }, { status: 500 });
}
