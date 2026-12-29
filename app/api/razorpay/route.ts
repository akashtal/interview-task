import { capture, valid } from "@/lib/pay";
export async function POST(req: Request) {
  const raw = await req.text();
  if (
    !valid(
      process.env.RAZORPAY_WEBHOOK_SECRET,
      raw,
      req.headers.get("x-razorpay-signature"),
    )
  )
    return new Response(null, { status: 401 });
  const event = JSON.parse(raw);
  if (["payment.captured", "order.paid"].includes(event.event))
    await capture(event.payload.payment.entity);
  return Response.json({ ok: true });
}
