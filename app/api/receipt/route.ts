import { validLinkToken } from "@/lib/notification-links";
import { getRegistration } from "@/lib/db";
import { paymentReceipt } from "@/lib/receipt";

export const runtime = "nodejs";
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const id = params.get("id") || "";
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };
  if (!/^MZ27-[A-F0-9]{12}$/.test(id) || !validLinkToken(id, "receipt", params.get("token") || ""))
    return new Response("This receipt link is invalid or has expired.", { status: 401, headers });
  const r = await getRegistration(id);
  if (!r || r.payment_status !== "Paid" || !r.payment_id) return new Response("Receipt is available after verified payment.", { status: 404, headers });
  return new Response(new Uint8Array(await paymentReceipt(r)), { headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Mazel-${id}.pdf"` } });
}
