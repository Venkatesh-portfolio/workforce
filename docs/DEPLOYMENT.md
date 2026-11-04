# WORKFORCE — Deployment, Hosting & Publication Guide

> Nothing in this guide has been purchased, provisioned or published. Every step that costs money or makes the
> product public needs the founder's explicit authorization.

## 1. Architecture to deploy

| Component | Tech | Notes |
|---|---|---|
| Frontend | React 18 + Vite static build (`client/dist`) | Served from any static host / CDN with SPA fallback to `index.html` |
| API + realtime + background workers | Node.js 20+ Express (`server/dist`) + Socket.IO (`/api/socket.io`) + dispatch sweeper (in-process, every 15 s) | One long-running process. Needs WebSockets. |
| Database | PostgreSQL 15+ | Managed instance with automated daily backups + PITR |
| Telephony | Exotel (India) | Webhooks to `https://API_DOMAIN/api/telephone/webhook/*` |
| Payments | Razorpay | Webhook `https://API_DOMAIN/api/memberships/webhook/razorpay` |

The frontend calls `/api` on the **same origin**. In production put the API behind the same domain
(`https://workforce.in/api → API service`) using the host's rewrite/proxy, or a reverse proxy (Caddy/Nginx).
No localhost URL is bundled.

## 2. Hosting options compared (economical, India-friendly)

| Option | Fit for this architecture | Approx. monthly cost* | Verdict |
|---|---|---|---|
| **Render** (Web Service + Static Site + Managed Postgres) | Native Node, WebSockets, managed PG with backups, free TLS, custom domains, Singapore region | ~US$7 API + ~US$7–20 PG; static free | **Recommended** — least ops, persistent process for sweeper/Socket.IO |
| Railway | Same capabilities, usage-based billing | ~US$5–20 | Good alternative |
| DigitalOcean / AWS Lightsail VPS (Bangalore/Mumbai) + Docker Compose + Caddy | Full control, lowest latency for Telangana | ~US$6–12 VPS + backups | Cheapest at scale; you own patching/backups |
| Vercel / Netlify (serverless) | Frontend only — **not suitable** for the API (no long-running sweeper / WebSockets) | — | Use only for static frontend |
| Emergent preview (this workspace) | Used for testing only | — | **Preview only — not permanent production.** Emergent's Publish flow targets its own mobile/Python template, not this Node/PostgreSQL stack. |

*Indicative public list prices; verify before purchase.

## 3. Environments

| | Development | Staging | Production |
|---|---|---|---|
| `NODE_ENV` | development | production | production |
| Database | local PG | separate managed PG (`workforce_staging`) | managed PG (`workforce_prod`) |
| Demo seed | allowed | allowed (`npm run db:seed` with NODE_ENV=development only) | **refused by seed script** |
| SMS | `mock_testing` (code shown on screen, labelled) | provider sandbox | live provider |
| Telephony | `simulation` | `exotel` with test number | `exotel` |
| Payments | `demo` | `razorpay` test keys | `razorpay` live keys |

Templates: `server/.env.example`, `server/.env.staging.example`, `server/.env.production.example`, `client/.env.example`.
The server **refuses to start in production** if `JWT_SECRET`, `OTP_PEPPER`, `CORS_ORIGINS` or DB credentials are missing/insecure,
or if `CORS_ORIGINS` contains localhost.

## 4. Step-by-step (Render example)

1. Create a **PostgreSQL** instance (Singapore). Copy its internal connection values into the API env (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`).
2. **Back up** (see BACKUP_RESTORE.md), then initialise a *new* DB: `npm run db:init && npm run db:migrate` (from `server/`).
   For the **existing** database, apply only the additive migration after a backup and approval: `psql -f src/database/migrations/004_platform_completion.sql`.
3. Create a **Web Service** from the repo, root `server/`: build `npm ci && npm run build`, start `npm start`, health check path `/api/health`.
   Set env from `.env.production.example`. Enable WebSockets (default on Render).
4. Create a **Static Site** from `client/`: build `npm ci && npm run build`, publish `dist`. Add rewrite rules:
   `/api/*  → https://<api-service>.onrender.com/api/*` (proxy) and `/*  → /index.html` (SPA).
5. Add the custom domain (e.g. `www.workforce.in`) to the static site; HTTPS certificates are issued automatically.
6. Set `CORS_ORIGINS=https://www.workforce.in` on the API.
7. Generate sitemap: `SITE_URL=https://www.workforce.in node client/scripts/generate-sitemap.mjs`; update the Sitemap line in `client/public/robots.txt`.
8. Exotel: point the ExoPhone applet's Passthru URLs to `/api/telephone/webhook/call|dtmf|status?token=<EXOTEL_WEBHOOK_SECRET>`.
9. Razorpay: add webhook URL, set `RAZORPAY_WEBHOOK_SECRET`; switch `PAYMENT_GATEWAY=razorpay` only after test-mode verification.
10. Run the smoke test against **staging** (never production): `API_BASE=https://staging.../api npm run test:e2e` (requires DB access from the runner).

## 5. Monitoring & logging

- Health: `GET /api/health` (DB check, 503 when degraded), `GET /api/health/live`.
- Founder Control Centre → Operations: DB latency/pool, dispatch sweeper, realtime connections, voice queue, provider status.
- Configure an uptime monitor (UptimeRobot/Better Stack) on `/api/health`.
- Logs: stdout/stderr JSON-ish lines → host log stream; forward to Better Stack/Logtail if needed. Stack traces are never returned to clients.
- Scaling beyond one API instance: move rate limits + Socket.IO to Redis (`@socket.io/redis-adapter`) and run the sweeper in a single worker (`DISABLE_BACKGROUND_WORKERS=true` on the others).

## 6. Google Search Console & analytics

1. Verify the domain in Search Console (DNS TXT record).
2. Submit `https://YOUR-DOMAIN/sitemap.xml`.
3. Private areas (`/worker`, `/employer`, `/admin`, `/superadmin`, `/support`, `/account`) are disallowed in robots.txt and pages set `noindex`.
4. Analytics: add a privacy-friendly analytics snippet (e.g. Plausible) or GA4 to `client/index.html` only after updating the Cookie Policy.

## 7. Running the preview in this workspace

```
# PostgreSQL (local dev only)
su postgres -c "/usr/lib/postgresql/15/bin/pg_ctl -D /var/lib/postgresql/15/main -o '-c config_file=/etc/postgresql/15/main/postgresql.conf' -l /tmp/pg.log start"
cd server && npx tsx src/index.ts            # PORT=8001 in server/.env
cd client && API_PROXY_TARGET=http://localhost:8001 npx vite --host 0.0.0.0 --port 3000
```
