import { equal, hmac } from "@/lib/auth";
import { receiveWhatsAppStatuses } from "@/lib/whatsapp-webhook";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const expected = process.env.WA_VERIFY_TOKEN;
  if (!expected) return new Response(null, { status: 503 });
  if (params.get("hub.mode") !== "subscribe" ||
      !equal(params.get("hub.verify_token") || "", expected) ||
      !params.get("hub.challenge")) return new Response(null, { status: 403 });
  return new Response(params.get("hub.challenge"), {
    headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
  });
}

export async function POST(req: Request) {
  const secret = process.env.WA_APP_SECRET;
  if (!secret || !process.env.WA_PHONE_ID || !process.env.WA_BUSINESS_ACCOUNT_ID)
    return new Response(null, { status: 503 });
  const raw = await req.text();
  const signature = req.headers.get("x-hub-signature-256") || "";
  if (!/^sha256=[a-f0-9]{64}$/.test(signature) ||
      !equal(signature, `sha256=${hmac(secret, raw)}`))
    return new Response(null, { status: 401 });
  let body;
  try { body = JSON.parse(raw); }
  catch { return new Response(null, { status: 400 }); }
  try {
    await receiveWhatsAppStatuses(body);
    return Response.json({ ok: true });
  } catch {
    // Do not log message bodies, phone numbers or secrets. Meta retries failures.
    console.error("WhatsApp delivery update could not be saved");
    return new Response(null, { status: 500 });
  }
}
