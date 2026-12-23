// Resend client — plain fetch, no SDK dependency (works in Node + Workers).
// Safety: sending is opt-in. Callers must pass enabled:true explicitly;
// the default is a dry run that validates and returns the payload unsent.

export function resendConfig(env = {}) {
  const apiKey = env.RESEND_API_KEY || "";
  const from = env.ALERT_FROM || "";
  const to = (env.ALERT_TO || "").split(",").map(s => s.trim()).filter(Boolean);
  const enabled = String(env.ALERTS_ENABLED ?? "").toLowerCase() === "true";
  const missing = [
    !apiKey && "RESEND_API_KEY",
    !from && "ALERT_FROM (verified domain sender)",
    !to.length && "ALERT_TO",
  ].filter(Boolean);
  return { apiKey, from, to, enabled, missing, ready: missing.length === 0 };
}

export async function sendEmail({ config, subject, text, html, idempotencyKey },
  fetchImpl = fetch) {
  const payload = { from: config.from, to: config.to, subject, text, html };
  if (!config.enabled) return { sent: false, dryRun: true, payload, idempotencyKey };
  if (config.missing.length) throw new Error(`Resend not configured: missing ${config.missing.join(", ")}`);
  const res = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "subscription-finder/1.0",
      // Same key + same body within 24h = original response, no second email.
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey.slice(0, 256) } : {}),
    },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Resend ${res.status}: ${body.message || body.name || "send failed"}`);
    err.status = res.status;
    err.retryable = res.status === 429 || res.status >= 500;
    throw err;
  }
  return { sent: true, dryRun: false, id: body.id, payload, idempotencyKey };
}
