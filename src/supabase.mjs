// Supabase REST client — no dependency, publishable/anon key only.
// RLS ("own rows" policy) protects each user's rows; never put a
// service_role / secret key in browser or client code.
export const SUPABASE_URL = "https://rhkccqsjtedskvmyycez.supabase.co";

export function supabaseConfig(env = process.env) {
  const url = env.SUPABASE_URL || SUPABASE_URL;
  const anonKey = env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || "";
  return { url, anonKey, ready: Boolean(url && anonKey) };
}

// Map a demo/app subscription to a public.subscriptions row.
export function toRow(s, userId) {
  return {
    user_id: userId,
    name: s.name,
    descriptor: s.descriptor ?? "",
    amount_cents: s.amountCents,
    currency: s.currency ?? "SGD",
    frequency: s.frequency ?? "monthly",
    category: s.category ?? "Other",
    last_charge_date: s.lastChargeDate ?? null,
    next_renewal: s.nextRenewal ?? null,
    price_change_cents: s.priceChangeCents ?? null,
    status: s.status ?? "keep",
    review_reason: s.reviewReason ?? null,
    notes: s.notes ?? null,
    times_seen: s.timesSeen ?? 1,
  };
}

// Map a database row back to the app shape used by core.mjs.
export function fromRow(r) {
  return {
    id: r.id, name: r.name, descriptor: r.descriptor,
    amountCents: r.amount_cents, currency: r.currency,
    frequency: r.frequency, category: r.category,
    lastChargeDate: r.last_charge_date, nextRenewal: r.next_renewal,
    priceChangeCents: r.price_change_cents, status: r.status,
    reviewReason: r.review_reason, notes: r.notes, timesSeen: r.times_seen,
  };
}

export async function fetchSubscriptions({ url, anonKey, accessToken }, fetchImpl = fetch) {
  if (!anonKey) throw new Error("Missing SUPABASE_ANON_KEY (publishable key)");
  const res = await fetchImpl(`${url}/rest/v1/subscriptions?select=*&order=next_renewal.asc`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken || anonKey}`,
    },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return (await res.json()).map(fromRow);
}
