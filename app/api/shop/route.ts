import { transaction, view, enqueue, Lead } from "@/lib/store";
import { products, total } from "@/lib/products";
import { razor, capture, valid } from "@/lib/pay";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("Expected JSON");
  const b = await req.json().catch(() => null);
  if (!b) return fail("Invalid request");
  try {
    if (b.action === "save") {
      const product = products.find((p) => p.id === b.product);
      const field = (k: string) =>
        typeof b[k] === "string" ? b[k].trim() : "";
      const name = field("name"),
        email = field("email"),
        address = field("address");
      let phone = field("phone").replace(/[ ()-]/g, "");
      if (/^\d{10}$/.test(phone)) phone = "91" + phone;
      phone = phone.replace(/^\+/, "");
      if (
        !product ||
        name.length < 2 ||
        name.length > 80 ||
        address.length < 8 ||
        address.length > 500 ||
        !/^\S+@[^\s@]+\.[^\s@]+$/.test(email) ||
        email.length > 150 ||
        !/^[1-9]\d{7,14}$/.test(phone)
      )
        return fail(
          "Check your name, email, WhatsApp number and full delivery address.",
        );
      return await transaction((db) => {
        const old = db.leads.find((x) => x.id === b.id);
        if (
          old &&
          (old.order ||
            old.payment ||
            old.items.length >= 10 ||
            old.email !== email ||
            old.phone !== phone)
        )
          return fail(
            "This cart is locked, full or uses different contact details. Use Buy Now for a new order.",
          );
        const l: Lead = old ?? {
          id: crypto.randomUUID(),
          items: [],
          payment: "",
          order: "",
          jobs: [],
          replies: [],
          name,
          email,
          phone,
          address,
          consent: false,
          date: Date.now(),
          reminded: false,
        };
        if (!old) db.leads.push(l);
        Object.assign(l, { name, address, consent: b.consent === true });
        l.items.push(product);
        enqueue(l, "lead");
        db.revision++;
        return Response.json(view(l));
      });
    }
    const lead = await transaction((db) => db.leads.find((l) => l.id === b.id));
    if (!lead) return fail("Cart not found", 404);
    if (b.action === "get" || lead.payment) return Response.json(view(lead));
    if (b.action === "order") {
      if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
        return fail(
          "Online payment is not configured yet. Your cart is saved.",
          503,
        );
      const amount = total(lead) * 100;
      const order =
        lead.order ||
        (await razor("orders", { amount, currency: "INR", receipt: lead.id }))
          .id;
      return await transaction((db) => {
        const current = db.leads.find((x) => x.id === lead.id)!;
        if (!order || total(current) * 100 !== amount || current.payment)
          return fail("Cart changed. Refresh before paying.");
        current.order ||= order;
        return Response.json({
          ...view(current),
          key: process.env.RAZORPAY_KEY_ID,
          amount,
        });
      });
    }
    if (
      b.action === "verify" &&
      lead.order &&
      /^pay_[a-zA-Z0-9]+$/.test(b.razorpay_payment_id) &&
      valid(
        process.env.RAZORPAY_KEY_SECRET,
        lead.order + "|" + b.razorpay_payment_id,
        b.razorpay_signature,
      )
    ) {
      const p = await razor("payments/" + b.razorpay_payment_id);
      if (p.id === b.razorpay_payment_id && (await capture(p, lead.id)))
        return Response.json({ ...view(lead), payment: p.id });
      return fail("Waiting for payment capture. Refresh to check status.", 409);
    }
    return fail("Invalid request or signature.");
  } catch {
    return fail(
      "Service temporarily unavailable. Refresh to check your order.",
      503,
    );
  }
}
