import { sendEmail } from "./email";
import { after } from "next/server";
import { getRegistration, must, supabase } from "./db";

type Kind = "received" | "paid" | "pending" | "failed";

// Matches the named variables in the active Mazel templates in Testing Info.
function parameters(kind: Kind, r: any) {
  const values: Record<string, string> = { registration_id: r.id };
  if (kind === "received" || kind === "paid") values.business_name = r.business;
  if (kind === "received") values.status = r.status;
  if (kind === "paid") {
    values.amount = (r.amount / 100).toFixed(2);
    values.payment_id = r.payment_id;
  }
  return Object.entries(values).map(([parameter_name, text]) => ({ type: "text", parameter_name, text }));
}

function preview(kind: Kind, r: any) {
  return {
    received: `Application received. ID: ${r.id}. Business: ${r.business}. Status: ${r.status}.`,
    paid: `Payment successful. Registration ${r.id} (${r.business}). Amount: ₹${r.amount / 100}. Transaction: ${r.payment_id}.`,
    pending: `Payment pending for ${r.id}. Open your private status link and check the status before retrying.`,
    failed: `Payment failed for ${r.id}. Open your private status link to retry.`,
  }[kind];
}

// Separate event keys keep email and WhatsApp delivery independent.
export async function notify(registrationId: string, kind: Kind, eventKey: string) {
  const r = await getRegistration(registrationId);
  for (const channel of ["whatsapp", "email"] as const) {
    const key = channel === "email" ? `${eventKey}:email` : eventKey;
    must(await supabase().from("notifications").upsert({
      registration_id: r.id, event_key: key,
      kind: channel === "email" ? `email_${kind}` : kind, message: preview(kind, r),
    }, { onConflict: "event_key", ignoreDuplicates: true }));
    after(async () => {
      try { await send(key, kind, r, channel); }
      catch { console.error("Notification status could not be saved", channel); }
    });
  }
}

export async function retryNotifications(registrationId: string) {
  const r = await getRegistration(registrationId);
  const rows = must(await supabase().from("notifications").select("event_key,kind")
    .eq("registration_id", registrationId).in("status", ["Queued", "Failed", "Configuration required"])) || [];
  for (const row of rows) {
    const channel = row.kind.startsWith("email_") ? "email" : "whatsapp";
    const kind = row.kind.replace(/^email_/, "") as Kind;
    after(async () => { try { await send(row.event_key, kind, r, channel); } catch { console.error("Notification retry failed", channel); } });
  }
}

async function send(eventKey: string, kind: Kind, r: any, channel: "email" | "whatsapp") {
  const table = () => supabase().from("notifications");
  const [row] = must(await table().update({ status: "Sending" }).eq("event_key", eventKey)
    .in("status", ["Queued", "Failed", "Configuration required"]).select())!;
  if (!row) return;
  const attempt = row.attempts + 1;
  must(await table().update({ attempts: attempt }).eq("id", row.id));
  let status = "Simulated";
  try {
    const current = await getRegistration(r.id);
    if (current.payment_status === "Paid" && ["pending", "failed"].includes(kind)) status = "Superseded";
    else if (channel === "email") {
      status = await sendEmail(kind, r, row.message);
    } else if (process.env.EVENT_WHATSAPP_MODE === "live") {
      const { WA_TOKEN, WA_PHONE_ID, WA_VERSION, WA_LANGUAGE } = process.env;
      if (!WA_TOKEN || !WA_PHONE_ID || !WA_VERSION) status = "Configuration required";
      else {
        const response = await fetch(`https://graph.facebook.com/${WA_VERSION}/${WA_PHONE_ID}/messages`, {
          method: "POST", headers: { Authorization: `Bearer ${WA_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({ messaging_product: "whatsapp", to: r.whatsapp,
            biz_opaque_callback_data: JSON.stringify({ key: eventKey, attempt }),
            type: "template", template: {
            name: `mazel_${kind}`, language: { code: WA_LANGUAGE || "en" },
            components: [{ type: "body", parameters: parameters(kind, r) }],
          }}), signal: AbortSignal.timeout(10000),
        });
        status = response.ok ? "Accepted by provider" : "Failed";
        if (!response.ok) {
          let providerError: any;
          try { providerError = (await response.json())?.error; } catch {}
          console.error("WhatsApp provider rejected message", JSON.stringify({
            httpStatus: response.status,
            code: providerError?.code,
            subcode: providerError?.error_subcode,
            type: providerError?.type,
          }));
        }
      }
    }
  } catch { status = "Failed"; }
  // A delivery webhook may arrive before this HTTP response finishes.
  must(await table().update({ status }).eq("id", row.id).eq("attempts", attempt).eq("status", "Sending"));
}
