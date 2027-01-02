import { COLUMNS, getRegistration, must, supabase } from "./db";

export async function details(id: string) {
  const db = supabase();
  const list = async (table: string, columns: string) =>
    must(await db.from(table).select(columns).eq("registration_id", id));
  const [registration, files, payments, notifications, audit] =
    await Promise.all([
      getRegistration(id),
      list("uploads", "id,name,kind"),
      list("payments", "id,status,amount,updated"),
      list("notifications", "kind,message,status,attempts"),
      list("audit", "created,actor,action,reason"),
    ]);
  return { registration, files, payments, notifications, audit };
}

export async function search(params: URLSearchParams): Promise<any[]> {
  let query = supabase()
    .from("registrations")
    .select(COLUMNS)
    .order("created", { ascending: false });
  // Remove characters that have a special meaning in a Supabase filter.
  const q = (params.get("q") || "").replace(/[,()%*\\"]/g, "").trim();
  if (q)
    query = query.or(`name.ilike.%${q}%,mobile.ilike.%${q}%,id.ilike.%${q}%`);
  for (const [param, column] of [
    ["state", "state"],
    ["category", "category"],
    ["payment", "payment_status"],
  ]) {
    const value = params.get(param);
    if (value) query = query.eq(column, value);
  }
  return must(await query)!;
}

export function toCsv(rows: any[]) {
  const columns = COLUMNS.split(",");
  const cell = (value: unknown) => {
    let text = String(value ?? "");
    if (/^[=+@-]/.test(text)) text = "'" + text; // stops Excel running it as a formula
    return `"${text.replaceAll('"', '""')}"`;
  };
  const lines = rows.map((row) =>
    columns.map((c) => cell(c === "amount" ? row[c] / 100 : row[c])).join(","),
  );
  return (
    "\ufeff" +
    [
      columns.map((c) => (c === "amount" ? "amount_inr" : c)).join(","),
      ...lines,
    ].join("\r\n")
  );
}
