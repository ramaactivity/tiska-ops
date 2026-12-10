/**
 * D-261: invoice = sumber event. Merapikan sekali invoice yang tanggal acaranya hari ini atau sesudahnya:
 * event dibuat bila belum ada, event yang tertinggal dari invoice diperbarui ("UPDATE ke-n").
 * Memakai fungsi yang sama dengan simpan invoice (lib/event.ts sinkronEventInvoice).
 *
 *   npx tsx --conditions=react-server scripts/sinkron-event-invoice.mts            # DRY-RUN
 *   npx tsx --conditions=react-server scripts/sinkron-event-invoice.mts --apply    # tulis (per invoice)
 *
 * Tercatat atas nama akun `rama`.
 */
import "dotenv/config";

import { isiPesananEvent, itemDariDb, sinkronEventInvoice, sumberEvent } from "../lib/event";
import { ringkasPerubahan } from "../lib/hitung/event";
import { hariIniWib } from "../lib/kalender";
import { prisma } from "../lib/prisma";

const apply = process.argv.includes("--apply");
const hariIni = new Date(`${hariIniWib()}T00:00:00Z`);
const oleh = (await prisma.users.findUniqueOrThrow({ where: { username: "rama" }, select: { id: true } })).id;

const invoices = await prisma.invoices.findMany({
  where: {
    status: { not: "cancelled" },
    OR: [{ event_date: { gte: hariIni } }, { invoice_event_dates: { some: { event_date: { gte: hariIni } } } }],
  },
  orderBy: { id: "asc" },
  select: { id: true, invoice_number: true, quotation_id: true, customers: { select: { name: true } } },
});

const hitung: Record<string, number> = {};
for (const t of invoices) {
  let hasil: string;
  if (apply) {
    hasil = await sinkronEventInvoice(t.id, oleh);
  } else {
    const e = await prisma.events.findFirst({
      where: { OR: [{ invoice_id: t.id }, ...(t.quotation_id !== null ? [{ quotation_id: t.quotation_id }] : [])] },
      select: { id: true, quotation_id: true, invoice_id: true, status: true, event_items: { orderBy: { sort: "asc" } } },
    });
    if (!e) hasil = "dibuat";
    else if (e.status === "selesai" || e.status === "batal") hasil = "dilewati";
    else {
      const ringkas = ringkasPerubahan(itemDariDb(e.event_items), (await isiPesananEvent(sumberEvent(e))).items);
      hasil = ringkas.length ? `diperbarui (${ringkas.length} perubahan)` : "sama";
    }
  }
  hitung[hasil.split(" ")[0]] = (hitung[hasil.split(" ")[0]] ?? 0) + 1;
  if (hasil !== "sama") console.log(`${t.invoice_number.padEnd(18)} ${t.customers.name.slice(0, 30).padEnd(30)} → ${hasil}`);
}
console.log(apply ? "APPLY selesai:" : "DRY-RUN:", invoices.length, "invoice", hitung);
await prisma.$disconnect();
