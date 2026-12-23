#!/usr/bin/env node
// Dry-run the alert job against demo/sample data. Sends NOTHING, ever:
// config.enabled is forced false here regardless of env.
//   node scripts/alerts-dry-run.mjs           # demo data (no renewal dates)
//   node scripts/alerts-dry-run.mjs --sample  # synthetic renewals this week
import data from "../src/demo-data.json" with { type: "json" };
import { runAlertJob } from "../src/alert-job.mjs";
import { renderDigest } from "../src/alerts.mjs";

const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const sample = [
  { id: "s1", name: "Google AI Plus", amountCents: 698, frequency: "monthly", category: "AI & Software", status: "review", nextRenewal: inDays(3), priceChangeCents: null },
  { id: "s2", name: "Google AI Pro", amountCents: 2899, frequency: "monthly", category: "AI & Software", status: "keep", nextRenewal: inDays(6), priceChangeCents: 2500 },
  { id: "s3", name: "Suno Pro", amountCents: 1498, frequency: "monthly", category: "AI & Software", status: "review", nextRenewal: inDays(20), priceChangeCents: null },
];
const list = process.argv.includes("--sample") ? sample : data;
const result = await runAlertJob({
  subscriptions: list,
  config: { enabled: false, from: "alerts@example.com", to: ["you@example.com"], missing: [] },
  appUrl: process.env.APP_URL || "http://localhost:8787",
  log: m => console.log(m),
});
if (result.alerts.length) {
  const { subject, text } = renderDigest(result.alerts, {});
  console.log(`\n--- would send ---\nSubject: ${subject}\n\n${text}`);
} else console.log("Nothing due in the next 7 days.");
