"use client";
import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Upload,
  ShieldCheck,
} from "lucide-react";
import { states, categories, event } from "@/lib/event-config";
const steps = ["Applicant", "Business", "Documents", "Review"];
export default function Register() {
  const [step, setStep] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [values, setValues] = useState<Record<string, string>>({}),
    [doc, setDoc] = useState<File[]>([]),
    [images, setImages] = useState<File[]>([]);
  const form = useRef<HTMLFormElement>(null);
  function sync() {
    const f = new FormData(form.current!);
    setValues(
      Object.fromEntries(
        [...f.entries()].filter(([, v]) => typeof v === "string"),
      ) as Record<string, string>,
    );
  }
  function next() {
    setError("");
    const fields = form.current!.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >(
      `[data-step="${step}"] input,[data-step="${step}"] select,[data-step="${step}"] textarea`,
    );
    for (const f of fields) {
      if (!f.reportValidity()) return;
    }
    if (step === 2 && (!doc.length || !images.length)) {
      setError("Add one business document and at least one product image.");
      return;
    }
    sync();
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function select(files: FileList | null, kind: string) {
    const items = Array.from(files || []);
    const types =
      kind === "document"
        ? ["application/pdf", "image/png", "image/jpeg"]
        : ["image/png", "image/jpeg"];
    if (
      items.length > (kind === "document" ? 1 : 5) ||
      items.some((f) => !types.includes(f.type) || f.size > 5 * 1024 * 1024)
    ) {
      setError(
        "Use permitted file types, 5 MB or smaller. Choose one document and up to five images.",
      );
      return;
    }
    setError("");
    if (kind === "document") setDoc(items);
    else setImages(items);
  }
  async function submit() {
    setBusy(true);
    setError("");
    try {
      let access = JSON.parse(
        sessionStorage.getItem("mazel-draft-access") || "null",
      );
      if (!access) {
        access = {
          token: Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
            b.toString(16).padStart(2, "0"),
          ).join(""),
          submission: crypto.randomUUID(),
        };
        sessionStorage.setItem("mazel-draft-access", JSON.stringify(access));
      }
      const f = new FormData(form.current!);
      f.delete("document");
      f.delete("images");
      doc.forEach((x) => f.append("document", x));
      images.forEach((x) => f.append("images", x));
      f.set("token", access.token);
      f.set("submission", access.submission);
      const response = await fetch("/api/portal", { method: "POST", body: f });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      localStorage.setItem(
        "mazel-access",
        JSON.stringify({ id: data.id, token: access.token }),
      );
      sessionStorage.removeItem("mazel-draft-access");
      location.assign(`/status#${data.id}.${access.token}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const input = (
    name: string,
    label: string,
    type = "text",
    extra: Record<string, unknown> = {},
  ) => (
    <label>
      {label}
      <input name={name} type={type} required maxLength={150} {...extra} />
    </label>
  );
  return (
    <main id="main" className="wrap registration-page">
      <div className="page-heading">
        <p className="eyebrow">MAZEL · VENDOR REGISTRATION</p>
        <h1>Make room for what’s next.</h1>
        <p>Tell us about your business. We’ll take it from here.</p>
      </div>
      <div className="registration-layout">
        <aside className="registration-sidebar">
          <ol className="stepper">
            {steps.map((s, i) => (
              <li
                key={s}
                className={step === i ? "current" : step > i ? "complete" : ""}
                aria-current={step === i ? "step" : undefined}
              >
                <span>{step > i ? <Check size={17} /> : i + 1}</span>
                <div>
                  {s}
                  <small>
                    {
                      [
                        "Your contact details",
                        "What you bring",
                        "Your supporting files",
                        "Confirm & continue",
                      ][i]
                    }
                  </small>
                </div>
              </li>
            ))}
          </ol>
          <div className="sidebar-event">
            <p className="eyebrow">YOUR EVENT</p>
            <h3>{event.name}</h3>
            <p>
              {event.dates}
              <br />
              {event.venue}
            </p>
            <div className="fee-line">
              <span>Registration fee</span>
              <b>₹1</b>
            </div>
            <small>Demo event · Sandbox payment</small>
          </div>
        </aside>
        <div className="form-panel">
          <div className="panel-heading">
            <p className="eyebrow">STEP {step + 1} OF 4</p>
            <h2>
              {
                [
                  "Let’s start with you.",
                  "Introduce your business.",
                  "Show us what you do.",
                  "Everything look right?",
                ][step]
              }
            </h2>
            <p>
              {
                [
                  "Use contact details where you can receive registration updates.",
                  "A few details to help us understand your business.",
                  "Upload clear, readable files. Maximum 5 MB per file.",
                  "Review your information before saving your application and paying ₹1.",
                ][step]
              }
            </p>
          </div>
          <form
            noValidate
            ref={form}
            onSubmit={(e) => {
              e.preventDefault();
              if (step < 3) next();
              else submit();
            }}
          >
            <div data-step="0" hidden={step !== 0}>
              <div className="field-grid">
                {input("name", "Full name", "text", {
                  minLength: 2,
                  autoComplete: "name",
                })}
                {input("email", "Email address", "email", {
                  autoComplete: "email",
                })}
                {input("mobile", "Mobile number", "tel", {
                  pattern: "[+0-9 ()-]{8,24}",
                  placeholder: "+91 98765 43210",
                  autoComplete: "tel",
                })}
                {input("whatsapp", "WhatsApp number", "tel", {
                  pattern: "[+0-9 ()-]{8,24}",
                  placeholder: "+91 98765 43210",
                })}
              </div>
              <button
                className="text-link small-button"
                type="button"
                onClick={() => {
                  const f = form.current!;
                  (f.elements.namedItem("whatsapp") as HTMLInputElement).value =
                    (f.elements.namedItem("mobile") as HTMLInputElement).value;
                }}
              >
                Use my mobile number for WhatsApp
              </button>
              <label className="consent">
                <input type="checkbox" name="consent" value="yes" required />
                <span>
                  I agree to receive registration and payment updates on
                  WhatsApp. My details and documents will be available to
                  authorised event administrators.
                </span>
              </label>
            </div>
            <div data-step="1" hidden={step !== 1}>
              <div className="field-grid">
                {input("business", "Business / organisation name", "text", {
                  minLength: 2,
                  maxLength: 160,
                })}
                <label>
                  Vendor category
                  <select
                    aria-label="Vendor category"
                    name="category"
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Select a category
                    </option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  State
                  <select
                    aria-label="State"
                    name="state"
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Select your state
                    </option>
                    {states.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                {input("district", "District", "text", {
                  minLength: 2,
                  maxLength: 100,
                })}
                <label className="full-width">
                  Complete business address
                  <textarea
                    name="address"
                    required
                    minLength={10}
                    maxLength={600}
                    rows={3}
                    autoComplete="street-address"
                  />
                </label>
                <label className="full-width">
                  Product / business description
                  <textarea
                    name="description"
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={4}
                    placeholder="Tell us what you make, sell or plan to showcase."
                  />
                </label>
                {input(
                  "representatives",
                  "Number of representatives",
                  "number",
                  { min: 1, max: 100, defaultValue: 1 },
                )}
              </div>
            </div>
            <div data-step="2" hidden={step !== 2}>
              <label className="upload-box">
                <Upload />
                <b>Business document</b>
                <span>PDF, JPG or PNG · 1 file · Up to 5 MB</span>
                <input
                  aria-label="Business document"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => select(e.target.files, "document")}
                />
              </label>
              {doc.map((f) => (
                <div className="file-chip" key={f.name}>
                  {f.name}
                  <button type="button" onClick={() => setDoc([])}>
                    Remove
                  </button>
                </div>
              ))}
              <label className="upload-box">
                <Upload />
                <b>Product images</b>
                <span>JPG or PNG · 1–5 images · Up to 5 MB each</span>
                <input
                  aria-label="Product images"
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png"
                  onChange={(e) => select(e.target.files, "images")}
                />
              </label>
              {images.map((f, i) => (
                <div className="file-chip" key={i}>
                  {f.name}
                  <button
                    type="button"
                    onClick={() =>
                      setImages((a) => a.filter((_, j) => j !== i))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div hidden={step !== 3}>
              <div className="review-heading">
                <h3>Application summary</h3>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setStep(0)}
                >
                  Edit details
                </button>
              </div>
              <dl className="detail-grid">
                {[
                  ["Applicant", values.name],
                  ["Email", values.email],
                  ["Mobile", values.mobile],
                  ["WhatsApp", values.whatsapp],
                  ["Business", values.business],
                  ["Category", values.category],
                  ["State", values.state],
                  ["District", values.district],
                  ["Address", values.address],
                  ["Description", values.description],
                  ["Representatives", values.representatives],
                  [
                    "Supporting files",
                    `${doc.length} document · ${images.length} images`,
                  ],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="payment-summary">
                <span>
                  Registration fee
                  <small>One business · Sandbox payment only</small>
                </span>
                <strong>₹1</strong>
              </div>
              <p className="note">
                <ShieldCheck size={18} /> Saving your application does not
                charge you. You’ll proceed to secure test payment on the next
                page.
              </p>
            </div>
            {error && (
              <p className="alert error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              {step > 0 ? (
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setStep((s) => s - 1);
                    setError("");
                  }}
                >
                  <ArrowLeft size={17} /> Back
                </button>
              ) : (
                <span className="fine">All fields are required.</span>
              )}
              <button
                className="button"
                type="button"
                disabled={busy}
                onClick={() => (step < 3 ? next() : submit())}
              >
                {busy
                  ? "Saving application…"
                  : step === 3
                    ? "Save & continue to payment"
                    : "Continue"}
                <ArrowRight size={18} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
