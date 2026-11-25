# Naklo

**L'QR 9oddamak, wach rak testanna.**
QR-code menu, kitchen display, waiter point-of-sale and back office for restaurants in Algeria. Guests scan, order and pay at the table; the kitchen and waiters see it live; the owner manages everything from one place. French, English and Arabic (RTL), light and dark.

## What's inside

| Area | For | What it does |
|---|---|---|
| Guest menu (`/menu`, QR on each table) | Diners, no account | Photo menu, dish sizes/extras/ingredients, order again, favourites, call a waiter, promo codes, order tracking, review |
| Waiter POS (`/pos`) | Waiters | Floor and tables, take/edit orders, take payment, alerts, reservations |
| Kitchen (`/kitchen`) | Cooks | Live ticket board, stations, prep forecast, mark dishes unavailable |
| Back office | Owner / manager | Dashboard, menu and ingredients, tables + printable QR, staff, settings and opening hours, analytics, stock, promotions, reservations, customers, reviews, cash, branches, audit journal, support |
| Platform panel (`/admin-panel`) | Naklo team | Restaurants, payments approval, plans and add-ons, messages, error log, platform settings |
| Landing, sign-up, legal | Visitors | Marketing page, free trial sign-up, terms and privacy |

Notifications are e-mail and in-app only. Subscriptions are paid online with Chargily Pay (Edahabia / CIB; the webhook confirms the payment, the amount is checked with Chargily, and the plan activates by itself), or by manual transfer that the team approves in the platform panel. In the restaurant, the till only RECORDS what a guest paid (cash, card on the restaurant's own terminal, other): Naklo never moves that money.

## Stack

Next.js 16 (App Router, `proxy.ts`), React 19, Tailwind CSS v4, Prisma 5 on MySQL/MariaDB, `jose` (JWT cookie), `bcryptjs`, `nodemailer`. Self-hosted icon font and fonts, a service worker for offline use.

> This Next.js version has breaking changes. Read `node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).

## Run it locally

```bash
npm install
cp .env.example .env        # fill in DATABASE_URL and JWT_SECRET (32+ random characters)
npm run db:push             # create the tables
npm run db:seed             # demo restaurant and demo accounts (development only)
npm run dev                 # http://localhost:3000
```

Demo logins (development only, delete before going live):

| Who | Sign in | Then |
|---|---|---|
| Platform admin | `admin@naklo.dz` / `naklo2026` | |
| Restaurant | `restaurant@darzitoun.dz` / `restaurant123` | Management password `admin123`, kitchen code `KITCHEN123`, waiter code `WAITER123` |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` / `dev:lan` | Development server (localhost / whole network, for phone tests) |
| `npm run build` then `npm start` | Production build and server |
| `npm run admin:create` | Create the real platform super-admin |
| `npm run hash` | Make a bcrypt hash (+ SQL to insert a super-admin) yourself |
| `npm run db:sql` | Regenerate `database/naklo_schema.sql` |
| `npm run setup` | Creates `.env` and generates the secrets (JWT, cron token, database password); safe to run again |
| `npm run backup` | Database backup (photos are inside it); the newest `BACKUP_KEEP` (default 3) are kept |
| `npm run restore` | Restore from a backup |
| `npm run icons` | Rebuild the icon font after adding a new icon (`-- --check` to verify) |
| `npm run db:push` / `db:studio` | Apply the schema / browse the data |

## Database (MySQL / MariaDB)

`schema.prisma` is the source of truth (provider `mysql`). The full structure as plain SQL is in [`database/naklo_schema.sql`](database/naklo_schema.sql) (30 tables): import it into an empty MySQL 8 / MariaDB 10.4+ database (utf8mb4), or just run `npm run db:push`. Regenerate the file after any schema change with `npm run db:sql`.

**Super admin by hand:** `npm run hash -- "your long password" you@domain.dz` prints a bcrypt hash (cost 12, the same the app uses) and the ready `INSERT INTO User ...` statement. All passwords (account, management, platform) are bcrypt hashes beginning with `$2b$`. Argon2id would be marginally stronger but needs a native module; bcrypt at cost 12 with the lockouts above is fine for this app.

## Sessions and cookies

One signed, `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production). Owner/manager sessions last 7 days; kitchen and waiter screens 90 days. There is **no inactivity logout**: any session used at least once a day renews itself automatically, so a kitchen tablet left on a shelf keeps working. A session ends only on explicit log-out, a password/code reset by the owner or super-admin, or an unpaid/paused subscription. The owner can take payments; waiters only if the owner allows it in Settings.

## Configuration (`.env`, see `.env.example`)

Required in production: `DATABASE_URL`, `JWT_SECRET`, `CRON_SECRET_TOKEN`, `NEXT_PUBLIC_APP_URL`.
Recommended: SMTP settings (or set them in the platform panel), `MAIL_FROM_*`, `NEXT_PUBLIC_NAKLO_LEGAL_NAME` (company name on the legal pages), `MEDIA_QUOTA_MB` (photo storage per restaurant, default 100), `BACKUP_COPY_TO` (a second location for backups), `TRUSTED_PROXY_HOPS` (how many reverse proxies sit in front of the app; default 1 in production, set 0 if exposed directly).

The server prints a `[SECURITY]` warning at start if something important is missing or demo credentials still exist.

## Backups

Backups are **made by hand** by default (platform panel > Sauvegardes, then download the file), and the panel plus an e-mail warn you when the newest one is older than 7 days. In that same tab you can switch on **automatic backups**, choose **every N days** and **how many to keep** (the older ones are deleted): for example every 15 days, keep 2. It takes effect at once, no restart. The `.env` only holds what belongs to the server: `BACKUP_DIR`, `BACKUP_COPY_TO`, `MYSQLDUMP_PATH`, `BACKUP_MAX_MB` (and the starting values `BACKUP_AUTO`, `BACKUP_EVERY_DAYS`, `BACKUP_KEEP`, `BACKUP_WARN_DAYS`, used until you save settings in the panel). Photos are stored in the database, so they are inside every backup.
The platform panel has a **Sauvegardes** tab: last backup time, a warning if none is recent, "Sauvegarder maintenant", and a download button per file (super admin only, logged in the journal).
Settings in `.env`: `MYSQLDUMP_PATH` (full path to `mysqldump` if it is not on the PATH), `BACKUP_COPY_TO` (a second disk or synced cloud folder, strongly recommended), `BACKUP_MAX_MB` (default 3000).

**After an attack or a disaster:** put the app on a clean server (or clean the current one and change every secret), download a backup from the panel (or take it from the backup folder / second location) and restore it:
`node scripts/restore.mjs naklo-2026-11-12.sql.gz --yes` (`npm run restore -- <file> --yes`). It replaces the whole database with the backup. Then change `JWT_SECRET` (this signs everyone out), the database password and the super-admin password.

## Daily job

Call this once a day (cron, systemd timer, or your host's scheduler):

```
POST /api/cron/check-subscriptions
Authorization: Bearer <CRON_SECRET_TOKEN>
```

It sends subscription reminders, moves restaurants through the grace period (5 days) and pause, and sends the first-week and monthly summaries.

## Subscriptions

- **Free trial** at sign-up (30 days by default, set in the platform panel), on the Pro plan with everything unlimited: the restaurant tries what it will be asked to pay for.
- **Plans** (editable in the platform panel, *Offres*): Simple (10 tables, 2 waiter accounts), Plus (20 tables, 3 waiters), Pro (unlimited, recommended, includes the custom domain). Kitchen screens are unlimited everywhere. Created automatically on a fresh install with placeholder prices.
- **Prices:** you set a *normal* price and an optional *promo* price per month; restaurants pay the promo price, the normal one is shown crossed out. 3, 6 and 12-month blocks are always monthly price × months (there is no monthly purchase).
- **Limits** are enforced by the server (tables, waiter accounts). A restaurant cannot pick a plan smaller than what it already uses; it sees upgrade nudges near a limit and when the trial is ending.
- **Per-restaurant extras:** in the platform panel, on a restaurant, you can add tables / waiter accounts for that restaurant only (with confirmation, journaled, the owner is notified). They stay while the same plan is renewed on time, and disappear when the plan changes, the subscription lapses, or you press *Défaut*.
- At the end of a period there are 5 grace days; after that the restaurant is locked ("you must pay to continue"). A restaurant can pause (the remaining time is kept exactly). A subscription is paid online with Chargily (confirmed by a signed webhook, amount re-checked with Chargily) or by a manual transfer that you approve in the platform panel; the first approved payment ends the trial.

## Security

- Sessions: signed JWT in an HttpOnly cookie; every request re-checks the restaurant's lock and a session epoch, so password/code changes and locks take effect immediately.
- Brute force: per-account sign-in lock (5 failures → 15 min, doubling up to 2 h, identical for unknown e-mails); the same lock on management password and staff codes; per-IP limits on sign-in, sign-up, password reset, orders, promo codes, reviews; a global per-IP flood limit on the API. Timing is equalised for unknown accounts.
- CSRF: state-changing API calls must carry a same-site `Origin`. Request bodies are capped (1 MB); photos are shrunk in the browser and refused above 900 KB. Photos live in the database (table `Media`, limit per restaurant `MEDIA_QUOTA_MB`), so MySQL needs `max_allowed_packet` of 8 MB or more (MySQL 8 defaults to 64 MB). Photos nobody uses any more are deleted by the daily job.
- Browser: strict CSP, HSTS, no framing, `nosniff`, referrer and permissions policies (production).
- Money: totals are always computed on the server; payment is recorded only through one audited action, once per order; clients cannot set prices or `paidAt`.
- Roles: owner-only pages and APIs are enforced in `proxy.ts` and again in each route; waiters and kitchen are limited to their areas.
- Audit: an append-only journal of money, access and order changes (owner page "Journal").
- Errors: server and browser errors go to the platform "Erreurs" tab.

Known limits: rate limits are in memory per server instance (put Redis behind `lib/rateLimit.ts` and `lib/loginGuard.ts` if you run several instances); no e-mail verification at sign-up.

## Project layout

```
app/            pages and API routes ((customer), (waiter), (kitchen), (admin), admin-panel, api)
components/     UI by area (guest, staff, admin, admin-panel, site, shared)
lib/            auth, subscription, lock, mailer, rate limits, audit, i18n dictionaries
scripts/        backup, restore, create-admin, icon font builder
schema.prisma   data model
proxy.ts        routing, roles, CSRF, flood limit, subscription lock
instrumentation.ts  error capture, timezone, production safety warnings
```

## Deploying

1. A Node 20+ server (or VPS) with MySQL/MariaDB, behind HTTPS (Caddy, Nginx, or a platform proxy).
2. Set the environment variables above; `npm ci && npm run db:push && npm run build && npm start`.
3. `npm run admin:create`, do **not** run the seed, delete any demo data.
4. Schedule the daily job. Backups run by themselves: set `MYSQLDUMP_PATH` and `BACKUP_COPY_TO`, and download one now and then.
5. Make the database listen on `127.0.0.1` only and give the root user a password.
6. Restaurant addresses are subdomains only (`name.naklo.dz`); restaurants never bring their own domain. Set `NEXT_PUBLIC_ROOT_DOMAIN`, one wildcard DNS record (`*.naklo.dz`) and one wildcard SSL certificate. Routing is built (see `proxy.ts`, `lib/hosts.ts`).

© Naklo. All rights reserved.
