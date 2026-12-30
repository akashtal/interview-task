import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  MapPin,
  Check,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { categories, event, states } from "@/lib/event-config";
export default function Home() {
  return (
    <main id="main">
      <section className="hero wrap" id="event">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="dot" /> VENDOR REGISTRATION · 2027 EDITION
          </p>
          <h1>
            Eight states.
            <br />A shared stage
            <br />
            for <em>enterprise.</em>
          </h1>
          <p className="hero-description">
            Bring your business to the North East Trade & Culture Expo. A
            meeting place for regional makers, independent brands and new
            possibilities.
          </p>
          <div className="hero-actions">
            <Link className="button" href="/register">
              Register your business <ArrowUpRight size={19} />
            </Link>
            <a className="text-link" href="#guide">
              Explore the process <ArrowRight size={17} />
            </a>
          </div>
          <div className="event-meta">
            <span>
              <CalendarDays size={18} />
              {event.dates}
            </span>
            <span>
              <MapPin size={18} />
              {event.venue}
            </span>
          </div>
          <p className="fine">
            Event name, dates and location are demonstration content.
          </p>
        </div>
        <aside className="expo-card" aria-label="Event at a glance">
          <div className="expo-top">
            <span>MAZEL PRESENTS</span>
            <ArrowUpRight size={27} />
          </div>
          <div className="expo-title">
            North East
            <br />
            Trade &<br />
            <i>Culture Expo.</i>
          </div>
          <div className="state-grid">
            {states.map((s, i) => (
              <span key={s}>
                <small>{String(i + 1).padStart(2, "0")}</small>
                {s}
              </span>
            ))}
          </div>
          <div className="expo-bottom">
            <span>
              19—21 MAR<span>GUWAHATI · ASSAM</span>
            </span>
            <strong>2027</strong>
          </div>
        </aside>
      </section>
      <section className="category-strip">
        <div className="wrap">
          <span className="eyebrow">A PLACE FOR YOUR BUSINESS</span>
          <div>
            {categories.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap process-section" id="guide">
        <div className="section-heading">
          <div>
            <p className="eyebrow">FROM APPLICATION TO CONFIRMATION</p>
            <h2>
              Your next opportunity,
              <br />
              in three simple steps.
            </h2>
          </div>
          <p>
            Have your business details and product images ready. We’ll guide you
            through the rest.
          </p>
        </div>
        <div className="process-grid">
          {[
            {
              n: "01",
              title: "Tell us about your business",
              text: "Share your contact information, location, category and the products you plan to showcase.",
            },
            {
              n: "02",
              title: "Add your supporting files",
              text: "Upload a business document and one to five product images. Review everything before payment.",
            },
            {
              n: "03",
              title: "Pay ₹1. Get confirmed.",
              text: "Complete the sandbox payment. Your registration is confirmed once the payment is verified.",
            },
          ].map((x) => (
            <article key={x.n}>
              <span className="step-number">{x.n}</span>
              <h3>{x.title}</h3>
              <p>{x.text}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap preparation">
        <div>
          <p className="eyebrow">BEFORE YOU BEGIN</p>
          <h2>
            A little preparation.
            <br />A smoother registration.
          </h2>
          <p>One application for your business and its representatives.</p>
        </div>
        <div className="checklist">
          <p>
            <Check size={18} /> Contact details, including your WhatsApp number
          </p>
          <p>
            <Check size={18} /> Business address and product description
          </p>
          <p>
            <FileText size={18} /> One business document · PDF, JPG or PNG
          </p>
          <p>
            <FileText size={18} /> 1–5 product images · JPG or PNG
          </p>
          <small>
            Maximum 5 MB per file. All registration fields are required.
          </small>
        </div>
        <div className="fee-card">
          <ShieldCheck size={25} />
          <p>Registration fee</p>
          <strong>
            ₹1<span> / business</span>
          </strong>
          <small>Sandbox demonstration only</small>
          <Link className="button" href="/register">
            Begin registration <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <section className="wrap questions">
        <h2>A few things to know.</h2>
        {[
          [
            "Who can register?",
            "Businesses from any of the eight North Eastern states in the listed vendor categories can use this demonstration registration portal.",
          ],
          [
            "When is my registration confirmed?",
            "Your registration is confirmed automatically after the payment gateway verifies your ₹1 sandbox payment. No administrator approval is needed.",
          ],
          [
            "What if I close the page after paying?",
            "Your payment can still be verified by the server. Save your private registration link and return to check the latest status before attempting another payment.",
          ],
          [
            "Will I receive a WhatsApp message?",
            "The assessment supports an authorised WhatsApp integration. In simulation mode, the message preview and its simulated status appear on your registration page; no real WhatsApp message is sent.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
    </main>
  );
}
