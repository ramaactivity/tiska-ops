import "server-only";

import { labelRekening } from "@/lib/hitung/penagihan";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/uang";

import type { PilihanPelanggan } from "./form-pembayaran";

/**
 * Bahan form payment (baru & ubah). Customer berpiutang di atas dengan keterangan "2 invoice · sisa Rp…" (audit P9)
 * — dulu semua customer tampil sama, utangnya baru ketahuan sesudah dipilih. Rekening perusahaan jadi pilihan
 * Bank/kas (audit P3).
 */
export async function dataFormPembayaran(): Promise<{ pelanggan: PilihanPelanggan[]; rekening: string[] }> {
  const [customers, piutang, perusahaan] = await Promise.all([
    prisma.customers.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, customer_code: true, pic_name: true } }),
    prisma.invoices.groupBy({
      by: ["customer_id"],
      where: { status: { in: ["unpaid", "partial", "overdue"] } },
      _count: true,
      _sum: { grand_total: true, paid_amount: true },
    }),
    prisma.company_settings.findUnique({ where: { id: BigInt(1) }, select: { bank_name: true, bank_account_number: true } }),
  ]);
  const peta = new Map(piutang.map((p) => [p.customer_id.toString(), p]));
  const pelanggan = customers.map((c) => {
    const p = peta.get(c.id.toString());
    const sisa = p ? Number(p._sum.grand_total ?? 0) - Number(p._sum.paid_amount ?? 0) : 0;
    return {
      id: c.id.toString(),
      nama: c.name,
      kode: c.customer_code,
      pic: c.pic_name,
      sub: p && sisa > 0 ? `${p._count} invoice · sisa ${rupiah(sisa)}` : undefined,
    };
  });
  const rekening = labelRekening(perusahaan?.bank_name, perusahaan?.bank_account_number);
  // Stabil: yang berpiutang dulu (urut nama), lalu sisanya.
  return { pelanggan: [...pelanggan.filter((p) => p.sub), ...pelanggan.filter((p) => !p.sub)], rekening: rekening ? [rekening] : [] };
}
