/**
 * Runs once when the server starts. It hooks the server side of the built-in error monitoring:
 *  - Next.js calls onRequestError for any error a route or page did not catch itself,
 *  - the app's own routes catch their errors and write console.error("[SOMETHING]", error): those are recorded too.
 * Everything lands in the "Erreurs" tab of the platform panel (see lib/errorLog.ts).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Opening hours, happy-hour discounts and "today" in the reports are all computed with the SERVER's clock.
  // A host in UTC would shift every one of them by an hour for Algeria, so the app pins its own time zone.
  if (!process.env.TZ) process.env.TZ = "Africa/Algiers";
  const original = console.error;
  console.error = (...args: unknown[]) => {
    original(...args);
    try {
      // the app's convention: console.error("[LABEL]", error)
      const [tag, err] = args;
      if (typeof tag === "string" && /^\[[A-Z0-9_ ]+\]$/.test(tag) && tag !== "[MAIL]" && err) {
        void import("@/lib/errorLog").then(({ logError }) => logError({ source: "server", message: `${tag} ${err instanceof Error ? err.message : String(err)}`, stack: err instanceof Error ? err.stack : undefined, route: tag }));
      }
    } catch {
      /* never break logging */
    }
  };
}

/**
 * Production safety alarm: the demo seed ships well-known passwords. If any of them is still active when the server starts in
 * production, say so loudly (it lands in the error log and e-mails the platform admin).
 */
if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
  setTimeout(async () => {
    try {
      const { prisma } = await import("@/lib/db");
      const bcrypt = (await import("bcryptjs")).default;
      const known: [string, string][] = [["admin@naklo.dz", "naklo2026"], ["restaurant@darzitoun.dz", "restaurant123"]];
      for (const [email, pw] of known) {
        const u = await prisma.user.findUnique({ where: { email }, select: { passwordHash: true } });
        if (u && (await bcrypt.compare(pw, u.passwordHash))) console.error("[SECURITY]", new Error(`The demo account ${email} still has its default password. Change it or delete the account NOW.`));
      }
      if (!process.env.NEXT_PUBLIC_APP_URL) console.error("[SECURITY]", new Error("NEXT_PUBLIC_APP_URL is not set: links in e-mails fall back to the request's Host header."));
      if (!process.env.CRON_SECRET_TOKEN) console.error("[SECURITY]", new Error("CRON_SECRET_TOKEN is not set: the daily job (reminders, summaries, cleanup) cannot run."));
    } catch {
      /* never block start-up */
    }
  }, 15_000);
}

/** A fresh install has no plans: create Simple / Plus / Pro (placeholder prices, set yours in the platform panel). */
if (process.env.NEXT_RUNTIME === "nodejs") {
  setTimeout(() => void import("@/lib/plans").then((m) => m.ensureDefaultPlans()).catch(() => {}), 5_000).unref?.();
}

/**
 * Automatic backups: the schedule is always running, but it does nothing unless they are switched on in the platform panel (Sauvegardes),
 * or BACKUP_AUTO=1 is in the .env. First check one minute after start, then every 15 minutes: a backup is made when the newest one is
 * "every N days" old (after 03:00). Changing the settings in the panel takes effect at the next check, with no restart.
 */
if (process.env.NEXT_RUNTIME === "nodejs") {
  const g = globalThis as unknown as { __nakloBackupTimer?: boolean };
  if (!g.__nakloBackupTimer) {
    g.__nakloBackupTimer = true;
    const tick = () => void import("@/lib/backups").then((m) => m.backupIfDue()).catch(() => {});
    setTimeout(tick, 60_000).unref?.();
    setInterval(tick, 15 * 60_000).unref?.();
  }
}

export async function onRequestError(err: unknown, request: { path: string; method: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { logError } = await import("@/lib/errorLog");
  const e = err as Error & { digest?: string };
  await logError({ source: "server", message: e?.message ?? String(err), stack: e?.stack, route: `${request.method} ${request.path}` });
}
