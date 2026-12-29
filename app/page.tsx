"use client";
import { useState, useRef, useEffect } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  X,
  ShoppingBag,
} from "lucide-react";
import { products, Product } from "@/lib/products";
import Header from "./Header";
export default function Home() {
  const [slide, change] = useState(0),
    [filter, setFilter] = useState("All"),
    [item, set] = useState<Product>(products[0]),
    [add, mode] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const hero = [products[0], products[1], products[3]][slide];
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("cart");
    if (id) localStorage.setItem("cart", id);
  }, []);
  function open(p: Product, a: boolean) {
    set(p);
    mode(a);
    warn("");
    dialog.current?.showModal();
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    warn("");
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch("/api/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          action: "save",
          product: item.id,
          consent: !!fields.consent,
          id: add ? localStorage.getItem("cart") : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        warn(data.error);
        return;
      }
      localStorage.setItem("cart", data.id);
      localStorage.setItem("count", String(data.items.length));
      location.assign("/cart");
    } catch {
      warn("Could not save your details. Please try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <img
            className="scene"
            key={hero.id}
            alt={hero.name}
            src={"/" + hero.id + "-1600.webp"}
          />
          <img className="bowl" alt="" src={"/" + hero.id + "-480.webp"} />
          <div className="copy">
            <small>THE SPICE PANTRY</small>
            <h1>
              Whole spices.
              <br />
              <em>Pure flavour.</em>
            </h1>
            <p>
              Hand-cleaned Indian spices, packed whole to keep every bit of
              their aroma.
            </p>
            <a className="primary" href="#shop">
              Shop the collection <ArrowDownRight size={20} />
            </a>
          </div>
          <div className="slides">
            <button
              aria-label="Previous photo"
              onClick={() => change((slide + 2) % 3)}
            >
              <ChevronLeft />
            </button>
            <a onClick={() => setFilter("All")} href={"#" + hero.id}>
              {hero.name}
            </a>
            <button
              aria-label="Next photo"
              onClick={() => change((slide + 1) % 3)}
            >
              <ChevronRight />
            </button>
          </div>
        </section>
        <section id="shop">
          <div className="heading">
            <h2>Shop the pantry</h2>
            <div className="tabs">
              {["All", "Whole spices", "Seeds"].map((t) => (
                <button
                  key={t}
                  aria-pressed={filter === t}
                  onClick={() => setFilter(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="grid">
            {products
              .filter(
                (p) =>
                  filter === "All" ||
                  (filter === "Seeds") === ["cumin", "fennel"].includes(p.id),
              )
              .map((p) => (
                <article key={p.id} id={p.id}>
                  <div className="photo" style={{ background: p.color }}>
                    <span>{p.size} g</span>
                    <img alt={p.name + " pouch"} src={"/" + p.id + ".webp"} />
                  </div>
                  <div className="line">
                    <h3>{p.name}</h3>
                    <strong>₹{p.price}</strong>
                  </div>
                  <p>{p.description}</p>
                  <div className="actions">
                    <button className="primary" onClick={() => open(p, false)}>
                      Buy Now
                    </button>
                    <button onClick={() => open(p, true)}>
                      <ShoppingBag size={16} />
                      Add to Cart
                    </button>
                  </div>
                </article>
              ))}
          </div>
        </section>
        <section id="story">
          <small>OUR STORY</small>
          <h2>From field to tadka</h2>
          <p>
            We source seeds and spices from Indian farms, sun-dry them and
            hand-clean each batch twice. We leave the grinding to you, so the
            first burst of fragrance happens in your kitchen.
          </p>
        </section>
      </main>
      <dialog ref={dialog}>
        <button
          className="close"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <small>{add ? "ADD TO CART" : "BUY NOW"}</small>
        <h2>Delivery details</h2>
        <p>
          {item.name} · {item.size} g · ₹{item.price}
        </p>
        <form onSubmit={save}>
          <label>
            Name
            <input
              required
              name="name"
              autoComplete="name"
              minLength={2}
              maxLength={80}
            />
          </label>
          <label>
            Email
            <input
              required
              type="email"
              name="email"
              autoComplete="email"
              maxLength={150}
            />
          </label>
          <label>
            WhatsApp Number
            <input
              required
              type="tel"
              name="phone"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              maxLength={24}
            />
          </label>
          <label>
            Address
            <textarea
              name="address"
              required
              autoComplete="street-address"
              minLength={8}
              maxLength={500}
              placeholder="Street, city, state and PIN code"
            />
          </label>
          <label className="check">
            <input type="checkbox" name="consent" />I agree to receive WhatsApp
            updates and one unpaid cart reminder from TryPure.
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            {busy ? "Saving…" : "Next"} <ArrowRight size={18} />
          </button>
        </form>
      </dialog>
    </>
  );
}
