# Supabase setup — Subscription Finder

Project: **subscription-finder** (Singapore, free, created 23 Dec 2026)
URL: `https://rhkccqsjtedskvmyycez.supabase.co` (already wired into `src/supabase.mjs` and `.env.example`)

Only two steps are left, and both need Ken signed in:

| Step | Where | Do this |
|---|---|---|
| 1. Copy publishable key | Supabase Dashboard → **Settings → API Keys** | Under **Publishable key**, click the copy icon at the right of the `sb_publishable_…` value, then paste it into the secure link Rocky sent (not in chat) |
| 2. Create tables | Supabase Dashboard → **SQL Editor → New query** | Paste all of `supabase/migrations/0001_init.sql`, click **Run** |

Notes:
- The publishable/anon key is designed for client use; Row Level Security
  (`own rows` policy) is what protects the data.
- Never copy the **secret / service_role** key into the app, `.env`, or chat.
- After step 1, Rocky can verify the connection; after step 2, the 14 demo
  subscriptions can be seeded for a signed-in user.
