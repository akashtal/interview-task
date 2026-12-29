import { readFile } from "node:fs/promises";
import { equal } from "@/lib/pay";
export async function GET(req: Request) {
  const password = process.env.EXCEL_PASSWORD;
  if (
    !password ||
    !equal(
      "Basic " + Buffer.from("admin:" + password).toString("base64"),
      req.headers.get("authorization") || "",
    )
  )
    return new Response(null, {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Leads"' },
    });
  try {
    return new Response(new Uint8Array(await readFile("data/leads.xlsx")), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'attachment; filename="leads.xlsx"',
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  } catch {
    return new Response("No export available yet", { status: 404 });
  }
}
