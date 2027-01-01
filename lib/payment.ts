import { equal, hmac } from "./auth";
import { addAudit, getRegistration, must, supabase } from "./db";
import { notify } from "./whatsapp";

// Accept only recognized key families so malformed or missing keys stay unavailable.
export const paymentMode = () => {
  const key = process.env.RAZORPAY_KEY_ID || "";
  return key.startsWith("rzp_test_") ? "test" : key.startsWith("rzp_live_") ? "live" : "unconfigured";
};
export const paymentConfigured = () =>
  paymentMode() !== "unconfigured" && !!process.env.RAZORPAY_KEY_SECRET;

export const validSignature = (secret: string | undefined, text: string, given: unknown) =>
  !!secret && typeof given === "string" && equal(given, hmac(secret, text));

export async function razorpay(path: string, body?: object) {
  if (!paymentConfigured()) throw new Error("Razorpay credentials are not configured.");
  const login = `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`;
  let response: Response;
  try {
    response = await fetch(`https://api.razorpay.com/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Basic " + Buffer.from(login).toString("base64"), "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Could not reach Razorpay. Check the server network and try again.");
  }
  if (!response.ok) {
    let providerMessage = "";
    try {
      const detail = await response.json();
      providerMessage = detail?.error?.description ? `: ${detail.error.description}` : "";
    } catch {}
    throw new Error(`Payment provider returned HTTP ${response.status}${providerMessage}`);
  }
  return response.json();
}

// The only place that changes payment status. Used by the webhook, checkout and "Check status".
export async function recordPayment(p: any) {
  if (!p?.id || !["captured", "authorized", "failed"].includes(p.status)) return false;
  const db = supabase();
  const r = must(await db.from("registrations").select("id,amount").eq("order_id", p.order_id).maybeSingle());
  if (!r || p.amount !== r.amount || p.currency !== "INR") return false;

  must(
    await db.from("payments").upsert(
      { id: p.id, registration_id: r.id, order_id: p.order_id, amount: p.amount, status: p.status },
      // A late "authorized" event must not overwrite a newer result.
      { ignoreDuplicates: p.status === "authorized" },
    ),
  );

  const unpaid = (values: object) =>
    db.from("registrations").update(values).eq("id", r.id).neq("payment_status", "Paid").select("id");

  if (p.status === "captured") {
    // Only the first request finds the row unpaid, so it is confirmed once.
    const changed = must(
      await unpaid({ payment_status: "Paid", status: "Confirmed", payment_id: p.id, paid_at: new Date().toISOString() }),
    )!;
    if (changed.length) await addAudit(r.id, "Payment gateway", "Registration confirmed", "Payment captured");
    // Safe to repeat: notify() ignores an event it has already sent.
    const current = await getRegistration(r.id);
    if (current.payment_id === p.id) await notify(r.id, "paid", `${r.id}:paid`);
  } else if (p.status === "authorized") {
    if (must(await unpaid({ payment_status: "Pending" }))!.length) await notify(r.id, "pending", `${p.id}:pending`);
  } else {
    const waiting = must(await db.from("payments").select("id").eq("registration_id", r.id).eq("status", "authorized"))!;
    if (!waiting.length && must(await unpaid({ payment_status: "Failed" }))!.length)
      await notify(r.id, "failed", `${p.id}:failed`);
  }
  return true;
}

// Ask Razorpay what really happened.
export async function reconcile(id: string) {
  const r = await getRegistration(id);
  if (r.order_id && r.payment_status !== "Paid") {
    const list = await razorpay(`orders/${r.order_id}/payments`);
    for (const p of list.items) await recordPayment(p);
  }
  return getRegistration(id);
}

export async function createOrder(id: string) {
  let r = await reconcile(id);
  if (r.payment_status === "Paid") return { registration: r };
  if (r.payment_status === "Pending") throw new Error("Payment is being verified. Check status shortly.");
  if (!r.order_id) {
    const order = await razorpay("orders", { amount: r.amount, currency: "INR", receipt: r.id, payment_capture: 1 });
    // If two clicks race, only the first order is saved and both use it.
    must(await supabase().from("registrations").update({ order_id: order.id }).eq("id", id).is("order_id", null));
    r = await getRegistration(id);
  }
  return { registration: r, key: process.env.RAZORPAY_KEY_ID, order_id: r.order_id, amount: r.amount };
}
