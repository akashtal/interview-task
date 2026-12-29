import { createHmac, timingSafeEqual } from "node:crypto";
import { transaction, enqueue } from "./store";
import { total } from "./products";
export function equal(a: string, b: string) {
  return (
    !!a &&
    Buffer.byteLength(a) === Buffer.byteLength(b) &&
    timingSafeEqual(Buffer.from(a), Buffer.from(b))
  );
}
export function valid(
  secret: string | undefined,
  body: string,
  sig: string | null,
) {
  return (
    !!secret &&
    equal(createHmac("sha256", secret).update(body).digest("hex"), sig || "")
  );
}
export async function razor(path: string, body?: object) {
  const { RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret } = process.env;
  if (!key || !secret) throw Error("Missing payment credentials");
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error("Razorpay request failed");
  return r.json();
}
export async function capture(
  p: {
    id: string;
    order_id: string;
    status: string;
    amount: number;
    currency: string;
  },
  expected?: string,
) {
  return transaction((db) => {
    const l = db.leads.find((x) => x.order && x.order === p.order_id);
    if (
      !l ||
      !p.id ||
      (expected && l.id !== expected) ||
      p.status !== "captured" ||
      p.currency !== "INR" ||
      p.amount !== total(l) * 100
    )
      return false;
    if (l.payment) return l.payment === p.id;
    l.payment = p.id;
    l.jobs = l.jobs.filter((j) => j.kind !== "reminder");
    enqueue(l, "paid");
    db.revision++;
    return true;
  });
}
