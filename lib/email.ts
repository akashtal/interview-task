// Uses the existing turboSMTP HTTP credentials; no SMTP socket is required.
export async function sendEmail(kind: string, r: { email: string; id: string }, message: string) {
  if (process.env.EVENT_EMAIL_MODE !== "live") return "Simulated";
  const { TURBOSMTP_CONSUMER_KEY: key, TURBOSMTP_CONSUMER_SECRET: secret, TURBOSMTP_FROM: from } = process.env;
  if (!key || !secret || !from) return "Configuration required";
  const titles: Record<string, string> = {
    received: "Application received", paid: "Registration confirmed — payment received",
    pending: "Payment pending", failed: "Payment unsuccessful",
  };
  const endpoint = process.env.TURBOSMTP_REGION === "eu"
    ? "https://api.eu.turbo-smtp.com/api/v2/mail/send" : "https://api.turbo-smtp.com/api/v2/mail/send";
  const response = await fetch(endpoint, {
    method: "POST", headers: { consumerKey: key, consumerSecret: secret, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: r.email, subject: `Mazel | ${titles[kind] || "Registration update"} | ${r.id}`,
      content: `${message}\n\nKeep your saved private registration link to check your status.\nMazel North East Trade & Culture Expo\nSandbox demonstration — no real payment collected.`,
    }), signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) { console.error("Email provider rejected message", response.status); return "Failed"; }
  const result = await response.json();
  return result.message === "OK" && result.mid ? "Accepted by provider" : "Failed";
}
