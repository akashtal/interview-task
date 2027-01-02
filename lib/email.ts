import { notificationLinks } from "./notification-links";
import { paymentReceipt } from "./receipt";
export async function sendEmail(kind: string, r: any, message: string, audience: "user" | "owner" = "user") {
  if (process.env.EVENT_EMAIL_MODE === "simulation") return "Simulated";
  const { TURBOSMTP_CONSUMER_KEY: key, TURBOSMTP_CONSUMER_SECRET: secret, TURBOSMTP_FROM: from } = process.env;
  const to = audience === "owner" ? process.env.OWNER_EMAIL : r.email;
  if (process.env.EVENT_EMAIL_MODE !== "live" || !key || !secret || !from || !to) {
    console.error("Email configuration required", { audience, liveMode: process.env.EVENT_EMAIL_MODE === "live", credentialsPresent: !!key && !!secret, senderPresent: !!from, recipientPresent: !!to });
    return "Configuration required";
  }
  const links = notificationLinks(r.id);
  const titles: Record<string, string> = { received: "Application received", paid: "Registration confirmed — payment received", pending: "Payment pending", failed: "Payment unsuccessful" };
  const attachments = kind === "paid" ? [{ name: `Mazel-${r.id}.pdf`, type: "application/pdf", content: (await paymentReceipt(r)).toString("base64") }] : undefined;
  const endpoint = process.env.TURBOSMTP_REGION === "eu" ? "https://api.eu.turbo-smtp.com/api/v2/mail/send" : "https://api.turbo-smtp.com/api/v2/mail/send";
  const response = await fetch(endpoint, {
    method: "POST", headers: { consumerKey: key, consumerSecret: secret, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject: `Mazel | ${audience === "owner" ? "Owner update: " : ""}${titles[kind] || "Registration update"} | ${r.id}`,
      content: `${message}\n\n${audience === "owner" ? "Open organiser dashboard" : "Visit your registration"}: ${audience === "owner" ? links.admin : links.visit}${kind === "paid" ? `\nDownload payment receipt: ${links.receipt}` : ""}\n\nPrivate links expire after 90 days. Keep them confidential.\nMazel North East Trade & Culture Expo`, attachments,
    }), signal: AbortSignal.timeout(10000),
  });
  let result: any; try { result = await response.json(); } catch {}
  if (!response.ok || result?.message !== "OK" || !result?.mid) {
    console.error("Email provider rejected message", { httpStatus: response.status, providerCode: typeof result?.error_code === "number" ? result.error_code : undefined, audience });
    return "Failed";
  }
  return "Accepted by provider";
}
