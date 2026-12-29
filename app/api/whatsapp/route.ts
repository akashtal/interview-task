import { equal, valid } from "@/lib/pay";
import { transaction } from "@/lib/store";
export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  return q.get("hub.mode") === "subscribe" &&
    equal(process.env.WA_VERIFY_TOKEN || "", q.get("hub.verify_token") || "")
    ? new Response(q.get("hub.challenge"))
    : new Response(null, { status: 403 });
}
export async function POST(req: Request) {
  const raw = await req.text(),
    sig = req.headers.get("x-hub-signature-256");
  if (
    !sig?.startsWith("sha256=") ||
    !valid(process.env.WA_APP_SECRET, raw, sig.slice(7))
  )
    return new Response(null, { status: 401 });
  for (const entry of JSON.parse(raw).entry || [])
    for (const { value } of entry.changes || []) {
      if (value.metadata?.phone_number_id !== process.env.WA_PHONE_ID) continue;
      for (const m of value.messages || []) {
        const payload =
          m.button?.payload || m.interactive?.button_reply?.id || m.text?.body;
        if (!payload?.startsWith("details:") || !m.id) continue;
        await transaction((db) => {
          const l = db.leads.find(
            (x) => "details:" + x.id === payload && x.phone === m.from,
          );
          if (!l?.consent || l.replies.includes(m.id)) return;
          l.replies.push(m.id);
          l.items.forEach((_, item) =>
            l.jobs.push({
              kind: "details",
              channel: "wa",
              owner: false,
              item,
              due: Date.now(),
              attempts: 0,
            }),
          );
        });
      }
    }
  return Response.json({ ok: true });
}
