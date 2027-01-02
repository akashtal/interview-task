import { retryNotifications } from "@/lib/whatsapp";
import { details, search, toCsv } from "@/lib/admin";
import {
  blocked,
  equal,
  hash,
  isAdmin,
  recordFailure,
  sessionCookie,
} from "@/lib/auth";
import { addAudit, getRegistration, must, supabase } from "@/lib/db";
import {
  createOrder,
  paymentConfigured,
  paymentMode,
  razorpay,
  reconcile,
  recordPayment,
  validSignature,
} from "@/lib/payment";
import { register } from "@/lib/register";
import { validLinkToken } from "@/lib/notification-links";

const json = (body: unknown, status = 200, headers = {}) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
const fail = (error: string, status = 400) => json({ error }, status);
const mode = () =>
  process.env.EVENT_WHATSAPP_MODE === "live" ? "live" : "simulation";

// A vendor proves ownership with the private token from their status link.
async function isOwner(req: Request, id: string) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "") || "";
  const row = must(
    await supabase()
      .from("registrations")
      .select("token_hash")
      .eq("id", id)
      .maybeSingle(),
  );
  return (
    !!row &&
    (equal(row.token_hash, hash(token)) ||
      validLinkToken(id, "registration", token))
  );
}

async function vendorView(id: string) {
  const { registration, notifications } = await details(id);
  return {
    registration,
    notifications,
    notificationMode: mode(),
    paymentConfigured: paymentConfigured(),
    paymentMode: paymentMode(),
  };
}

export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const action = params.get("action");
    const id = params.get("id") || "";
    if (action === "session")
      return json({
        admin: isAdmin(req),
        configured: (process.env.ADMIN_PASSWORD?.length || 0) >= 5,
      });

    if (action === "admin" || action === "export") {
      if (!isAdmin(req)) return fail("Please sign in.", 401);
      if (id) return json(await details(id));
      const registrations = await search(params);
      if (action === "admin")
        return json({ registrations, notificationMode: mode() });
      return new Response(toCsv(registrations), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="registrations.csv"',
        },
      });
    }
    if (!(await isOwner(req, id)))
      return fail("Open your private registration link.", 401);
    return json(await vendorView(id));
  } catch (error) {
    console.error(error);
    const message = (error as Error).message;
    if (message.startsWith("Database"))
      return fail("Database is not configured. Please try again later.", 503);
    throw error;
  }
}

export async function POST(req: Request) {
  // Block requests sent from other websites.
  const site = new URL(process.env.SITE_URL || req.url);
  if (req.headers.get("origin") !== site.origin)
    return fail("Request origin is not permitted.", 403);
  // Set by the hosting proxy (the last entry cannot be faked by the visitor).
  const ip =
    req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";

  try {
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
      if (Number(req.headers.get("content-length")) > 32 * 1024 * 1024)
        return fail("Upload is too large.", 413);
      return json({ id: await register(await req.formData()) }, 201);
    }
    const body = await req.json();

    if (body.action === "login") {
      const password = process.env.ADMIN_PASSWORD || "";
      if (password.length < 12)
        return fail("ADMIN_PASSWORD needs at least 12 characters.", 503);
      if (blocked(ip))
        return fail("Too many attempts. Try again in 15 minutes.", 429);
      if (!equal(String(body.password), password)) {
        recordFailure(ip);
        return fail("Incorrect password.", 401);
      }
      return json({ ok: true }, 200, {
        "Set-Cookie": sessionCookie(site.protocol === "https:"),
      });
    }
    if (body.action === "logout")
      return json({}, 200, {
        "Set-Cookie":
          "mazel_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
      });

    if (body.action === "retryNotifications") {
      if (!isAdmin(req)) return fail("Please sign in.", 401);
      await retryNotifications(String(body.id));
      return json({ ok: true });
    }
    if (body.action === "status") {
      if (!isAdmin(req)) return fail("Please sign in.", 401);
      const r = await getRegistration(String(body.id));
      const reason = String(body.reason || "").trim();
      if (
        r?.payment_status !== "Paid" ||
        !["Confirmed", "Cancelled"].includes(body.status) ||
        reason.length < 5
      )
        return fail(
          "Only paid registrations can change status. Give a reason.",
        );
      must(
        await supabase()
          .from("registrations")
          .update({ status: body.status })
          .eq("id", r.id),
      );
      await addAudit(
        r.id,
        "Administrator",
        `${r.status} → ${body.status}`,
        reason.slice(0, 500),
      );
      return json(await details(r.id));
    }

    // Everything below belongs to one vendor.
    const id = String(body.id);
    if (!(await isOwner(req, id)))
      return fail("Registration access is invalid.", 401);
    if (body.action === "order") return json(await createOrder(id));
    if (body.action === "check") {
      await reconcile(id);
      return json(await vendorView(id));
    }
    if (body.action === "verify") {
      const r = await getRegistration(id);
      const signed = `${r.order_id}|${body.razorpay_payment_id}`;
      if (
        !r.order_id ||
        !validSignature(
          process.env.RAZORPAY_KEY_SECRET,
          signed,
          body.razorpay_signature,
        )
      )
        return fail("Payment signature could not be verified.");
      const payment = await razorpay(
        `payments/${encodeURIComponent(body.razorpay_payment_id)}`,
      );
      if (payment.order_id !== r.order_id || !(await recordPayment(payment)))
        return fail("Payment does not match this registration.", 409);
      return json(await vendorView(id));
    }
    return fail("Unknown action.");
  } catch (error) {
    console.error(error);
    const message = (error as Error).message;
    // Do not show database details to visitors.
    return fail(
      message.startsWith("Database")
        ? "Something went wrong. Please try again."
        : message,
    );
  }
}
