# Subscription Finder
**Find every recurring charge, flag overlap, and cancel with confidence.**

**Live demo:** https://subscription-finder.keneith-perales.workers.dev/ — 14 anonymised subscriptions, S$281.34/month, 15 tests pass.
Built from a real problem: 14 subscriptions totalling **S$281.34/month** found across
three bank statements — including duplicate shopping memberships and overlapping
storage plans. The public demo data is anonymised (generic names, no charge dates);
the real list stays in a git-ignored private file and is never deployed. This is Ken's first AI portfolio project, levelled up from a Muse space
into a standalone, tested codebase.

## Run it (no keys needed)
```bash
npm test     # 15 tests, incl. the S$281.34 total
npm run demo # CLI report with overlap detection
npm run serve# http://localhost:8787 dashboard + /api/summary
npm run alerts:dry-run -- --sample  # preview renewal digest, sends nothing
```
## What's inside
| Path | What |
|---|---|
| `src/core.mjs` | Detection engine: monthly normalisation, duplicates, renewals, price hikes |
| `src/demo-data.json` | Anonymised public demo: 14 subscriptions, same totals/categories, generic names, no dates |
| `tests/` | Node test suite |
| `supabase/migrations/` | Postgres schema + Row Level Security |
| `supabase/seed.sql` | Demo seed |
| `docs/ARCHITECTURE.md` | System design + AI layer roadmap |
| `src/alerts.mjs` + `src/resend.mjs` + `src/alert-job.mjs` | Renewal/price-hike digest, claim-first dedupe, disabled by default |
| `src/worker.mjs` + `wrangler.toml` | Cloudflare Worker: static site, /api/*, daily 09:00 SGT cron |
| `docs/RESEND-ALERTS.md` | Alert switches + what Ken must provide |
| `docs/CLOUDFLARE-DEPLOY.md` | Deploy guide |
| `src/supabase.mjs` | Supabase REST client (publishable key only, RLS-protected) |
| `docs/SUPABASE-SETUP.md` | Two remaining setup steps, in a table |
## Roadmap
1. Supabase backend (project `subscription-finder`, Singapore free, created 23 Dec 2026; migration run, RLS on; publishable key still to copy via secure link)
2. Resend alerts (code + tests done, disabled by default — needs API key via secure link and a verified sending domain; `neknna.com` DNS check failed 23 Dec)
3. Cloudflare Worker (anonymised version deployed live 23 Dec 2026 at https://subscription-finder.keneith-perales.workers.dev/ — verified: 14 generic subscriptions, S$281.34/month, no real names or charge dates)
4. LLM descriptor classification with deterministic guardrails
## Engineering notes
Money is integer cents; yearly/weekly charges normalise to monthly equivalents;
imports are idempotent and never overwrite user edits; RLS isolates each user's rows.
