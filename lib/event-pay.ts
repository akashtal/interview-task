import { createHmac } from "node:crypto";
import { atomic, audit, db, equal, readRegistration } from "./event-db";
import { queue } from "./event-notify";
export function signature(
  secret: string | undefined,
  body: string,
  provided: string | null,
) {
  return (
    !!secret &&
    !!provided &&
    equal(createHmac("sha256", secret).update(body).digest("hex"), provided)
  );
}
export function paymentConfigured() {
  return (
    !!process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") &&
    !!process.env.RAZORPAY_KEY_SECRET
  );
}
export async function gateway(path: string, body?: object) {
  if (!paymentConfigured())
    throw Error(
      "Sandbox payment is not configured. Ask the organiser to configure Razorpay test credentials.",
    );
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(
          `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`,
        ).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw Error(
      "Payment provider is temporarily unavailable. Your application is saved. Check status before retrying.",
    );
  return response.json();
}
type Payment = {
  id: string;
  order_id: string;
  status: string;
  amount: number;
  currency: string;
  created_at?: number;
};
export function recordPayment(p: Payment) {
  if (
    !p ||
    !/^pay_[a-zA-Z0-9]+$/.test(p.id) ||
    !["captured", "authorized", "failed"].includes(p.status)
  )
    return false;
  return atomic(() => {
    const row = db()
      .prepare("SELECT id FROM registrations WHERE order_id=?")
      .get(p.order_id);
    if (!row) return false;
    const r = readRegistration(String(row.id))!;
    if (p.amount !== r.amount || p.currency !== "INR") return false;
    const previous = db()
      .prepare("SELECT status FROM payments WHERE id=?")
      .get(p.id);
    if (previous?.status === "captured") return true;
    db()
      .prepare(
        "INSERT INTO payments VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,updated=excluded.updated",
      )
      .run(
        p.id,
        r.id,
        p.order_id,
        p.amount,
        p.status,
        new Date().toISOString(),
      );
    if (r.payment_status === "Paid") return true;
    if (p.status === "captured") {
      db()
        .prepare(
          "UPDATE registrations SET payment_status='Paid',status='Confirmed',payment_id=?,paid_at=? WHERE id=?",
        )
        .run(p.id, new Date().toISOString(), r.id);
      audit(
        r.id,
        "Payment gateway",
        "Registration confirmed",
        "Captured INR payment verified",
      );
      queue(r.id, "paid", r.id + ":paid");
    } else if (p.status === "authorized") {
      db()
        .prepare("UPDATE registrations SET payment_status='Pending' WHERE id=?")
        .run(r.id);
      queue(r.id, "pending", p.id + ":pending");
    } else {
      // A late failure from an earlier attempt must not override a newer authorised payment.
      const pending = db()
        .prepare(
          "SELECT id FROM payments WHERE registration_id=? AND status='authorized'",
        )
        .get(r.id);
      if (!pending)
        db()
          .prepare(
            "UPDATE registrations SET payment_status='Failed' WHERE id=?",
          )
          .run(r.id);
      if (!pending) queue(r.id, "failed", p.id + ":failed");
    }
    return true;
  });
}
export async function reconcile(id: string) {
  const r = readRegistration(id)!;
  if (r.order_id && r.payment_status !== "Paid") {
    const list = await gateway(
      `orders/${encodeURIComponent(r.order_id)}/payments`,
    );
    for (const p of list.items || []) recordPayment(p);
  }
  return readRegistration(id)!;
}
export async function order(id: string) {
  let r = await reconcile(id);
  if (r.payment_status === "Paid") return { registration: r };
  if (r.payment_status === "Pending")
    throw Error(
      "Your payment is awaiting capture. Check payment status shortly before retrying.",
    );
  if (!r.order_id) {
    const claim = db()
      .prepare(
        "UPDATE registrations SET order_lock=? WHERE id=? AND order_lock<? AND order_id IS NULL",
      )
      .run(Date.now() + 30000, id, Date.now());
    if (!claim.changes)
      throw Error(
        "Payment preparation is already in progress. Please check again shortly.",
      );
    try {
      const result = await gateway("orders", {
        amount: r.amount,
        currency: "INR",
        receipt: r.id,
      });
      if (!/^order_[a-zA-Z0-9]+$/.test(result.id))
        throw Error("Invalid gateway order response");
      db()
        .prepare("UPDATE registrations SET order_id=?,order_lock=0 WHERE id=?")
        .run(result.id, id);
    } catch (e) {
      db().prepare("UPDATE registrations SET order_lock=0 WHERE id=?").run(id);
      throw e;
    }
    r = readRegistration(id)!;
  }
  return {
    registration: r,
    key: process.env.RAZORPAY_KEY_ID,
    order_id: r.order_id,
    amount: r.amount,
  };
}
