"use client";
import { useEffect, useState } from "react";
import Script from "next/script";
import { Cart, total } from "@/lib/products";
import Header from "../Header";
import { LockKeyhole } from "lucide-react";
async function api(action: string, id: string, payload: object = {}) {
  const res = await fetch("/api/shop", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, action, id }),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
declare global {
  interface Window {
    Razorpay: new (options: object) => { open: () => void };
  }
}
export default function Checkout() {
  const [cart, set] = useState<Cart>(),
    [message, say] = useState("Loading your cart…"),
    [busy, wait] = useState(false);
  function show(c: Cart) {
    set(c);
    say("");
    if (c.payment) {
      if (localStorage.getItem("cart") === c.id) {
        localStorage.removeItem("cart");
        localStorage.removeItem("count");
      }
    } else {
      localStorage.setItem("cart", c.id);
      localStorage.setItem("count", String(c.items.length));
    }
  }
  useEffect(() => {
    const id =
      new URLSearchParams(location.search).get("id") ||
      localStorage.getItem("cart");
    if (!id) {
      say("Your cart is empty.");
      return;
    }
    api("get", id)
      .then(show)
      .catch((e) => say(e.message));
  }, []);
  async function pay() {
    if (!cart) return;
    wait(true);
    say("");
    try {
      const order = await api("order", cart.id);
      show(order);
      if (order.payment) return;
      if (!window.Razorpay)
        throw Error(
          "Could not load Razorpay. Check your connection and retry.",
        );
      new window.Razorpay({
        key: order.key,
        order_id: order.order,
        amount: order.amount,
        currency: "INR",
        name: "TryPure",
        modal: { ondismiss: () => wait(false) },
        handler: async (result: object) => {
          say("Confirming payment…");
          try {
            show(await api("verify", cart.id, result));
          } catch {
            say(
              "Payment confirmation pending. Refresh to check status before retrying.",
            );
          } finally {
            wait(false);
          }
        },
      }).open();
    } catch (e) {
      say((e as Error).message);
      wait(false);
    }
  }
  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />
      <Header key={cart?.payment ?? "loading"} />
      <main className="cart">
        <small>TRYPURE / CHECKOUT</small>
        <h2>{cart?.payment ? "Payment successful" : "Your cart"}</h2>
        {cart && (
          <>
            {cart.items.map((p, i) => (
              <div className="row" key={i}>
                <img src={"/" + p.id + ".webp"} alt="" width="65" />
                <div>
                  {p.name}
                  <p>{p.size} g × 1</p>
                </div>
                <b>₹{p.price}</b>
              </div>
            ))}
            <div className="line">
              Delivery <b>Free</b>
            </div>
            <div className="line">
              <h3>Total</h3>
              <strong>₹{total(cart)}</strong>
            </div>
            {cart.payment ? (
              <p>
                Your product has been purchased successfully. Payment ID{" "}
                {cart.payment}
              </p>
            ) : (
              <button className="primary" disabled={busy} onClick={pay}>
                <LockKeyhole size={17} />
                {busy ? "Processing…" : "Pay Now"}
              </button>
            )}
          </>
        )}
        <p role="status">{message}</p>
        <a href="/#shop">Back to the pantry</a>
      </main>
    </>
  );
}
