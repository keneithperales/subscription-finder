# Resend renewal alerts — implemented, disabled by default

Code: `src/alerts.mjs` (plan + render), `src/resend.mjs` (client),
`src/alert-job.mjs` (claim-first job + Supabase wiring),
`scripts/alerts-dry-run.mjs` (safe local preview, sends nothing).

## How it works
1. Cloudflare Cron Trigger fires daily 01:00 UTC = 09:00 SGT
   (`wrangler.toml`), calling the Worker's `scheduled()` handler.
2. Job loads active subscriptions with a `next_renewal` from Supabase and
   plans alerts due within 7 days. A renewal with `price_change_cents > 0`
   becomes a **price-hike** alert (e.g. Google AI Pro promo ending).
3. Each alert is **claimed first** by inserting into `alert_log` with a
   unique `dedupe_key` (`subscription:kind:renewal-date`, migration
   `0002_alert_log_dedupe.sql`). A retried or double-fired cron finds the
   keys taken and sends nothing.
4. One **digest email** per run via `POST https://api.resend.com/emails`,
   with an `Idempotency-Key` header, then rows are marked `sent` with the
   Resend message id.

## Safety switches (all must be true before any email)
| Switch | Where | Default |
|---|---|---|
| `ALERTS_ENABLED=true` | `wrangler.toml` [vars] / dashboard | `false` — job logs and exits |
| `RESEND_API_KEY` | `wrangler secret put RESEND_API_KEY` | unset |
| `SUPABASE_SERVICE_ROLE_KEY` | `wrangler secret put …` (server-only, bypasses RLS) | unset |
| `ALERT_FROM` | verified-domain sender | placeholder |
| `ALERT_TO` | recipient address(es), comma-separated | empty |

## What Ken must provide (no signup done by Rocky)
1. **Resend account** (free tier is plenty) → API key with *sending access*.
2. **A domain he controls** for the From address → add it in Resend, paste
   the DKIM/SPF DNS records into that domain's DNS. Until verified, Resend
   only allows test sends from `onboarding@resend.dev` to his own address.
3. Decide `ALERT_TO` (which inbox gets renewal digests).
4. Run migration `0002_alert_log_dedupe.sql` in the Supabase SQL Editor.
5. Copy the Supabase **service_role** key into the Worker secret only.
   Never in chat, git, `.env.example`, or browser code.

## Preview without sending
```bash
npm run alerts:dry-run              # demo data
npm run alerts:dry-run -- --sample  # synthetic renewals this week
```
