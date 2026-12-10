# Event Photo Sharing

Web app for event photo and video collection. Organizers create events, share a link or QR code, and guests upload from their phones without installing an app.

## Prerequisites

- Node.js 22.23.4+ (security patch; see `.nvmrc`)
- [pnpm](https://pnpm.io/) 9+
- PostgreSQL database
- Cloudflare R2 bucket (or other S3-compatible storage)

## Setup

1. Clone the repo and install dependencies:

```bash
pnpm install
```

2. Copy environment variables (see [`.env.example`](.env.example)):

```bash
cp .env.example apps/api/.env
# Create apps/web/.env.local with the NEXT_PUBLIC_* variables from .env.example
```

3. Push the database schema:

```bash
pnpm db:push
```

4. Start the API and web app (two terminals):

```bash
pnpm dev:api   # http://127.0.0.1:4000
pnpm dev:web   # http://localhost:3000 (Whop return: https://127.0.0.1:3443)
```

## Run with Docker (easiest)

Needs only [Docker Desktop](https://www.docker.com/products/docker-desktop/). It runs Postgres, local file storage
([SeaweedFS](https://github.com/seaweedfs/seaweedfs), S3-compatible, standing in for R2), the API and the web app, with no
`.env` setup and no cloud accounts.

```bash
docker compose up
```

The first start installs packages inside Docker and takes a few minutes. Then open:

- Web app: http://localhost:3000
- API: http://localhost:4000
- Postgres: `localhost:5433` (user, password and database: `snap2snap` / `snap2snap` / `event_photos`)
- Storage (S3 API): http://localhost:8333

Load a demo event with sample photos (guest page `/e/demo-wedding`, organizer login
`demo@snap2snap.test` / `demo-password-123`; in Docker that account can also open `/admin`):

```bash
docker compose run --rm seed
```

Your code is mounted into the containers, so saving a file reloads the API or web app. Other commands:

| Command | What it does |
|---------|--------------|
| `docker compose up -d` | Start in the background (`docker compose logs -f web` to follow logs) |
| `docker compose down` | Stop; the database and uploaded files are kept |
| `docker compose down -v` | Stop and delete the database, files and installed packages |
| `docker compose down && docker compose up` | Re-run setup (packages, database tables, themes) after changing `package.json`, the schema or a theme file |

Google login, guest email recovery and Whop payments are off by default. To turn them on, add their keys to
`apps/api/.env` (the containers read it), or for `NEXT_PUBLIC_GOOGLE_CLIENT_ID` / `WHOP_WEBHOOK_SECRET`, to a root
`.env` that Docker Compose picks up.

## Environment variables

All variables are listed in [`.env.example`](.env.example). Minimum required for local development:

| Variable | Where | Purpose |
|----------|-------|---------|
| `DATABASE_URL` | API | PostgreSQL connection |
| `JWT_SECRET` | API | Auth and gallery unlock tokens |
| `R2_*` | API | Object storage for media (`R2_ENDPOINT` / `R2_PUBLIC_ENDPOINT` point it at another S3-compatible store) |
| `NEXT_PUBLIC_API_URL` | Web | API base URL |
| `NEXT_PUBLIC_BASE_WEB_URL` | Web | Public event links and QR codes |

Optional: `GOOGLE_CLIENT_ID` / `NEXT_PUBLIC_GOOGLE_CLIENT_ID` for Google login; Whop keys for paid plans. Guest email recovery needs `RESEND_API_KEY` plus `GUEST_OTP_FROM`, or `GUEST_OTP_WEBHOOK_URL`. Set `GUEST_COOKIE_SAMESITE=none` when the API origin differs from the web app.

## Sharing, recovery, and leaderboards

Organizers share an event from the event dashboard. The draft can be copied or opened in WhatsApp, email, or Gmail. Those links only open a compose window.

Guests can share an approved photo, download the original when the event allows it, and download a separate branded JPEG. The original file in storage is not replaced. Paid Pro events can hide the Snap2Snap line.

A guest can protect the same event profile with an email one-time code and restore it on another device. The code is stored only as a hash. Display names are not identities.

Competition settings live under Event settings → Competition. Voting and the public leaderboard stay off until an organizer enables them. Existing events that have not turned competition mode on keep the previous like behavior. An organizer announces a winner manually. That announcement is public and does not email guests.

## Abuse protection

Application rate limits and request-size caps reduce abuse. They do not make the origin immune to a volumetric DDoS. Put Cloudflare in front of the deployed web and API hosts and configure it there:

- Keep the Cloudflare proxy enabled so the origin IP is not the public address.
- Turn on DDoS protection and the managed WAF ruleset.
- Add rate-limiting rules for `/auth/*`, `/e/*/guest/recovery/*`, `/e/*/media/*/like`, and upload POSTs.
- Use Turnstile or bot protection on organizer login and guest recovery if abuse shows up.
- Cache only safe public GET responses. Do not cache authenticated or guest-session responses.
- Block direct origin access with authenticated origin pulls or firewall rules where the host supports them.
- Keep upload size limits at the edge as well as in the API (guest media is capped at 100 MB, covers at 5 MB).

Sensitive routes also use a Postgres-backed counter (`rate_limit_buckets`) so more than one API instance shares a limit. Run `pnpm db:push` before relying on that table. If the table is missing, the instance falls back to a local counter and logs a warning.

## Main user flow

1. Register or log in at `/auth/register` or `/auth/login`
2. Create an event from the organizer dashboard
3. Copy the event link or download the QR code from the event page
4. Guests open `/e/{slug}`, enter their name, and upload photos/videos
5. Organizer views, downloads, or deletes media from the event dashboard

## Deploy

The repo is a pnpm monorepo with two apps:

- **`apps/api`** — Hono API (see `apps/api/vercel.json` for Vercel serverless)
- **`apps/web`** — Next.js frontend

### API

Set all API variables from `.env.example` on your host. Run database migrations with `pnpm db:push` against the production database before going live.

Build:

```bash
pnpm --filter @app/shared build
pnpm --filter @app/api build
```

### Web

Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_BASE_WEB_URL` to your deployed API and web URLs. Build and start:

```bash
pnpm --filter @app/web build
pnpm --filter @app/web start
```

Point `CORS_ORIGIN` on the API to your web app origin. Set `BASE_WEB_URL` and `WEB_APP_URL` to the public web URL so QR codes and billing redirects are correct.

### Whop webhooks (optional)

If using paid plans, configure a Whop webhook to `https://your-api-host/webhooks/whop` and set `WHOP_WEBHOOK_SECRET`. Subscribe to `payment.succeeded`, `payment.failed`, `payment.canceled`, and `refund.created`. For sandbox, set `WHOP_SANDBOX=true` and create the key/webhook at [sandbox.whop.com](https://sandbox.whop.com).

## Project structure

```
apps/api/          Hono REST API, R2 uploads, auth, billing
apps/web/          Next.js organizer dashboard + guest upload UI
packages/shared/   Drizzle schema, validators, database client
```
