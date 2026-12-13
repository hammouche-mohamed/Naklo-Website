import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { redisPing } from "@/lib/redis";

export const dynamic = "force-dynamic";

/**
 * Uptime check for a monitor (UptimeRobot, Better Stack...): runs the lightest possible query, `SELECT 1`, so it also proves
 * the database answers. 200 = app and database up, 503 = database down. It reveals nothing else.
 */
export async function GET() {
  let database = false;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error("database_health_timeout")), 3000)),
    ]);
    database = true;
  } catch {
    database = false;
  }
  const redis = process.env.REDIS_URL ? await redisPing() : null;
  if (!database) {
    return NextResponse.json({ status: "down", database: false, redis }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ status: "up", database: true, redis }, { headers: { "Cache-Control": "no-store" } });
}
