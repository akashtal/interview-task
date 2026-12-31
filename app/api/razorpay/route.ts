import { recordPayment, validSignature } from "@/lib/payment";

// Razorpay calls this even if the vendor has closed the browser.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validSignature(process.env.RAZORPAY_WEBHOOK_SECRET, raw, req.headers.get("x-razorpay-signature")))
    return new Response(null, { status: 401 });
  try {
    const payment = JSON.parse(raw).payload?.payment?.entity;
    // Unknown orders are acknowledged, otherwise Razorpay keeps retrying them.
    if (payment) await recordPayment(payment);
    return Response.json({ ok: true });
  } catch (error) {
    console.error(error);
    return new Response(null, { status: 500 }); // Razorpay will retry
  }
}
