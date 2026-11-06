# Snap2Snap — product status, gaps, and 200-guest load

Audience: internship stakeholders and engineering. This is the current product, not a pitch deck.

## What already ships

| Role | Capabilities |
|------|----------------|
| Organizer | Email/password or Google login, onboarding, events, QR, cover, upload window (max one month from creation), dashboard analytics, calendar, media review, ZIP in the browser, Whop checkout |
| Guest | Open `/e/{slug}`, enter a display name, upload from the phone, browse, like (paid), download when allowed |
| Admin | Organizers, events, plans, platform settings, system logs |

Plans: **Free** (100 items), **Premium** (1,000, password, theme, ZIP, likes, moderation), **Pro** (5,000 plus POV and reveal date). Unpaid Premium/Pro stays on Free entitlements until Whop marks the event `paid`.

## Moderation (updated)

Organizers on **paid Premium or Pro** can turn on **Require approval before publishing** in Event settings → Moderation.

- Off (default): new uploads are `approved` and show in the gallery.
- On: new uploads are `pending`. Public gallery and slideshow hide them. Guests still see their own files under **My uploads**. Organizers approve or reject in Photos & Videos → Need Approval.

Free and unpaid events cannot enable this. Approve/reject APIs require the paid moderation feature.

There is **no WebSocket or SSE**. Guests refresh or use infinite scroll. The slideshow is a live wall only in the sense that it re-fetches; it is not push-based.

## Security handling (current)

- Organizer JWT; passwords hashed with scrypt
- Gallery password → scoped gallery JWT
- Guest upload: 15-minute presigned PUT + matching `uploadToken`
- Guest download: one-use ticket, then a 60-second R2 URL (no API file proxy)
- Gallery photo URLs: 24 hours (leaked URLs stay valid longer; turning downloads off does not kill already-issued URLs)
- CORS from `CORS_ORIGIN`
- Rate limits: auth/unlock tight per IP; **uploads capped per event** so a wedding hall on one public IP is not treated as one user; public gallery **GET**s skip the global IP cap
- Edge DDoS remains **Vercel/Cloudflare**. In-process limits do not stop a volumetric attack.

Guest identity is an event-scoped profile. A browser cookie keeps it across restarts. An optional email code restores the same uploads and votes on another device. `localStorage` still remembers the display name for older browsers, and it is not the session credential.

Preview-only when guest download is off is intentional: the client stays light and the API does not stream originals.

## Database (PostgreSQL)

`organizers` → `events` → `media` → `media_likes` / `media_download_tickets`. Also pricing plans, testimonials, FAQs (table only), guide comments, platform settings, system logs.

New: `events.require_media_approval`, `media_download_tickets`, competition columns, `guest_profiles`, `guest_email_otps`, `guest_sessions`, `rate_limit_buckets`. Apply with `pnpm db:push`.

## Missing vs unfamiliar

| Gap | Status |
|-----|--------|
| Real-time gallery | **Not built.** Refresh only. |
| Email (upload, payment, moderation) | Not built |
| Multi-organizer / team | Not built |
| GDPR guest export/delete | Guest can only clear this browser’s storage |
| Server-side ZIP | ZIP still runs in the organizer’s tab; large events can freeze |
| FAQ admin CRUD | `faqs` table exists; marketing FAQs are still hardcoded in the web app |
| Duplicate `src/validators.ts` vs `packages/shared` | Drift risk; source of truth is `packages/shared` |
| POV + reveal date | Pro only; copy is easy to skip |
| Upload deadline vs 1-month cap | Two rules; settings explain the cap |
| Shared Wi-Fi rate limit | Upload limit is now **per event**, not per IP |

## 200 guests at once — load backtest

Assumptions: one event, one venue NAT, each guest opens the gallery and (in the burst case) uploads one file. Presign + register = **2 API POSTs per file**. Bytes go to R2, not through Node.

| Scenario | Verdict | What we do |
|----------|---------|------------|
| 200 browsing | OK | Gallery GET skips the global IP cap. Lists are paginated. Images load from R2 signed URLs (24h). Watch Postgres pool size on Vercel. |
| 200 × 1 upload | OK in the model | 400 POSTs/min vs **800/event/min** budget. Quota insert is transactional (`SELECT … FOR UPDATE`). Thumbnails run after insert, not in the request. |
| 200 × 5 uploads in one minute | Over budget | 2,000 POSTs > 800. Guests will see “too many upload requests”; they retry. Raise the event cap only after a queue exists. |
| Slideshow / “live wall” | Polling | Each refresh hits DB + signing. Ask the venue not to open 200 independent slideshow tabs. |
| Downloads | OK vs old proxy | One-time ticket + short R2 GET. Do not put originals through the API. |

Unit tests in `rate-limit-policy.test.ts` encode this backtest. They fail if someone lowers the event upload budget below a 200×1-file burst.

Still required for a real wedding day: a pooled Postgres (Neon/Supabase), Cloudflare in front, and `pnpm db:push` on the new columns. A hosted load tool (k6 against staging) is the next empirical check; this backtest is the capacity contract the code must keep.

## CI

`.github/workflows/test.yml` runs `pnpm test` on every push and pull request (Node 22.23.4). A red suite must not be merged to `main`.
