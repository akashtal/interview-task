import { sendEmail } from "./email";
import { after } from "next/server";
import { getRegistration, must, supabase } from "./db";
import { notificationLinks } from "./notification-links";

type Kind = "received" | "paid" | "pending" | "failed";
type Channel = "whatsapp" | "email";
type Audience = "user" | "owner";
export function parameters(kind: Kind, r: any) {
  const values: Record<string, string> = { registration_id: r.id };
  if (kind === "received" || kind === "paid") values.business_name = r.business;
  if (kind === "received") values.status = r.status;
  if (kind === "paid") { values.amount = (r.amount / 100).toFixed(2); values.payment_id = r.payment_id; }
  return Object.entries(values).map(([parameter_name, text]) => ({ type: "text", parameter_name, text }));
}
export function preview(kind: Kind, r: any, owner = false) {
  const messages = {
    received: `Thank you for registering with Mazel. Application ${r.id} for ${r.business} has been received. Status: ${r.status}. Please complete payment to confirm your registration.`,
    paid: `Your Mazel registration is confirmed. Registration ID: ${r.id}. Business: ${r.business}. Amount paid: INR ${(r.amount / 100).toFixed(2)}. Payment reference: ${r.payment_id}. Your payment receipt is included.`,
    pending: `Payment for Mazel registration ${r.id} is awaiting confirmation. Visit your registration page to check the latest status before making another payment.`,
    failed: `Payment for Mazel registration ${r.id} was unsuccessful. Your application is saved. Visit your registration page to review the payment status and retry.`,
  };
  return owner ? `Owner notification: ${kind === "paid" ? "registration confirmed" : "new application received"}. Registration ID: ${r.id}. Business: ${r.business}. Status: ${r.status}. Amount: INR ${(r.amount / 100).toFixed(2)}.${kind === "paid" ? ` Payment reference: ${r.payment_id}.` : ""}` : messages[kind];
}
export async function notify(registrationId: string, kind: Kind, eventKey: string) {
  const r = await getRegistration(registrationId);
  const audiences: Audience[] = ["user", ...(["received", "paid"].includes(kind) ? ["owner" as const] : [])];
  for (const audience of audiences) for (const channel of ["whatsapp", "email"] as const) {
    const key = `${eventKey}${audience === "owner" ? ":owner" : ""}${channel === "email" ? ":email" : ""}`;
    must(await supabase().from("notifications").upsert({ registration_id: r.id, event_key: key,
      kind: `${channel === "email" ? "email_" : ""}${audience === "owner" ? "owner_" : ""}${kind}`,
      message: preview(kind, r, audience === "owner"),
    }, { onConflict: "event_key", ignoreDuplicates: true }));
    after(async () => { try { await send(key, kind, r, channel, audience); } catch { console.error("Notification status could not be saved", channel, audience); } });
  }
}
export async function retryNotifications(registrationId: string) {
  const r = await getRegistration(registrationId);
  const rows = must(await supabase().from("notifications").select("event_key,kind").eq("registration_id", registrationId)
    .in("status", ["Queued", "Failed", "Configuration required"])) || [];
  for (const row of rows) {
    const channel: Channel = row.kind.startsWith("email_") ? "email" : "whatsapp";
    const type = row.kind.replace(/^email_/, "");
    const audience: Audience = type.startsWith("owner_") ? "owner" : "user";
    const kind = type.replace(/^owner_/, "") as Kind;
    after(async () => { try { await send(row.event_key, kind, r, channel, audience); } catch { console.error("Notification retry failed", channel, audience); } });
  }
}
const phone = (value: string) => value.replace(/\D/g, "");
async function send(eventKey: string, kind: Kind, r: any, channel: Channel, audience: Audience) {
  const table = () => supabase().from("notifications");
  const [row] = must(await table().update({ status: "Sending" }).eq("event_key", eventKey)
    .in("status", ["Queued", "Failed", "Configuration required"]).select())!;
  if (!row) return;
  const attempt = row.attempts + 1;
  must(await table().update({ attempts: attempt }).eq("id", row.id));
  let status = "Simulated";
  try {
    r = await getRegistration(r.id);
    if (r.payment_status === "Paid" && ["pending", "failed"].includes(kind)) status = "Superseded";
    else if (channel === "email") status = await sendEmail(kind, r, preview(kind, r, audience === "owner"), audience);
    else if (process.env.EVENT_WHATSAPP_MODE === "live") {
      const { WA_TOKEN, WA_PHONE_ID, WA_VERSION, WA_LANGUAGE, WA_BUSINESS_NUMBER } = process.env;
      const to = phone(audience === "owner" ? process.env.OWNER_WHATSAPP || "" : r.whatsapp);
      // v2 templates require Meta approval. Never send incompatible components to old templates.
      if (!WA_TOKEN || !WA_PHONE_ID || !WA_VERSION || !WA_BUSINESS_NUMBER || !/^[1-9]\d{7,14}$/.test(to) || to === phone(WA_BUSINESS_NUMBER) || (audience === "owner" && process.env.WA_TEMPLATE_VERSION !== "v2")) {
        status = "Configuration required";
        console.error("WhatsApp configuration required", { audience, senderRecipientConflict: to === phone(WA_BUSINESS_NUMBER || ""), templatesReady: process.env.WA_TEMPLATE_VERSION === "v2" });
      } else {
        const upgraded = process.env.WA_TEMPLATE_VERSION === "v2";
        const links = upgraded ? notificationLinks(r.id) : undefined;
        const components: any[] = [{ type: "body", parameters: parameters(kind, r) }];
        if (upgraded && kind === "paid") components.unshift({ type: "header", parameters: [{ type: "document", document: { link: links!.receipt, filename: `Mazel-${r.id}.pdf` } }] });
        // Owner template has a static /admin button and never receives vendor access credentials.
        if (upgraded && audience === "user") components.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: links!.suffix }] });
        const response = await fetch(`https://graph.facebook.com/${WA_VERSION}/${WA_PHONE_ID}/messages`, {
          method: "POST", headers: { Authorization: `Bearer ${WA_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({ messaging_product: "whatsapp", to, biz_opaque_callback_data: JSON.stringify({ key: eventKey, attempt }),
            type: "template", template: { name: `mazel_${audience === "owner" ? "owner_" : ""}${kind}${upgraded ? "_v2" : ""}`, language: { code: WA_LANGUAGE || "en" }, components } }),
          signal: AbortSignal.timeout(10000),
        });
        status = response.ok ? "Accepted by provider" : "Failed";
        if (!response.ok) {
          let error: any; try { error = (await response.json())?.error; } catch {}
          console.error("WhatsApp provider rejected message", { httpStatus: response.status, code: error?.code, subcode: error?.error_subcode, type: error?.type, audience });
        }
      }
    }
  } catch (error) {
    status = error instanceof Error && /configuration required|Invalid URL|SITE_URL/.test(error.message) ? "Configuration required" : "Failed";
    console.error("Notification delivery unsuccessful", { channel, audience, status });
  }
  must(await table().update({ status }).eq("id", row.id).eq("attempts", attempt).eq("status", "Sending"));
}
