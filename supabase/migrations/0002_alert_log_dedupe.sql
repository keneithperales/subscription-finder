-- Alert de-duplication: claim-first inserts keyed by
-- (subscription, kind, renewal date). Run after 0001_init.sql.
alter table public.alert_log
  add column if not exists dedupe_key text,
  add column if not exists status text not null default 'claimed'
    check (status in ('claimed','sent','failed')),
  add column if not exists provider_id text;
create unique index if not exists alert_log_dedupe_key_uidx
  on public.alert_log (dedupe_key) where dedupe_key is not null;
-- alert_log has RLS enabled with no policies (0001 + dashboard choice):
-- only the service_role cron can read/write it. Keep it that way.
