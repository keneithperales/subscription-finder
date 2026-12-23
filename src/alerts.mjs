// Renewal / price-hike alert planning + email rendering. Pure functions:
// no network, no sending. The job runner (alert-job.mjs) owns side effects.
import { renewalAlerts, priceHikes, fmtSGD, monthlyCents } from "./core.mjs";

export const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// One alert per subscription per renewal date per kind. This key is stored
// in alert_log.dedupe_key (unique) and reused as the Resend idempotency
// suffix, so retries and double cron fires cannot email twice.
export const dedupeKey = a => `${a.subscriptionId}:${a.kind}:${a.nextRenewal ?? "na"}`;

export function planAlerts(list, { today = new Date(), withinDays = 7, sentKeys = new Set() } = {}) {
  const renewals = renewalAlerts(list, today, withinDays).map(s => ({
    kind: s.daysUntil === 0 ? "renewal-today" : "renewal-soon",
    subscriptionId: s.id, name: s.name, amountCents: s.amountCents,
    monthlyCents: monthlyCents(s), currency: s.currency ?? "SGD",
    nextRenewal: s.nextRenewal, daysUntil: s.daysUntil, status: s.status,
    priceChangeCents: s.priceChangeCents ?? null,
  }));
  // Price hikes (e.g. promo expiry) only alert when tied to an upcoming
  // renewal inside the window; a stale price_change with no date is noise.
  const hikeIds = new Set(priceHikes(list).map(s => s.id));
  for (const a of renewals) if (hikeIds.has(a.subscriptionId)) a.kind = "price-hike";
  return renewals
    .map(a => ({ ...a, dedupeKey: dedupeKey(a) }))
    .filter(a => !sentKeys.has(a.dedupeKey));
}

const when = a => a.daysUntil === 0 ? "today" : a.daysUntil === 1 ? "tomorrow" : `in ${a.daysUntil} days`;

export function alertSubject(alerts) {
  if (alerts.length === 1) {
    const a = alerts[0];
    return a.kind === "price-hike"
      ? `Price goes up ${when(a)}: ${a.name} — ${fmtSGD(a.amountCents)}`
      : `Renews ${when(a)}: ${a.name} — ${fmtSGD(a.amountCents)}`;
  }
  const total = alerts.reduce((t, a) => t + a.amountCents, 0);
  return `${alerts.length} subscriptions renewing soon — ${fmtSGD(total)} total`;
}

// One digest email per run (not one per subscription): fewer emails,
// one idempotency key, one alert_log claim batch.
export function renderDigest(alerts, { appUrl = "http://localhost:8787" } = {}) {
  const rows = alerts.map(a => {
    const hike = a.kind === "price-hike" && a.priceChangeCents
      ? ` (up ${fmtSGD(a.priceChangeCents)})` : "";
    return { ...a, hike };
  });
  const text = [
    "Subscription Finder — renewals coming up", "",
    ...rows.map(a => `- ${a.name}: ${fmtSGD(a.amountCents)}${a.hike}, renews ${a.nextRenewal} (${when(a)}), status: ${a.status}`),
    "", `Review keep / cancel: ${appUrl}`,
    "You only get this because alerts are enabled. No charge is made by this email.",
  ].join("\n");
  const html = `<!doctype html><body style="font-family:system-ui;max-width:560px;margin:24px auto;color:#0f172a">
<h2>Renewals coming up</h2>
<table style="width:100%;border-collapse:collapse">
${rows.map(a => `<tr>
<td style="padding:10px;border-bottom:1px solid #e2e8f0"><b>${escapeHtml(a.name)}</b><br>
<span style="color:#64748b">renews ${escapeHtml(a.nextRenewal)} (${when(a)}) · ${escapeHtml(a.status)}</span></td>
<td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right"><b>${fmtSGD(a.amountCents)}</b>${a.hike ? `<br><span style="color:#b45309">up ${fmtSGD(a.priceChangeCents)}</span>` : ""}</td></tr>`).join("")}
</table>
<p><a href="${escapeHtml(appUrl)}" style="display:inline-block;background:#0f172a;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Review keep / cancel</a></p>
<p style="color:#64748b;font-size:13px">You only get this because alerts are enabled. No charge is made by this email.</p>
</body>`;
  return { subject: alertSubject(alerts), text, html };
}
