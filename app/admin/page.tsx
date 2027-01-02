"use client";
import { useEffect, useState, useRef } from "react";
import {
  Search,
  Download,
  ArrowUpRight,
  LogOut,
  X,
  FileText,
} from "lucide-react";
import { states, categories, type Registration } from "@/lib/event-config";
type Detail = {
  registration: Registration;
  files: { id: string; name: string; kind: string }[];
  payments: { id: string; status: string; amount: number; updated: string }[];
  notifications: {
    kind: string;
    status: string;
    message: string;
    attempts: number;
  }[];
  audit: { created: string; actor: string; action: string; reason: string }[];
};
export default function Admin() {
  const [signed, setSigned] = useState(false),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [rows, setRows] = useState<Registration[]>([]),
    [detail, setDetail] = useState<Detail>(),
    [q, setQ] = useState(""),
    [state, setState] = useState(""),
    [category, setCategory] = useState(""),
    [payment, setPayment] = useState(""),
    [mode, setMode] = useState("simulation");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (detail && !dialog.current?.open) dialog.current?.showModal();
  }, [detail]);
  const params = new URLSearchParams({ q, state, category, payment });
  async function list() {
    const res = await fetch("/api/portal?action=admin&" + params);
    const d = await res.json();
    if (!res.ok) {
      if (res.status === 401) setSigned(false);
      throw Error(d.error);
    }
    setRows(d.registrations);
    setMode(d.notificationMode);
  }
  useEffect(() => {
    fetch("/api/portal?action=session")
      .then((r) => r.json())
      .then((d) => {
        setSigned(d.admin);
        if (!d.configured)
          setError(
            "Administrator access is not configured. Set ADMIN_PASSWORD to a private value of at least 12 characters.",
          );
      })
      .catch(() =>
        setError("Could not check your session. Reload to try again."),
      )
      .finally(() => setLoaded(true));
  }, []);
  useEffect(() => {
    if (!signed) return;
    const id = setTimeout(() => list().catch((e) => setError(e.message)), 250);
    return () => clearTimeout(id);
  }, [signed, q, state, category, payment]);
  async function post(body: object) {
    const res = await fetch("/api/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await res.json();
    if (!res.ok) throw Error(d.error);
    return d;
  }
  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = new FormData(e.currentTarget).get("password");
    setBusy(true);
    setError("");
    try {
      await post({ action: "login", password });
      setSigned(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function open(id: string) {
    setError("");
    try {
      const res = await fetch("/api/portal?action=admin&id=" + id);
      const d = await res.json();
      if (!res.ok || !d) throw Error(d?.error || "Registration unavailable");
      setDetail(d);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function change(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      setDetail(
        await post({
          action: "status",
          id: detail!.registration.id,
          status: f.get("status"),
          reason: f.get("reason"),
        }),
      );
      await list();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!loaded)
    return (
      <main id="main" className="wrap status-page">
        <p>Checking administrator access…</p>
      </main>
    );
  if (!signed)
    return (
      <main id="main" className="login-page">
        <div className="form-panel">
          <p className="eyebrow">MAZEL · ADMINISTRATION</p>
          <h1>Welcome back.</h1>
          <p>Sign in to manage vendor registrations.</p>
          <form onSubmit={login}>
            <label>
              Administrator password
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
              />
            </label>
            {error && (
              <p role="alert" className="alert error">
                {error}
              </p>
            )}
            <button className="button" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
              <ArrowUpRight size={18} />
            </button>
          </form>
        </div>
      </main>
    );
  return (
    <main id="main" className="wrap admin-page">
      <div className="admin-heading">
        <div>
          <p className="eyebrow">EVENT OPERATIONS</p>
          <h1>Vendor registrations</h1>
          <p>North East Trade & Culture Expo · 2027</p>
        </div>
        <button
          className="button secondary"
          onClick={async () => {
            try {
              await post({ action: "logout" });
              setSigned(false);
              setDetail(undefined);
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
      <div className="stats-grid">
        <div>
          <small>Matching registrations</small>
          <strong>{rows.length}</strong>
        </div>
        <div>
          <small>Confirmed</small>
          <strong>{rows.filter((r) => r.status === "Confirmed").length}</strong>
        </div>
        <div>
          <small>Awaiting payment</small>
          <strong>
            {rows.filter((r) => r.payment_status !== "Paid").length}
          </strong>
        </div>
        <div>
          <small>Verified payments</small>
          <strong>
            ₹{rows.filter((r) => r.payment_status === "Paid").length}
          </strong>
        </div>
      </div>
      <div className="admin-toolbar">
        <label className="search-box">
          <Search size={18} />
          <input
            aria-label="Search registrations"
            placeholder="Search name, mobile or registration ID"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <a
          className="button secondary"
          href={"/api/portal?action=export&" + params}
        >
          <Download size={17} /> Export CSV
        </a>
      </div>
      <div className="filters">
        <label>
          State
          <select value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">All states</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Vendor category
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Payment status
          <select value={payment} onChange={(e) => setPayment(e.target.value)}>
            <option value="">All payment statuses</option>
            {["Unpaid", "Pending", "Failed", "Paid"].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <button
          className="text-link"
          onClick={() => {
            setQ("");
            setState("");
            setCategory("");
            setPayment("");
          }}
        >
          Clear filters
        </button>
      </div>
      {error && (
        <p role="alert" className="alert error">
          {error}
        </p>
      )}
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Vendor / reference</th>
              <th>Location</th>
              <th>Category</th>
              <th>Payment</th>
              <th>Registration</th>
              <th>
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <b>{r.business}</b>
                  <small>
                    {r.name} · {r.id}
                  </small>
                </td>
                <td>
                  {r.state}
                  <small>{r.district}</small>
                </td>
                <td>{r.category}</td>
                <td>
                  <span className={"badge " + r.payment_status.toLowerCase()}>
                    {r.payment_status}
                  </span>
                </td>
                <td>{r.status}</td>
                <td>
                  <button className="text-link" onClick={() => open(r.id)}>
                    View <ArrowUpRight size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <div className="empty-state">
            <FileText size={28} />
            <h3>No registrations to display.</h3>
            <p>
              New applications appear here. If filters are active, try clearing
              them.
            </p>
          </div>
        )}
      </div>
      <p className="fine">
        WhatsApp:{" "}
        {mode === "simulation"
          ? "simulation mode — no real messages sent"
          : "authorised provider integration"}{" "}
        · Amounts are displayed in rupees.
      </p>
      {detail && (
        <dialog
          ref={dialog}
          onCancel={() => setDetail(undefined)}
          className="admin-detail"
          aria-labelledby="detail-title"
        >
          <div className="detail-top">
            <div>
              <p className="eyebrow">{detail.registration.id}</p>
              <h2 id="detail-title">{detail.registration.business}</h2>
            </div>
            <button
              className="icon-button"
              aria-label="Close registration details"
              onClick={() => setDetail(undefined)}
            >
              <X />
            </button>
          </div>
          <dl className="detail-grid">
            {Object.entries(detail.registration).map(([k, v]) => (
              <div key={k}>
                <dt>{k.replaceAll("_", " ")}</dt>
                <dd>
                  {k === "amount" ? "₹" + Number(v) / 100 : String(v ?? "—")}
                </dd>
              </div>
            ))}
          </dl>
          <h3>Supporting files</h3>
          {detail.files.map((f) => (
            <a className="file-chip" key={f.id} href={"/api/files/" + f.id}>
              <FileText size={17} />
              {f.name}
              <Download size={16} />
            </a>
          ))}
          <h3>Payment attempts</h3>
          {detail.payments.length ? (
            detail.payments.map((p) => (
              <p key={p.id} className="notification">
                {p.id} · {p.status} · ₹{p.amount / 100}
                <small>{new Date(p.updated).toLocaleString()}</small>
              </p>
            ))
          ) : (
            <p>No payment attempts recorded.</p>
          )}
          <h3>Email & WhatsApp notifications</h3>
          <button
            className="button secondary"
            onClick={async () => {
              try {
                await post({
                  action: "retryNotifications",
                  id: detail.registration.id,
                });
                await open(detail.registration.id);
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Retry failed notifications
          </button>
          {detail.notifications.map((n, i) => (
            <div className="notification" key={i}>
              <span className="badge">
                {n.kind.startsWith("email_") ? "Email" : "WhatsApp"} ·{" "}
                {n.status}
              </span>
              <p>{n.message}</p>
              <small>Delivery attempts: {n.attempts}</small>
            </div>
          ))}
          <h3>Registration status</h3>
          {detail.registration.payment_status === "Paid" ? (
            <form onSubmit={change}>
              <label>
                Status
                <select
                  aria-label="Status"
                  name="status"
                  defaultValue={detail.registration.status}
                >
                  <option>Confirmed</option>
                  <option>Cancelled</option>
                </select>
              </label>
              <label>
                Reason for change
                <textarea
                  name="reason"
                  required
                  minLength={5}
                  maxLength={500}
                />
              </label>
              <p className="fine">
                Cancellation does not refund or change the recorded payment.
              </p>
              <button className="button" disabled={busy}>
                Save status
              </button>
            </form>
          ) : (
            <p>
              Payment verification is required before this registration can be
              confirmed.
            </p>
          )}
          {error && (
            <p role="alert" className="alert error">
              {error}
            </p>
          )}
          <h3>Activity history</h3>
          {detail.audit.map((a, i) => (
            <div className="notification" key={i}>
              <b>{a.action}</b>
              <p>{a.reason}</p>
              <small>
                {a.actor} · {new Date(a.created).toLocaleString()}
              </small>
            </div>
          ))}
        </dialog>
      )}
    </main>
  );
}
