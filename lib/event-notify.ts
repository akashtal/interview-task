import { db, readRegistration } from "./event-db";
export function queue(
  id: string,
  kind: "received" | "paid" | "pending" | "failed",
  key: string,
) {
  const r = readRegistration(id)!;
  const messages = {
    received: `Application received: ${r.id}. Business: ${r.business}. Status: ${r.status}. Complete the ₹1 test payment to confirm registration.`,
    paid: `Payment successful. Registration ${r.id} is confirmed for ${r.business}. Amount: ₹1. Transaction: ${r.payment_id}.`,
    pending: `Payment is pending for registration ${r.id}. Return to your saved secure status page and select Check payment status before retrying.`,
    failed: `Payment failed for registration ${r.id}. Return to your saved secure status page, check the payment status, then retry.`,
  };
  db()
    .prepare(
      "INSERT OR IGNORE INTO notifications(registration_id,event_key,kind,message) VALUES(?,?,?,?)",
    )
    .run(id, key, kind, messages[kind]);
}
let running = false;
export async function processNotifications() {
  if (running) return;
  running = true;
  try {
    const jobs = db()
      .prepare(
        "SELECT * FROM notifications WHERE status IN ('Queued','Retrying') AND attempts<4 AND due<=? LIMIT 10",
      )
      .all(Date.now());
    for (const j of jobs) {
      const claim = db()
        .prepare(
          "UPDATE notifications SET due=?,attempts=attempts+1 WHERE id=? AND due<=?",
        )
        .run(Date.now() + 120000, j.id, Date.now());
      if (!claim.changes) continue;
      const r = readRegistration(String(j.registration_id))!;
      if (
        r.payment_status === "Paid" &&
        ["pending", "failed"].includes(String(j.kind))
      ) {
        db()
          .prepare("UPDATE notifications SET status='Superseded' WHERE id=?")
          .run(j.id);
        continue;
      }
      try {
        if (process.env.EVENT_WHATSAPP_MODE !== "live") {
          db()
            .prepare("UPDATE notifications SET status='Simulated' WHERE id=?")
            .run(j.id);
          continue;
        }
        const { WA_TOKEN, WA_PHONE_ID, WA_VERSION } = process.env;
        if (!WA_TOKEN || !WA_PHONE_ID || !WA_VERSION)
          throw Error("WhatsApp configuration missing");
        const parameters =
          j.kind === "paid"
            ? [r.id, r.business, "1.00", r.payment_id!]
            : j.kind === "received"
              ? [r.id, r.business, r.status]
              : [r.id];
        const res = await fetch(
          `https://graph.facebook.com/${WA_VERSION}/${WA_PHONE_ID}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${WA_TOKEN}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: r.whatsapp,
              type: "template",
              template: {
                name: `mazel_${j.kind}`,
                language: { code: process.env.WA_LANGUAGE || "en_US" },
                components: [
                  {
                    type: "body",
                    parameters: parameters.map((text) => ({
                      type: "text",
                      text,
                    })),
                  },
                ],
              },
            }),
            signal: AbortSignal.timeout(10000),
          },
        );
        if (!res.ok) throw Error("WhatsApp delivery failed");
        db()
          .prepare(
            "UPDATE notifications SET status='Accepted by provider' WHERE id=?",
          )
          .run(j.id);
      } catch {
        db()
          .prepare("UPDATE notifications SET status=?,due=? WHERE id=?")
          .run(
            Number(j.attempts) + 1 >= 4 ? "Failed" : "Retrying",
            Date.now() + 120000,
            j.id,
          );
      }
    }
  } finally {
    running = false;
  }
}
export function startEventWorker() {
  const globalState = globalThis as typeof globalThis & {
    mazelWorker?: ReturnType<typeof setInterval>;
  };
  if (globalState.mazelWorker) return;
  globalState.mazelWorker = setInterval(() => {
    processNotifications().catch(() =>
      console.error("Event notification queue unavailable"),
    );
  }, 5000);
  globalState.mazelWorker.unref();
}
