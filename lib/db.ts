import { createClient } from "@supabase/supabase-js";

export const supabase = () => {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key) {
    throw new Error("Database: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.");
  }

  try {
    return createClient(url, key, {
      auth: { persistSession: false },
    });
  } catch {
    throw new Error("Database: Supabase URL or service-role key is invalid.");
  }
};

// Supabase returns errors instead of throwing them. This makes them throw.
export function must<T>({
  data,
  error,
}: {
  data: T;
  error: { message: string } | null;
}) {
  if (error) throw new Error("Database: " + error.message);
  return data;
}

// Never select token_hash or submission_key for the browser.
export const COLUMNS =
  "id,created,name,mobile,whatsapp,email,state,district,address,business,category,description,representatives,status,payment_status,amount,order_id,payment_id,paid_at";

export async function getRegistration(id: string): Promise<any> {
  return must(
    await supabase()
      .from("registrations")
      .select(COLUMNS)
      .eq("id", id)
      .maybeSingle(),
  );
}

export async function addAudit(
  registration_id: string,
  actor: string,
  action: string,
  reason: string,
) {
  must(
    await supabase()
      .from("audit")
      .insert({ registration_id, actor, action, reason }),
  );
}
