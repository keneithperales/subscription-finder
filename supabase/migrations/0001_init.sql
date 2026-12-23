create extension if not exists pgcrypto;
create table public.subscriptions(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null, descriptor text not null default '', amount_cents int not null check(amount_cents>=0),
 currency text not null default 'SGD', frequency text not null default 'monthly' check(frequency in('weekly','monthly','yearly')),
 category text not null default 'Other', last_charge_date date, next_renewal date, price_change_cents int,
 status text not null default 'keep' check(status in('keep','review','cancelled')),
 review_reason text, notes text, times_seen int not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index subscriptions_user_renewal_idx on public.subscriptions(user_id,next_renewal);
alter table public.subscriptions enable row level security;
create policy "own rows" on public.subscriptions for all using(auth.uid()=user_id) with check(auth.uid()=user_id);
create table public.alert_log(id uuid primary key default gen_random_uuid(),subscription_id uuid references public.subscriptions(id) on delete cascade,
 kind text not null,sent_at timestamptz not null default now(),unique(subscription_id,kind,sent_at));
