import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import { statSync } from "node:fs";
import { getSessionFromRequest } from "@/lib/auth";
import { actorOf, audit } from "@/lib/audit";
import { backupPath, openBackup } from "@/lib/backups";
import { rateLimit } from "@/lib/rateLimit";

/** Download one backup file. A backup holds every restaurant's data: platform owners only, limited, and written to the journal. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ kind: string; name: string }> }) {
  const session = await getSessionFromRequest(request);
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized", code: "BKP-001" }, { status: 401 });
  if (!(await rateLimit(`backup-dl:${session.userId}`, 20, 60 * 60_000))) return NextResponse.json({ error: "Too many downloads, try again later.", code: "BKP-002" }, { status: 429 });
  const { kind, name } = await params;
  const file = backupPath(kind, name);
  if (!file) return NextResponse.json({ error: "Not found", code: "BKP-003" }, { status: 404 });
  await audit(null, actorOf(session), "backup.download", name);
  return new Response(Readable.toWeb(openBackup(file)) as ReadableStream, {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Length": String(statSync(file).size),
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
