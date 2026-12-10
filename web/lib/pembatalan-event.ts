import "server-only";

import { syaratInvoiceEvent } from "./hitung/event";
import { hitungRefund } from "./hitung/pembatalan-event";
import { hariIniWib } from "./kalender";
import { bacaPengaturanBisnis } from "./pengaturan";
import { prisma } from "./prisma";

/**
 * Uang yang sudah dibayar klien untuk satu event (D-102): invoice dari
 * quotation event itu + invoice yang tertaut langsung, kecuali yang dibatalkan.
 */
export async function dibayarEvent(e: { quotation_id: bigint | null; invoice_id: bigint | null }): Promise<number> {
  const r = await prisma.invoices.aggregate({
    where: { status: { not: "cancelled" }, ...syaratInvoiceEvent(e) },
    _sum: { paid_amount: true },
  });
  return Number(r._sum.paid_amount ?? 0);
}

/**
 * Invoice dibatalkan → event-nya ikut batal (D-262, Rama 10 Des 2026). Hanya bila tidak ada invoice lain
 * yang masih hidup untuk order itu (satu quotation bisa punya beberapa invoice). Invoice hanya bisa
 * dibatalkan tanpa payment, jadi uang yang dibayar untuk event = 0 → tidak ada refund, tidak menunggu
 * Finance (sama dengan "Batalkan event" bernominal 0). Bisa diurungkan dari halaman event.
 */
export async function batalkanEventInvoice(idInvoice: bigint, nomorInvoice: string, alasan: string, oleh: bigint): Promise<boolean> {
  const t = await prisma.invoices.findUniqueOrThrow({ where: { id: idInvoice }, select: { quotation_id: true } });
  const e = await prisma.events.findFirst({
    where: { OR: [{ invoice_id: idInvoice }, ...(t.quotation_id !== null ? [{ quotation_id: t.quotation_id }] : [])] },
    select: { id: true, quotation_id: true, invoice_id: true, status: true, first_date: true },
  });
  if (!e || e.status === "batal" || e.status === "selesai") return false;
  if (await prisma.invoices.count({ where: { status: { not: "cancelled" }, ...syaratInvoiceEvent(e) } })) return false;
  const hariIni = hariIniWib();
  const dibayar = await dibayarEvent(e);
  const h = hitungRefund({ tanggalAcara: e.first_date?.toISOString().slice(0, 10) ?? hariIni, tanggalBatal: hariIni, dibayar, aturan: (await bacaPengaturanBisnis()).pembatalan });
  await prisma.$transaction([
    prisma.event_cancellations.create({
      data: {
        event_id: e.id,
        cancelled_on: new Date(`${hariIni}T00:00:00Z`),
        party: "klien",
        reason: `Invoice ${nomorInvoice} dibatalkan: ${alasan}`.slice(0, 500),
        previous_status: e.status,
        days_before: h.hari,
        paid_amount: dibayar,
        refund_pct: h.pct,
        refund_computed: h.refund,
        refund_amount: h.refund,
        credit_valid_until: new Date(`${h.berlakuSampai}T00:00:00Z`),
        status: h.refund > 0 ? "menunggu" : "deposit",
        created_by: oleh,
      },
    }),
    prisma.events.update({ where: { id: e.id }, data: { status: "batal", updated_at: new Date() } }),
  ]);
  return true;
}
