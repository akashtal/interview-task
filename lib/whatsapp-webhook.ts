import { must, supabase } from "./db";

// Conditional updates prevent duplicates and late events from regressing status.
const transitions: Record<string, { status: string; from: string[] }> = {
  sent: { status: "Sent", from: ["Sending", "Accepted by provider"] },
  delivered: { status: "Delivered", from: ["Sending", "Accepted by provider", "Sent", "Failed"] },
  read: { status: "Read", from: ["Sending", "Accepted by provider", "Sent", "Delivered", "Failed"] },
  failed: { status: "Failed", from: ["Sending", "Accepted by provider", "Sent"] },
};

export async function receiveWhatsAppStatuses(body: any) {
  if (body?.object !== "whatsapp_business_account" || !Array.isArray(body.entry)) return;
  for (const entry of body.entry) {
    if (entry?.id !== process.env.WA_BUSINESS_ACCOUNT_ID || !Array.isArray(entry.changes)) continue;
    for (const change of entry.changes) {
      const value = change?.value;
      if (change?.field !== "messages" || value?.metadata?.phone_number_id !== process.env.WA_PHONE_ID ||
          !Array.isArray(value.statuses)) continue;
      for (const event of value.statuses) {
        const transition = transitions[event?.status];
        if (!transition || typeof event.biz_opaque_callback_data !== "string") continue;
        let callback;
        try { callback = JSON.parse(event.biz_opaque_callback_data); } catch { continue; }
        if (typeof callback?.key !== "string" || !Number.isSafeInteger(callback.attempt) || callback.attempt < 1) continue;
        // Each retry has its own attempt: an old delivery receipt cannot alter a newer send.
        must(await supabase().from("notifications").update({ status: transition.status })
          .eq("event_key", callback.key).eq("attempts", callback.attempt)
          .in("kind", ["received", "paid", "pending", "failed", "owner_received", "owner_paid"])
          .in("status", transition.from));
      }
    }
  }
}

