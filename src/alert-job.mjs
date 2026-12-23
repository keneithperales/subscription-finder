// Daily alert job: plan -> claim in alert_log -> send one digest -> mark sent.
// Claim-first means a crashed/retried run finds its dedupe keys already
// taken and sends nothing twice. All I/O is injected, so tests use fakes
// and the CLI/Worker wire real Supabase + Resend.
import { planAlerts, renderDigest } from "./alerts.mjs";
import { sendEmail } from "./resend.mjs";

export async function runAlertJob({
  subscriptions, sentKeys = new Set(), today = new Date(), withinDays = 7,
  config, appUrl, claim = async () => true, markSent = async () => {},
  fetchImpl = fetch, log = () => {},
}) {
  const alerts = planAlerts(subscriptions, { today, withinDays, sentKeys });
  if (!alerts.length) { log("no alerts due"); return { alerts: [], sent: false, reason: "none-due" }; }

  const claimed = [];
  for (const a of alerts) if (await claim(a)) claimed.push(a);
  if (!claimed.length) { log("all alerts already claimed"); return { alerts: [], sent: false, reason: "already-claimed" }; }

  const { subject, text, html } = renderDigest(claimed, { appUrl });
  const day = today.toISOString().slice(0, 10);
  const result = await sendEmail(
    { config, subject, text, html, idempotencyKey: `renewal-digest/${day}/${claimed.map(a => a.dedupeKey).join(",")}` },
    fetchImpl);
  if (result.sent) await markSent(claimed, result.id);
  log(result.sent ? `sent digest ${result.id} (${claimed.length} alerts)`
    : `dry run: would send "${subject}" (${claimed.length} alerts)`);
  return { alerts: claimed, sent: result.sent, dryRun: result.dryRun, id: result.id, subject };
}

// --- Supabase wiring (server-side only) -------------------------------------
// The cron runs outside a user session, so it needs the service_role key
// as a Worker secret. That key bypasses RLS: never ship it to the browser,
// never commit it. The publishable key stays client-side only.
export function supabaseAdmin(env = {}) {
  const url = env.SUPABASE_URL || "https://rhkccqsjtedskvmyycez.supabase.co";
  const key = env.SUPABASE_SERVICE_ROLE_KEY || "";
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const call = async (path, init = {}, fetchImpl = fetch) => {
    if (!key) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY (Worker secret)");
    const res = await fetchImpl(`${url}/rest/v1/${path}`, { ...init, headers: { ...headers, ...init.headers } });
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
    return res.status === 204 ? null : res.json().catch(() => null);
  };
  return {
    async fetchActive(fetchImpl) {
      const { fromRow } = await import("./supabase.mjs");
      const rows = await call("subscriptions?select=*&status=neq.cancelled&next_renewal=not.is.null&order=next_renewal.asc", {}, fetchImpl);
      return rows.map(fromRow);
    },
    async fetchSentKeys(fetchImpl) {
      const rows = await call("alert_log?select=dedupe_key&dedupe_key=not.is.null", {}, fetchImpl);
      return new Set(rows.map(r => r.dedupe_key));
    },
    // Insert wins the claim; unique(dedupe_key) makes losers get 409.
    async claim(alert, fetchImpl) {
      try {
        await call("alert_log", {
          method: "POST", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ subscription_id: alert.subscriptionId, kind: alert.kind, dedupe_key: alert.dedupeKey, status: "claimed" }),
        }, fetchImpl);
        return true;
      } catch (e) { if (String(e.message).includes("409")) return false; throw e; }
    },
    async markSent(alerts, providerId, fetchImpl) {
      for (const a of alerts) await call(`alert_log?dedupe_key=eq.${encodeURIComponent(a.dedupeKey)}`, {
        method: "PATCH", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ status: "sent", provider_id: providerId ?? null, sent_at: new Date().toISOString() }),
      }, fetchImpl);
    },
  };
}
