import { randomBytes } from "node:crypto";
import { equal, hash } from "./auth";
import { uploadPrivate } from "./storage";
import { addAudit, must, supabase } from "./db";
import { categories, event, states } from "./event-config";
import { notify } from "./whatsapp";

const MB = 1024 * 1024;

// Check the first bytes, because a file name or browser type can be faked.
function realType(bytes: Buffer) {
  if (bytes.toString("latin1", 0, 5) === "%PDF-") return "application/pdf";
  if (bytes.toString("hex", 0, 8) === "89504e470d0a1a0a") return "image/png";
  if (bytes.toString("hex", 0, 3) === "ffd8ff") return "image/jpeg";
  return "";
}

export async function register(form: FormData) {
  const text = (name: string) => String(form.get(name) || "").trim();
  const phone = (name: string) => {
    const digits = text(name).replace(/[ ()+-]/g, "");
    return digits.length === 10 ? "91" + digits : digits;
  };
  const token = text("token");
  const submission = text("submission");
  if (!/^[a-f0-9]{64}$/.test(token) || !/^[a-f0-9-]{36}$/.test(submission))
    throw new Error("Refresh the form and try again.");

  // The same form sent twice returns the same registration.
  const findExisting = async () =>
    must(await supabase().from("registrations").select("id,token_hash").eq("submission_key", submission).maybeSingle());
  const existing = await findExisting();
  if (existing && equal(existing.token_hash, hash(token))) return existing.id;
  if (existing) throw new Error("Submission conflict.");

  const lengths = { name: [2, 100], business: [2, 160], district: [2, 100], address: [10, 600], description: [10, 2000], email: [5, 150] };
  for (const [name, [min, max]] of Object.entries(lengths))
    if (text(name).length < min || text(name).length > max) throw new Error(`Check the ${name} field.`);

  const representatives = Number(text("representatives"));
  if (!/^\S+@[^\s@]+\.[^\s@]+$/.test(text("email"))) throw new Error("Enter a valid email address.");
  if (![phone("mobile"), phone("whatsapp")].every((n) => /^[1-9]\d{7,14}$/.test(n))) throw new Error("Check the phone numbers.");
  if (!states.includes(text("state")) || !categories.includes(text("category"))) throw new Error("Select a state and category.");
  if (!Number.isInteger(representatives) || representatives < 1 || representatives > 100)
    throw new Error("Representatives must be 1 to 100.");
  if (text("consent") !== "yes") throw new Error("Please agree to registration updates.");

  const documents = form.getAll("document") as File[];
  const images = form.getAll("images") as File[];
  if (documents.length !== 1 || images.length < 1 || images.length > 5)
    throw new Error("Upload one business document and one to five product images.");

  // Validate every file before uploading any of them.
  const files = [];
  for (const [index, file] of [...documents, ...images].entries()) {
    if (file.size > 5 * MB) throw new Error("Each file must be 5 MB or smaller.");
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = realType(bytes);
    const kind = index === 0 ? "document" : "image";
    if (!type || (kind === "image" && type === "application/pdf")) throw new Error("Use real PDF, JPG or PNG files.");
    files.push({ kind, bytes, name: file.name.slice(0, 120) });
  }
  const uploads = [];
  for (const { bytes, kind, name } of files) {
    const type = kind === "document" ? "application/pdf" : realType(bytes);
    const { public_id, format } = await uploadPrivate(bytes, name, type);
    uploads.push({ kind, name, public_id, format });
  }

  const id = "MZ27-" + randomBytes(6).toString("hex").toUpperCase();
  const { error } = await supabase().from("registrations").insert({
    id,
    token_hash: hash(token),
    submission_key: submission,
    name: text("name"),
    mobile: phone("mobile"),
    whatsapp: phone("whatsapp"),
    email: text("email"),
    state: text("state"),
    district: text("district"),
    address: text("address"),
    business: text("business"),
    category: text("category"),
    description: text("description"),
    representatives,
    amount: event.fee,
  });
  if (error) {
    const winner = await findExisting();
    if (winner) return winner.id;
    throw new Error("Database: " + error.message);
  }
  must(await supabase().from("uploads").insert(uploads.map((u) => ({ ...u, registration_id: id }))));
  await addAudit(id, "Vendor", "Application received", "Agreed to WhatsApp updates");
  await notify(id, "received", `${id}:received`);
  return id;
}
