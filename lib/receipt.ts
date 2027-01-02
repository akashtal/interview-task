import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { event } from "./event-config";

export async function paymentReceipt(r: any) {
  if (r.payment_status !== "Paid" || !r.payment_id) throw new Error("Receipt requires verified payment");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage();
  page.setSize(595, 842);
  let y = 780;
  const line = (value: string, heading = false) => {
    // Standard PDF fonts use WinAnsi. Keep unsupported characters visible as placeholders.
    const safe = Array.from(value).map(c => { try { font.encodeText(c); return c; } catch { return "?"; } }).join("");
    for (const part of safe.match(/.{1,75}/g) || [""]) {
      page.drawText(part, { x: 48, y, size: heading ? 20 : 11, font: heading ? bold : font, color: rgb(.12,.18,.24) });
      y -= heading ? 38 : 22;
    }
  };
  line("MAZEL | Payment receipt", true);
  line(event.host); line(event.name); line("");
  line(`Receipt / Registration ID: ${r.id}`);
  line(`Business: ${r.business}`); line(`Registered by: ${r.name}`);
  line(`Amount paid: INR ${(r.amount / 100).toFixed(2)}`);
  line(`Payment reference: ${r.payment_id}`);
  line(`Payment date: ${r.paid_at ? new Date(r.paid_at).toISOString() : "Recorded by payment provider"}`);
  line("Payment status: Paid"); line("");
  line("This acknowledges payment received for event registration.");
  line("This payment receipt is not a GST tax invoice.");
  return Buffer.from(await pdf.save());
}
