import "server-only";

import type { Sesi } from "./auth";
import { labelTanggal } from "./kalender";
import { prisma } from "./prisma";
import { hanyaMiliknya } from "./rbac";

/**
 * Quotation yang sudah disetujui customer tapi belum dijadikan invoice — satu
 * sumber untuk tombol "Buat invoice", sapaan di form invoice, dan tab
 * "Belum di-invoice" di daftar quotation (audit Transaksi K2/K7).
 */
export async function quotationSiapInvoice(sesi: Sesi, idPelanggan?: string) {
  const baris = await prisma.quotations.findMany({
    where: {
      ...hanyaMiliknya(sesi),
      status: "approved",
      invoices: { none: {} },
      ...(idPelanggan && /^\d+$/.test(idPelanggan) ? { customer_id: BigInt(idPelanggan) } : {}),
    },
    orderBy: [{ event_date: "asc" }, { id: "asc" }],
    select: { id: true, quotation_number: true, customer_id: true, event_type: true, event_date: true, customers: { select: { name: true } } },
  });
  return baris.map((q) => ({
    id: q.id.toString(),
    nomor: q.quotation_number,
    idPelanggan: q.customer_id.toString(),
    pelanggan: q.customers.name,
    acara: [q.event_type, q.event_date ? labelTanggal(q.event_date.toISOString().slice(0, 10)) : null].filter(Boolean).join(" · ") || "tanpa tanggal acara",
  }));
}
