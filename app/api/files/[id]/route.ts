import { isAdmin } from "@/lib/auth";
import { privateLink } from "@/lib/storage";
import { supabase } from "@/lib/db";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isAdmin(req)) return new Response("Please sign in.", { status: 401 });
  const { id } = await params;
  const { data } = await supabase().from("uploads").select("public_id").eq("id", id).maybeSingle();
  if (!data) return new Response("File not found", { status: 404 });
  return Response.redirect(await privateLink(data.public_id));
}
