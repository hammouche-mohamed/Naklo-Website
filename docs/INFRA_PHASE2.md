# Naklo Phase 2 infrastructure

## Redis

Set `REDIS_URL` for every application instance, for example:

```env
REDIS_URL="redis://127.0.0.1:6379/0"
```

Redis provides shared atomic rate-limit counters and session invalidation. Without `REDIS_URL`, the app uses the process-local limiter and cache. Redis is optional for a one-process VPS, but becomes required for predictable behavior across multiple PM2 instances.

When Redis is unavailable:

- Rate limits use a bounded process-local fallback.
- Session validation continues through MySQL, but never falls back to an unknown session.
- Session revocation waits for the database and local/Redis expiry.

Keep Redis private on `127.0.0.1`, disable external exposure, and use a password/TLS if Redis is moved off-host.

## MySQL pool sizing

Add Prisma pool parameters to `DATABASE_URL`:

```env
DATABASE_URL="mysql://naklo_app:...@127.0.0.1:3306/naklo_db?connection_limit=10&pool_timeout=20"
```

Recommended starting point for a 4 GB VPS with two PM2 workers:

- 10 connections per worker, 20 total.
- 20-second pool wait timeout.
- Keep MySQL `max_connections` above the total worker pool plus mysqldump/admin headroom.

Monitor `Threads_connected`, `Threads_running`, slow queries and long transactions. Add a MySQL slow-query log and inspect it weekly. Do not increase worker counts without first measuring MySQL headroom.

## Prisma migrations

Add migrations with:

```bash
npx prisma migrate dev --name descriptive_name
git diff -- prisma/migrations
npx prisma migrate status
```

Production only uses:

```bash
npm run db:migrate
npm run db:migrate:status
```

Never use `prisma db push` or a destructive SQL script in deployment. Require a database backup and migration review before production. Favor expand/migrate/contract:

1. Add new nullable columns or indexes.
2. Deploy code that tolerates old and new shapes.
3. Backfill and verify.
4. Remove old columns only in a later release.

Rollback:

- Application rollback: rebuild and reload the previous release.
- Data/schema rollback: restore only from a verified backup or a reviewed compensating migration.
- Never drop or truncate tables as an automatic rollback.

## PM2 and Nginx

Use the repository PM2 configuration:

```bash
npm ci
npm run build
npx pm2 start ecosystem.config.cjs
npx pm2 save
```

Normal deploy:

```bash
npm ci
npm run deploy
```

`deploy.mjs` checks migration status, deploys migrations, builds, reloads PM2 cluster workers and verifies `/api/health`.

Keep Nginx on ports 80/443 and the app on `127.0.0.1:3000`. Configure:

```nginx
upstream naklo_app {
    least_conn;
    server 127.0.0.1:3000;
}
```

For a Next.js deployment behind Nginx, preserve `Host`, `X-Real-IP`, `X-Forwarded-For` and `X-Forwarded-Proto`, and set `TRUSTED_PROXY_HOPS=1`.

## Health and monitoring

`GET /api/health` reports database and Redis state. Deployments must require a database success and should alert if Redis is expected but unavailable.

Recommended external monitors:

- `/api/health` every 60 seconds.
- Nginx/Node process restart count.
- CPU, RAM and disk.
- MySQL `Threads_connected`, `Threads_running`, slow-query count and disk usage.
- Redis ping, memory and evicted keys.
- 5xx ratio and p95/p99 API latency.
- Order API `409/500/429` counts.
- Backup `latest.json.ok` and backup age.
- ACME/SSL certificate days remaining.

Useful alert thresholds:

- Disk > 85%.
- RAM or swap sustained above 85%.
- MySQL threads running > 70% of `max_connections`.
- Health failure for 2 consecutive checks.
- Redis unavailable for 2 minutes.
- No successful backup for 2 configured intervals.
- p95 API latency above 2 seconds for 5 minutes.
- Certificate below 14 days.

## Backup and recovery

Backups remain in `BACKUP_DIR`; configure `BACKUP_COPY_TO` to a separate disk or remote storage. The existing script verifies the dump contains tables and writes `latest.json`.

Recovery objective starting point:

- RPO: 24 hours or the backup frequency.
- RTO: 2 hours for restoring a database copy and application.

Monthly restoration drill:

1. Download the newest verified backup.
2. Create a spare database.
3. Restore with `npm run restore -- <backup> --yes` after changing `DATABASE_URL` only in the test environment.
4. Run migrations with `npm run db:migrate:status`.
5. Verify restaurant, order, inventory and support counts.
6. Delete the test database and record the elapsed time.

## Phase 3 verified evidence

The isolated backup drill in this workspace created an 8 KB MySQL dump, recorded SHA-256
`139bc517c0e61b02d2d3992e3fbad395ccbdddcb0f5a04f7fb0f96c8e00d27cd`, and restored it
successfully into a separate database. Restored counts were 2 restaurants, 7 orders and
2 inventory rows.

One portability defect was found and fixed: application dumps now set
`--set-gtid-purged=OFF` and include routines, events and triggers. The first restore failed
on GTID overlap; the recreated dump restored successfully.

Local HTTP throughput measurements were inconclusive for application routes because the
test host was outside the configured root-domain proxy rules. They must be repeated behind
the real Nginx Host configuration. No MySQL or Redis production capacity claim is made from
development-host 404 measurements.
