import test from "node:test"; import assert from "node:assert/strict";
import { planAlerts, renderDigest, escapeHtml } from "../src/alerts.mjs";
import { resendConfig, sendEmail } from "../src/resend.mjs";
import { runAlertJob } from "../src/alert-job.mjs";
import { handleFetch, handleScheduled } from "../src/worker.mjs";

const today = new Date("2027-01-05T09:00:00");
const subs = [
  { id: "a", name: "Google AI Plus", amountCents: 698, frequency: "monthly", status: "review", nextRenewal: "2027-01-08" },
  { id: "b", name: "Google AI Pro", amountCents: 2899, frequency: "monthly", status: "keep", nextRenewal: "2027-01-11", priceChangeCents: 2500 },
  { id: "c", name: "Far Away", amountCents: 100, frequency: "monthly", status: "keep", nextRenewal: "2027-02-01" },
  { id: "d", name: "Cancelled", amountCents: 100, frequency: "monthly", status: "cancelled", nextRenewal: "2027-01-06" },
];

test("plan: window, cancelled excluded, price-hike kind, dedupe keys", () => {
  const alerts = planAlerts(subs, { today });
  assert.deepEqual(alerts.map(a => a.name), ["Google AI Plus", "Google AI Pro"]);
  assert.equal(alerts[1].kind, "price-hike");
  assert.equal(alerts[0].dedupeKey, "a:renewal-soon:2027-01-08");
  assert.equal(planAlerts(subs, { today, sentKeys: new Set(alerts.map(a => a.dedupeKey)) }).length, 0);
});

test("digest escapes HTML and shows totals", () => {
  const evil = [{ ...planAlerts(subs, { today })[0], name: "<script>x</script>" }];
  const { subject, html, text } = renderDigest(evil, { appUrl: "https://app.example" });
  assert.ok(!html.includes("<script>x")); assert.ok(html.includes("&lt;script&gt;"));
  assert.match(subject, /Renews in 3 days/); assert.match(text, /S\$6\.98/);
  assert.equal(escapeHtml(`a&"'`), "a&amp;&quot;&#39;");
});

test("resend config: disabled by default, missing reported", () => {
  const c = resendConfig({});
  assert.equal(c.enabled, false); assert.equal(c.ready, false);
  assert.deepEqual(c.missing.length, 3);
  assert.equal(resendConfig({ ALERTS_ENABLED: "true" }).enabled, true);
});

test("sendEmail dry-runs without touching network", async () => {
  let called = false;
  const r = await sendEmail({ config: { enabled: false, from: "a@b.c", to: ["d@e.f"], missing: [] },
    subject: "s", text: "t", html: "<p>t</p>" }, async () => { called = true; });
  assert.equal(r.dryRun, true); assert.equal(called, false);
});

test("sendEmail posts with bearer + idempotency key", async () => {
  let seen;
  const fetchImpl = async (url, init) => { seen = { url, init };
    return { ok: true, status: 200, json: async () => ({ id: "em_1" }) }; };
  const r = await sendEmail({ config: { enabled: true, apiKey: "re_test", from: "a@b.c", to: ["d@e.f"], missing: [] },
    subject: "s", text: "t", html: "<p>t</p>", idempotencyKey: "k/1" }, fetchImpl);
  assert.equal(r.id, "em_1"); assert.equal(seen.url, "https://api.resend.com/emails");
  assert.equal(seen.init.headers.Authorization, "Bearer re_test");
  assert.equal(seen.init.headers["Idempotency-Key"], "k/1");
});

test("job: claim-first, second run sends nothing", async () => {
  const claimed = new Set(); let sends = 0;
  const deps = {
    subscriptions: subs, today,
    config: { enabled: true, apiKey: "re_test", from: "a@b.c", to: ["d@e.f"], missing: [] },
    claim: async a => claimed.has(a.dedupeKey) ? false : (claimed.add(a.dedupeKey), true),
    fetchImpl: async () => { sends++; return { ok: true, status: 200, json: async () => ({ id: "em_2" }) }; },
  };
  const first = await runAlertJob(deps);
  assert.equal(first.sent, true); assert.equal(first.alerts.length, 2);
  const second = await runAlertJob({ ...deps, sentKeys: claimed });
  assert.equal(second.sent, false); assert.equal(sends, 1);
});

test("worker: health, summary, 404, scheduled disabled = no send", async () => {
  const health = await (await handleFetch(new Request("https://x/api/health"), {})).json();
  assert.equal(health.ok, true); assert.equal(health.alertsEnabled, false);
  const summary = await (await handleFetch(new Request("https://x/api/summary"), {})).json();
  assert.equal(summary.summary.monthlyTotalCents, 28134);
  assert.equal((await handleFetch(new Request("https://x/api/nope"), {})).status, 404);
  assert.deepEqual(await handleScheduled({}, {}), { sent: false, reason: "disabled" });
});
