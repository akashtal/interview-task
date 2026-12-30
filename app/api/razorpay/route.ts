import { limitedBody } from "@/lib/event-body";
import { paymentConfigured, recordPayment, signature } from "@/lib/event-pay";
export async function POST(req: Request) {
  let raw: string;
  try {
    raw = (await limitedBody(req, 1024 * 1024)).toString("utf8");
  } catch {
    return new Response(null, { status: 413 });
  }
  if (
    !paymentConfigured() ||
    !signature(
      process.env.RAZORPAY_WEBHOOK_SECRET,
      raw,
      req.headers.get("x-razorpay-signature"),
    )
  )
    return new Response(null, { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (
      [
        "payment.captured",
        "payment.authorized",
        "payment.failed",
        "order.paid",
      ].includes(event.event)
    ) {
      if (!recordPayment(event.payload?.payment?.entity))
        return Response.json(
          { error: "Payment does not match a registration" },
          { status: 409 },
        );
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "Invalid event or temporary processing failure" },
      { status: 503 },
    );
  }
}
