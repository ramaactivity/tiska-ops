import "server-only";

import { syaratInvoiceEvent } from "./hitung/event";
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
