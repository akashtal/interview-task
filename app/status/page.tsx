"use client";
import { useEffect, useState } from "react";
import Script from "next/script";
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  Copy,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { Registration } from "@/lib/event-config";
type Result = {
  registration: Registration;
  notifications: { kind: string; message: string; status: string }[];
  notificationMode: string;
  paymentConfigured: boolean;
  paymentMode: "test" | "live" | "unconfigured";
};
declare global {
  interface Window {
    Razorpay: new (options: object) => {
      open: () => void;
      on: (name: string, handler: () => void) => void;
    };
  }
}
export default function Status() {
  const [access, setAccess] = useState<{ id: string; token: string }>(),
    [data, setData] = useState<Result>(),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false),
    [scriptReady, setScriptReady] = useState(false);
  useEffect(() => {
    try {
      const match = location.hash
        .slice(1)
        .match(/^(MZ27-[A-F0-9]{12})\.([a-f0-9]{64}|v1\.\d{13}\.[a-f0-9]{64})$/);
      const a = match
        ? { id: match[1], token: match[2] }
        : JSON.parse(localStorage.getItem("mazel-access") || "null");
      if (a) {
        setAccess(a);
        localStorage.setItem("mazel-access", JSON.stringify(a));
        history.replaceState(null, "", "/status");
      }
    } catch {
      setMessage("Open your saved private registration link.");
    }
    setLoaded(true);
  }, []);
  async function load(a = access) {
    if (!a) return;
    const res = await fetch("/api/portal?id=" + encodeURIComponent(a.id), {
      headers: { Authorization: "Bearer " + a.token },
    });
    const d = await res.json();
    if (!res.ok) throw Error(d.error);
    setData(d);
  }
  useEffect(() => {
    if (!access) return;
    load(access).catch((e) => setMessage(e.message));
    const id = setInterval(() => load(access).catch(() => {}), 10000);
    return () => clearInterval(id);
  }, [access]);
  async function action(action: string, extra: object = {}) {
    let res: Response;
    try {
      res = await fetch("/api/portal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + access!.token,
        },
        body: JSON.stringify({ action, id: access!.id, ...extra }),
      });
    } catch {
      throw Error("Could not contact the payment server. Check that the app is running and reload.");
    }
    const d = await res.json();
    if (!res.ok) throw Error(d.error);
    return d;
  }
  async function check() {
    setBusy(true);
    setMessage("");
    try {
      setData(await action("check"));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function pay() {
    setBusy(true);
    setMessage("");
    try {
      const o = await action("order");
      if (o.registration.payment_status === "Paid") {
        await load();
        setBusy(false);
        return;
      }
      if (!window.Razorpay)
        throw Error(
          "The payment window could not load. Please check your connection and try again.",
        );
      const checkout = new window.Razorpay({
        key: o.key,
        order_id: o.order_id,
        amount: o.amount,
        currency: "INR",
        name: "Mazel Group of Companies",
        description: "Expo vendor registration · ₹1 fee",
        prefill: {
          name: data!.registration.name,
          email: data!.registration.email,
          contact: data!.registration.mobile,
        },
        theme: { color: "#15344B" },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setMessage(
              "Payment window closed. Check the status before retrying if you attempted payment.",
            );
          },
        },
        handler: async (result: object) => {
          try {
            setData(await action("verify", result));
          } catch (e) {
            setMessage(
              (e as Error).message + " Check payment status before retrying.",
            );
          } finally {
            setBusy(false);
          }
        },
      });
      checkout.on("payment.failed", () => {
        setBusy(false);
        setMessage(
          "Payment did not complete. Check payment status before retrying.",
        );
        action("check")
          .then(setData)
          .catch(() => {});
      });
      checkout.open();
    } catch (e) {
      setMessage((e as Error).message);
      setBusy(false);
    }
  }
  const r = data?.registration;
  return (
    <main id="main" className="wrap status-page">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        onReady={() => setScriptReady(true)}
        onError={() =>
          setMessage(
            "Payment window unavailable. Check your network and reload to pay.",
          )
        }
      />
      <p className="eyebrow">YOUR MAZEL REGISTRATION</p>
      <h1>
        {r?.status === "Confirmed"
          ? "You’re on the list."
          : r?.status === "Cancelled"
            ? "Registration cancelled."
            : "One step closer."}
      </h1>
      {!r ? (
        <div className="form-panel">
          <h2>
            {!loaded || access
              ? "Loading your registration…"
              : "Find your registration"}
          </h2>
          <p>
            Open the private link you saved after submitting your application.
            Your most recent registration is also remembered on this browser.
          </p>
          <a className="button" href="/register">
            Start a registration <ArrowRight size={17} />
          </a>
          {message && (
            <p role="alert" className="alert error">
              {message}
            </p>
          )}
        </div>
      ) : (
        <div className="status-layout">
          <section className="form-panel">
            <div className="status-banner">
              {r.payment_status === "Paid" ? (
                <CheckCircle2 size={32} />
              ) : (
                <Clock size={32} />
              )}
              <div>
                <h2>{r.status}</h2>
                <p>
                  {r.payment_status === "Paid"
                    ? "Your ₹1 payment has been verified."
                    : r.payment_status === "Pending"
                      ? "Your payment is awaiting verification. Please check its status before retrying."
                      : "Your application is saved. Complete the ₹1 payment to confirm your place."}
                </p>
              </div>
            </div>
            <dl className="detail-grid">
              <div>
                <dt>Registration reference</dt>
                <dd className="mono">{r.id}</dd>
              </div>
              <div>
                <dt>Business</dt>
                <dd>{r.business}</dd>
              </div>
              <div>
                <dt>Applicant</dt>
                <dd>{r.name}</dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{r.category}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>
                  {r.district}, {r.state}
                </dd>
              </div>
              <div>
                <dt>Representatives</dt>
                <dd>{r.representatives}</dd>
              </div>
              <div>
                <dt>Payment status</dt>
                <dd>
                  <span className={"badge " + r.payment_status.toLowerCase()}>
                    {r.payment_status}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Transaction reference</dt>
                <dd className="mono">{r.payment_id || "Not yet available"}</dd>
              </div>
              {r.paid_at && (
                <div>
                  <dt>Payment verified</dt>
                  <dd>{new Date(r.paid_at).toLocaleString("en-IN")}</dd>
                </div>
              )}
            </dl>
            <div className="payment-summary">
              <span>
                Registration fee<small>{data.paymentMode === "live" ? "Live payment" : data.paymentMode === "test" ? "Test payment · No real charge" : "Payment setup pending"}</small>
              </span>
              <strong>₹1</strong>
            </div>
            {!data.paymentConfigured && r.payment_status !== "Paid" && (
              <p className="alert">
                Razorpay payment setup is pending. Your application is saved;
                payment will be available when the organiser configures valid
                credentials.
              </p>
            )}
            <div className="status-actions">
              {r.payment_status !== "Paid" && (
                <button
                  className="button"
                  disabled={
                    busy ||
                    !scriptReady ||
                    !data.paymentConfigured ||
                    r.payment_status === "Pending"
                  }
                  onClick={pay}
                >
                  {busy
                    ? "Please wait…"
                    : r.payment_status === "Failed"
                      ? `Retry ₹1 ${data.paymentMode === "live" ? "payment" : "test payment"}`
                      : "Pay ₹1 & confirm"}
                  <ArrowRight size={17} />
                </button>
              )}
              <button
                className="button secondary"
                disabled={busy || !data.paymentConfigured}
                onClick={check}
              >
                <RefreshCw size={16} /> Check payment status
              </button>
            </div>
            {message && (
              <p role="status" className="alert">
                {message}
              </p>
            )}
          </section>
          <aside>
            <div className="save-card">
              <ShieldCheck size={25} />
              <h3>Keep your registration close.</h3>
              <p>
                Save this private link to return from another device. Anyone
                with it can view your application status.
              </p>
              <button
                className="button secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      `${location.origin}/status#${access!.id}.${access!.token}`,
                    );
                    setMessage(
                      "Private registration link copied. Keep it safe.",
                    );
                  } catch {
                    setMessage(
                      "Copy is unavailable in this browser. Your registration remains saved on this device.",
                    );
                  }
                }}
              >
                <Copy size={16} /> Copy private link
              </button>
            </div>
            <div className="notification-panel">
              <p className="eyebrow">EMAIL & WHATSAPP UPDATES</p>
              {data.notificationMode === "simulation" && (
                <p className="simulation-label">
                  WhatsApp simulation · No WhatsApp messages sent
                </p>
              )}
              {data.notifications.map((n, i) => (
                <div className="notification" key={i}>
                  <span className="badge">{n.kind.startsWith("email_") ? "Email" : "WhatsApp"} · {n.status}</span>
                  <p>{n.message}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
