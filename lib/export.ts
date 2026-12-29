import ExcelJS from "exceljs";
import { rename } from "node:fs/promises";
import { transaction } from "./store";
import { summary, total } from "./products";
export async function exportSheet() {
  const db = await transaction((db) =>
    db.revision !== db.exported ? db : null,
  );
  if (!db) return;
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Leads", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.addTable({
    name: "Leads",
    ref: "A1",
    style: { theme: "TableStyleMedium4", showRowStripes: true },
    columns: [
      "Date",
      "Name",
      "Email",
      "Phone",
      "Address",
      "Product",
      "Amount",
      "Payment Status",
      "Payment ID",
    ].map((name) => ({ name, filterButton: true })),
    rows: db.leads.map((l) => [
      new Date(l.date),
      l.name,
      l.email,
      l.phone,
      l.address,
      summary(l),
      total(l),
      l.payment ? "Paid" : "Pending",
      l.payment,
    ]),
  });
  [22, 25, 32, 18, 42, 42, 16, 20, 26].forEach(
    (w, i) => (sheet.getColumn(i + 1).width = w),
  );
  sheet.getColumn(1).numFmt = "yyyy-mm-dd hh:mm";
  sheet.getColumn(7).numFmt = '"₹"#,##0';
  await book.xlsx.writeFile("data/leads.tmp.xlsx");
  await rename("data/leads.tmp.xlsx", "data/leads.xlsx");
  await transaction((d) => {
    d.exported = db.revision;
  });
}
