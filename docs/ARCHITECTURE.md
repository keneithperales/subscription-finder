# Architecture
```mermaid
flowchart LR
 Statements[Bank statement PDFs] --> Import[Import + descriptor normalisation]
 Import --> Core[Detection core: cadence, duplicates, price hikes]
 Core --> DB[(Supabase Postgres + RLS)]
 DB --> Web[Cloudflare Pages web app]
 DB --> Cron[Daily renewal scan]
 Cron --> Resend[Resend email alerts]
```
Design choices: integer cents (no float money), monthly-equivalent normalisation, RLS per user,
idempotent import (never overwrite user edits), alert de-duplication in `alert_log`.
AI layer (roadmap): LLM classifies unknown descriptors + explains review reasons; deterministic
rules stay authoritative for amounts/dates — the model never invents a charge.
