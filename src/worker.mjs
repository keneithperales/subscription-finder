// Cloudflare Worker: serves public/ via ASSETS, /api/* from code, and the
// daily Resend alert scan from the Cron Trigger in wrangler.toml.
// Secrets (wrangler secret put): RESEND_API_KEY, SUPABASE_SERVICE_ROLE_KEY.
// Plain vars live in wrangler.toml [vars]. ALERTS_ENABLED defaults false:
// deploying this Worker sends no email until Ken flips it deliberately.
import data from "./demo-data.json" with { type: "json" };
import { summarize } from "./core.mjs";
import { resendConfig } from "./resend.mjs";
import { runAlertJob, supabaseAdmin } from "./alert-job.mjs";

const json = (obj, status = 200) => new Response(JSON.stringify(obj),
  { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function handleFetch(request, env = {}) {
  const url = new URL(request.url);
  if (url.pathname === "/api/health") return json({
    ok: true, service: "subscription-finder",
    alertsEnabled: resendConfig(env).enabled,
    resendReady: resendConfig(env).ready,
    supabaseConfigured: Boolean(env.SUPABASE_URL),
  });
  if (url.pathname === "/api/summary")
    return json({ summary: summarize(data), subscriptions: data, source: "demo" });
  if (url.pathname.startsWith("/api/")) return json({ error: "not found" }, 404);
  if (env.ASSETS) return env.ASSETS.fetch(request);
  return new Response("Subscription Finder", { headers: { "content-type": "text/plain" } });
}

export async function handleScheduled(event, env = {}, deps = {}) {
  const config = resendConfig(env);
  if (!config.enabled) { console.log("alerts disabled (ALERTS_ENABLED != true); skipping"); return { sent: false, reason: "disabled" }; }
  const db = deps.db ?? supabaseAdmin(env);
  const [subscriptions, sentKeys] = await Promise.all([
    db.fetchActive(deps.fetchImpl), db.fetchSentKeys(deps.fetchImpl)]);
  return runAlertJob({
    subscriptions, sentKeys, config, appUrl: env.APP_URL,
    claim: a => db.claim(a, deps.fetchImpl),
    markSent: (alerts, id) => db.markSent(alerts, id, deps.fetchImpl),
    fetchImpl: deps.fetchImpl, log: m => console.log(m),
  });
}

export default {
  fetch: handleFetch,
  scheduled: (event, env, ctx) => ctx.waitUntil(handleScheduled(event, env)),
};
