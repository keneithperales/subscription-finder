# Cloudflare deploy — Worker (site + API + cron in one)

`wrangler.toml` + `src/worker.mjs` deploy a single Worker:
- `public/` served as static assets (ASSETS binding)
- `/api/health`, `/api/summary` from Worker code
- Cron Trigger `0 1 * * *` UTC = 09:00 SGT daily → Resend alert scan
  (no-op while `ALERTS_ENABLED=false`)

## Deploy (needs Ken's Cloudflare account — not done yet)
```bash
npx wrangler login                 # Ken signs in, approves in browser
npx wrangler deploy                # -> https://subscription-finder.<account>.workers.dev
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler tail                  # live logs; check cron runs
```
Then set dashboard vars: `SUPABASE_ANON_KEY` (publishable, client-safe),
`ALERT_FROM`, `ALERT_TO`, `APP_URL` (real deployed URL). Only flip
`ALERTS_ENABLED` to `"true"` after the Resend domain verifies and a
dry-run digest looks right. Custom domain optional (Workers → Settings →
Domains & Routes) — needs a domain on Ken's Cloudflare account.

## Local dev
```bash
npm test                 # unit tests incl. Worker handlers
npm run serve            # Node server, same /api/summary shape
npx wrangler dev         # Worker locally (needs wrangler installed)
# trigger cron locally: curl "http://localhost:8787/cdn-cgi/handler/scheduled"
```
## Costs / limits
Workers free plan covers this easily (1 cron of 5 allowed, static assets
free). No paid plan needed. Nothing here spends money by itself; Resend
and Supabase free tiers likewise. The only possible cost is a domain
registration if Ken wants a custom From/domain and does not own one.
