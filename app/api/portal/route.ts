import { limitedBody } from "@/lib/event-body";
import {
  admin,
  atomic,
  audit,
  db,
  equal,
  hash,
  limit,
  owned,
  readRegistration,
  secret,
} from "@/lib/event-db";
import {
  categories,
  event,
  states,
  type Application,
} from "@/lib/event-config";
import {
  gateway,
  order,
  paymentConfigured,
  reconcile,
  recordPayment,
  signature,
} from "@/lib/event-pay";
import { queue } from "@/lib/event-notify";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (message: string, status = 400) =>
  json({ error: message }, status);
function authorised(req: Request, id: string) {
  return owned(
    id,
    req.headers.get("authorization")?.replace(/^Bearer /, "") || "",
  );
}
function info(id: string, staff = false) {
  const registration = readRegistration(id);
  if (!registration) return null;
  const files = db()
    .prepare(
      "SELECT id,name,mime,kind,length(bytes) AS size FROM uploads WHERE registration_id=?",
    )
    .all(id);
  const notifications = db()
    .prepare(
      "SELECT kind,message,status,attempts FROM notifications WHERE registration_id=? ORDER BY id",
    )
    .all(id);
  return {
    registration,
    files,
    notifications,
    notificationMode:
      process.env.EVENT_WHATSAPP_MODE === "live" ? "live" : "simulation",
    paymentConfigured: paymentConfigured(),
    ...(staff
      ? {
          payments: db()
            .prepare(
              "SELECT * FROM payments WHERE registration_id=? ORDER BY updated DESC",
            )
            .all(id),
          audit: db()
            .prepare(
              "SELECT created,actor,action,reason FROM audit WHERE registration_id=? ORDER BY id DESC",
            )
            .all(id),
        }
      : {}),
  };
}
function rows(params: URLSearchParams) {
  const q = (params.get("q") || "").toLowerCase().trim();
  return db()
    .prepare("SELECT id FROM registrations ORDER BY created DESC")
    .all()
    .map((r) => readRegistration(String(r.id))!)
    .filter(
      (r) =>
        (!q ||
          [r.name, r.mobile, r.id].some((v) => v.toLowerCase().includes(q))) &&
        (!params.get("state") || r.state === params.get("state")) &&
        (!params.get("category") || r.category === params.get("category")) &&
        (!params.get("payment") || r.payment_status === params.get("payment")),
    );
}
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  if (p.get("action") === "session")
    return json({
      admin: admin(req),
      configured: (process.env.ADMIN_PASSWORD?.length || 0) >= 12,
    });
  if (p.get("action") === "admin" || p.get("action") === "export") {
    if (!admin(req)) return fail("Please sign in.", 401);
    if (p.get("id")) return json(info(p.get("id")!, true));
    const registrations = rows(p);
    if (p.get("action") === "export") {
      const headings = [
        "Reference",
        "Created",
        "Name",
        "Mobile",
        "WhatsApp",
        "Email",
        "State",
        "District",
        "Address",
        "Business",
        "Category",
        "Description",
        "Representatives",
        "Registration status",
        "Payment status",
        "Amount INR",
        "Order ID",
        "Payment ID",
        "Paid at",
      ];
      const cell = (value: unknown) => {
        let s = String(value ?? "");
        if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replaceAll('"', '""') + '"';
      };
      const lines = registrations.map((r) => [
        r.id,
        r.created,
        r.name,
        r.mobile,
        r.whatsapp,
        r.email,
        r.state,
        r.district,
        r.address,
        r.business,
        r.category,
        r.description,
        r.representatives,
        r.status,
        r.payment_status,
        r.amount / 100,
        r.order_id,
        r.payment_id,
        r.paid_at,
      ]);
      return new Response(
        "\ufeff" +
          [headings, ...lines]
            .map((row) => row.map(cell).join(","))
            .join("\r\n"),
        {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition":
              'attachment; filename="mazel-registrations.csv"',
            "Cache-Control": "no-store",
          },
        },
      );
    }
    return json({
      registrations,
      notificationMode:
        process.env.EVENT_WHATSAPP_MODE === "live" ? "live" : "simulation",
    });
  }
  const id = p.get("id") || "";
  if (!authorised(req, id))
    return fail(
      "Your secure registration access is missing or invalid. Open the saved registration link.",
      401,
    );
  return json(info(id));
}
async function register(req: Request) {
  if (Number(req.headers.get("content-length") || 0) > 32 * 1024 * 1024)
    return fail("The total upload must be below 32 MB.", 413);
  const bytes = await limitedBody(req, 32 * 1024 * 1024);
  const form = await new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": req.headers.get("content-type")! },
  }).formData();
  const field = (name: string) =>
    typeof form.get(name) === "string" ? String(form.get(name)).trim() : "";
  const token = field("token"),
    submission = field("submission");
  if (!/^[a-f0-9]{64}$/.test(token) || !/^[a-f0-9-]{36}$/.test(submission))
    return fail("Refresh the form and try again.");
  const old = db()
    .prepare("SELECT id,token_hash FROM registrations WHERE submission_key=?")
    .get(submission);
  if (old)
    return equal(String(old.token_hash), hash(token))
      ? json({ id: old.id })
      : fail("Submission conflict.", 409);
  const phone = (key: string) => {
    let v = field(key)
      .replace(/[ ()-]/g, "")
      .replace(/^\+/, "");
    if (/^\d{10}$/.test(v)) v = "91" + v;
    return v;
  };
  const a: Application = {
    name: field("name"),
    mobile: phone("mobile"),
    whatsapp: phone("whatsapp"),
    email: field("email"),
    state: field("state"),
    district: field("district"),
    address: field("address"),
    business: field("business"),
    category: field("category"),
    description: field("description"),
    representatives: Number(field("representatives")),
  };
  const bounded = (s: string, min: number, max: number) =>
    s.length >= min && s.length <= max;
  if (
    !bounded(a.name, 2, 100) ||
    !bounded(a.business, 2, 160) ||
    !bounded(a.district, 2, 100) ||
    !bounded(a.address, 10, 600) ||
    !bounded(a.description, 10, 2000) ||
    !/^\S+@[^\s@]+\.[^\s@]+$/.test(a.email) ||
    a.email.length > 150 ||
    ![a.mobile, a.whatsapp].every((p) => /^[1-9]\d{7,14}$/.test(p)) ||
    !states.includes(a.state) ||
    !categories.includes(a.category) ||
    !Number.isInteger(a.representatives) ||
    a.representatives < 1 ||
    a.representatives > 100
  )
    return fail(
      "Check all required fields, contact numbers and representative count (1–100).",
    );
  if (field("consent") !== "yes")
    return fail("Please agree to registration updates before continuing.");
  const docs = form
    .getAll("document")
    .filter((f): f is File => f instanceof File && f.size > 0);
  const images = form
    .getAll("images")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (docs.length !== 1 || images.length < 1 || images.length > 5)
    return fail("Upload one business document and one to five product images.");
  const files: {
    id: string;
    name: string;
    mime: string;
    kind: string;
    bytes: Buffer;
  }[] = [];
  for (const [kind, entries] of [
    ["document", docs],
    ["image", images],
  ] as const) {
    for (const file of entries) {
      if (file.size > 5 * 1024 * 1024)
        return fail("Each file must be 5 MB or smaller.");
      const bytes = Buffer.from(await file.arrayBuffer());
      const mime =
        bytes.subarray(0, 5).toString() === "%PDF-"
          ? "application/pdf"
          : bytes
                .subarray(0, 8)
                .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
            ? "image/png"
            : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
              ? "image/jpeg"
              : "";
      const allowed =
        kind === "document"
          ? ["application/pdf", "image/png", "image/jpeg"]
          : ["image/png", "image/jpeg"];
      if (!allowed.includes(mime) || mime !== file.type)
        return fail(
          "Use genuine PDF, JPEG or PNG files. Product images must be JPEG or PNG.",
        );
      files.push({
        id: crypto.randomUUID(),
        name:
          file.name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 120) || "upload",
        mime,
        kind,
        bytes,
      });
    }
  }
  const id = "MZ27-" + secret().slice(0, 12).toUpperCase();
  return atomic(() => {
    const duplicate = db()
      .prepare("SELECT id,token_hash FROM registrations WHERE submission_key=?")
      .get(submission);
    if (duplicate)
      return equal(String(duplicate.token_hash), hash(token))
        ? json({ id: duplicate.id })
        : fail("Submission conflict.", 409);
    db()
      .prepare(
        "INSERT INTO registrations(id,token_hash,submission_key,created,details,amount) VALUES(?,?,?,?,?,?)",
      )
      .run(
        id,
        hash(token),
        submission,
        new Date().toISOString(),
        JSON.stringify(a),
        event.fee,
      );
    for (const f of files)
      db()
        .prepare("INSERT INTO uploads VALUES(?,?,?,?,?,?)")
        .run(f.id, id, f.name, f.mime, f.kind, f.bytes);
    audit(
      id,
      "Vendor",
      "Application received",
      "Vendor agreed to registration WhatsApp updates",
    );
    queue(id, "received", id + ":received");
    return json({ id }, 201);
  });
}
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin)
    return fail("Request origin is not permitted.", 403);
  const ip =
    process.env.TRUST_PROXY === "true"
      ? req.headers.get("x-forwarded-for")?.split(",")[0] || "local"
      : "local";
  try {
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
      if (!limit("registration:" + ip, 30, 3600000))
        return fail("Too many submissions. Please try later.", 429);
      return await register(req);
    }
    const b = JSON.parse((await limitedBody(req, 16384)).toString("utf8"));
    if (!b || typeof b !== "object") return fail("Invalid request.");
    if (b.action === "login") {
      if (!limit("login:" + ip, 10, 900000))
        return fail("Too many sign-in attempts. Try again in 15 minutes.", 429);
      if ((process.env.ADMIN_PASSWORD?.length || 0) < 12)
        return fail(
          "Administrator access is not configured. Set ADMIN_PASSWORD to at least 12 characters.",
          503,
        );
      if (
        typeof b.password !== "string" ||
        !equal(process.env.ADMIN_PASSWORD!, b.password)
      )
        return fail("Incorrect password.", 401);
      const token = secret();
      db().prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
      db()
        .prepare("INSERT INTO sessions VALUES(?,?)")
        .run(hash(token), Date.now() + 8 * 3600000);
      return new Response(JSON.stringify({ ok: true }), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          "Set-Cookie": `mazel_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${new URL(req.url).protocol === "https:" ? "; Secure" : ""}`,
        },
      });
    }
    if (b.action === "logout") {
      const token = req.headers
        .get("cookie")
        ?.match(/(?:^|; )mazel_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
      if (token)
        db()
          .prepare("DELETE FROM sessions WHERE token_hash=?")
          .run(hash(token));
      return new Response("{}", {
        headers: {
          "Set-Cookie":
            "mazel_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
        },
      });
    }
    if (b.action === "status") {
      if (!admin(req)) return fail("Please sign in.", 401);
      const r = readRegistration(String(b.id));
      if (
        !r ||
        r.payment_status !== "Paid" ||
        !["Confirmed", "Cancelled"].includes(b.status) ||
        typeof b.reason !== "string" ||
        b.reason.trim().length < 5 ||
        b.reason.length > 500
      )
        return fail(
          "Only paid registrations may be confirmed or cancelled. Provide a reason of 5–500 characters.",
        );
      atomic(() => {
        db()
          .prepare("UPDATE registrations SET status=? WHERE id=?")
          .run(b.status, r.id);
        audit(
          r.id,
          "Administrator",
          `${r.status} → ${b.status}`,
          b.reason.trim(),
        );
      });
      return json(info(r.id, true));
    }
    if (typeof b.id !== "string" || !authorised(req, b.id))
      return fail("Registration access is invalid.", 401);
    if (!limit("payment:" + b.id, 30, 60000))
      return fail("Please wait before checking again.", 429);
    if (b.action === "order") return json(await order(b.id));
    if (b.action === "check") {
      await reconcile(b.id);
      return json(info(b.id));
    }
    if (b.action === "verify") {
      const r = readRegistration(b.id)!;
      if (
        !r.order_id ||
        typeof b.razorpay_payment_id !== "string" ||
        !/^pay_[a-zA-Z0-9]+$/.test(b.razorpay_payment_id) ||
        b.razorpay_order_id !== r.order_id ||
        !signature(
          process.env.RAZORPAY_KEY_SECRET,
          r.order_id + "|" + b.razorpay_payment_id,
          b.razorpay_signature,
        )
      )
        return fail("Payment signature could not be verified.", 400);
      const p = await gateway("payments/" + b.razorpay_payment_id);
      if (
        p.id !== b.razorpay_payment_id ||
        p.order_id !== r.order_id ||
        !recordPayment(p)
      )
        return fail("Payment could not be matched to this registration.", 409);
      return json(info(b.id));
    }
    return fail("Unknown action.");
  } catch (e) {
    return fail(
      e instanceof Error && !/SQLITE|constraint|JSON|multipart/i.test(e.message)
        ? e.message
        : "Unable to complete this request. Your existing registration is safe.",
      503,
    );
  }
}
