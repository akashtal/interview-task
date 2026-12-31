import { after } from "next/server";
import { getRegistration, must, supabase } from "./db";

type Kind = "received" | "paid" | "pending" | "failed";

// The values filled into each approved template, in order ({{1}}, {{2}}, ...).
function parameters(kind: Kind, r: any): string[] {
  if (kind === "received") return [r.id, r.business, r.status];
  if (kind === "paid") return [r.id, r.business, (r.amount / 100).toFixed(2), r.payment_id];
  return [r.id];
}

function preview(kind: Kind, r: any) {
  return {
    received: `Application received. ID: ${r.id}. Business: ${r.business}. Status: ${r.status}.`,
    paid: `Payment successful. Registration ${r.id} (${r.business}). Amount: ₹${r.amount / 100}. Transaction: ${r.payment_id}.`,
    pending: `Payment pending for ${r.id}. Open your private status link and check the status before retrying.`,
    failed: `Payment failed for ${r.id}. Open your private status link to retry.`,
  }[kind];
}

// eventKey is unique in the database, so one event never sends two messages.
export async function notify(registrationId: string, kind: Kind, eventKey: string) {
  const r = await getRegistration(registrationId);
  must(
    await supabase().from("notifications").upsert(
      { registration_id: r.id, event_key: eventKey, kind, message: preview(kind, r) },
      { onConflict: "event_key", ignoreDuplicates: true },
    ),
  );
  // Send after the response, so Razorpay webhooks are answered quickly.
  after(() => send(eventKey, kind, r));
}

async function send(eventKey: string, kind: Kind, r: any) {
  const table = () => supabase().from("notifications");
  // Claim the message. A repeated event finds nothing to claim.
  const [row] = must(
    await table().update({ status: "Sending" }).eq("event_key", eventKey).in("status", ["Queued", "Failed"]).select(),
  )!;
  if (!row) return;

  let status = "Simulated";
  if (process.env.EVENT_WHATSAPP_MODE === "live") {
    try {
      const { WA_TOKEN, WA_PHONE_ID, WA_VERSION, WA_LANGUAGE } = process.env;
      const response = await fetch(`https://graph.facebook.com/${WA_VERSION}/${WA_PHONE_ID}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${WA_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: r.whatsapp,
          type: "template",
          template: {
            name: `mazel_${kind}`,
            language: { code: WA_LANGUAGE || "en_US" },
            components: [{ type: "body", parameters: parameters(kind, r).map((text) => ({ type: "text", text })) }],
          },
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) console.error("WhatsApp error", await response.text());
      status = response.ok ? "Accepted by provider" : "Failed";
    } catch (error) {
      console.error("WhatsApp error", error);
      status = "Failed";
    }
  }
  must(await table().update({ status, attempts: row.attempts + 1 }).eq("id", row.id));
}
