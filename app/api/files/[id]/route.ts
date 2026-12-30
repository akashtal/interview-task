import { admin, db } from "@/lib/event-db";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!admin(req)) return new Response("Please sign in.", { status: 401 });
  const { id } = await params;
  const file = db()
    .prepare("SELECT name,mime,bytes FROM uploads WHERE id=?")
    .get(id);
  if (!file) return new Response("File not found", { status: 404 });
  return new Response(new Uint8Array(file.bytes as Uint8Array), {
    headers: {
      "Content-Type": String(file.mime),
      "Content-Disposition": `attachment; filename="${String(file.name).replaceAll('"', "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
