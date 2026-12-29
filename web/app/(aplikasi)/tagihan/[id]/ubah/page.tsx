import { ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { FormDokumen, SlotAksiDokumen } from "@/components/form-dokumen";
import { Halaman, KepalaHalaman } from "@/components/halaman";
import { bacaPengaturanBisnis } from "@/lib/pengaturan";
import { kopPratinjau } from "@/lib/isi-dokumen";
import { pilihanAlat, pilihanMenu, pilihanPaket, pilihanSyarat, riwayatHargaBaris } from "@/lib/pilihan-builder";
import { syaratUntukInvoice } from "@/lib/syarat";
import { prisma } from "@/lib/prisma";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";
import { penandatanganAktif } from "@/lib/penandatangan";

import { isiAwalTagihan, ISTILAH_TAGIHAN, pilihanForm, SERTA_FORM_TAGIHAN } from "../../data";
import { simpanTagihan } from "../../simpan";

export const metadata: Metadata = { title: "Ubah invoice" };
export const dynamic = "force-dynamic";

export default async function HalamanUbahTagihan({ params }: PageProps<"/tagihan/[id]/ubah">) {
  const sesi = await wajibIzin("tagihan");

  const { id } = await params;

  const [tagihan, { pelanggan, saran }] = await Promise.all([
    prisma.invoices.findFirst({
      where: { id: BigInt(id), ...hanyaMiliknya(sesi) },
      include: SERTA_FORM_TAGIHAN,
    }),
    pilihanForm(),
  ]);

  if (!tagihan) notFound();

  // Mengubah rincian tagihan yang sudah dibayar akan membuat catatan
  // pembayaran tidak lagi cocok dengan nilainya.
  if (tagihan.status === "cancelled") {
    redirect(`/tagihan/${id}`);
  }

  const [penandatangan, bisnis, kop, paket, menu, hargaJual, alat, syarat, quo, pengaturan] = await Promise.all([
    penandatanganAktif(),
    bacaPengaturanBisnis(),
    kopPratinjau("Invoice", tagihan.invoice_number),
    pilihanPaket(),
    pilihanMenu(),
    riwayatHargaBaris(),
    pilihanAlat(),
    pilihanSyarat(),
    // S&K quotation asal = sumber versi lengkap (D-284).
    tagihan.quotation_id ? prisma.quotations.findUnique({ where: { id: tagihan.quotation_id }, select: { payment_terms: true } }) : null,
    prisma.company_settings.findUnique({ where: { id: BigInt(1) }, select: { payment_terms_default: true, quotation_terms_default: true } }),
  ]);
  const syaratQuo = quo?.payment_terms?.trim() || null;

  return (
    <Halaman>
      <KepalaHalaman
        ikon={ReceiptText}
        judul={`Ubah ${tagihan.invoice_number}`}
        keterangan={
          // Sudah beredar (D-255): menyimpan = revisi, nomor tetap.
          tagihan.status === "paid"
            ? `Invoice ini sudah lunas. Tambahan porsi/biaya sebaiknya lewat "Tagihan tambahan" (invoice baru) supaya invoice & nota lunas yang dipegang customer tidak berubah. Menyimpan di sini menjadi Revisi ${tagihan.revision + 1}.`
            : tagihan.sent_at || Number(tagihan.paid_amount) > 0
            ? `Invoice ini sudah ${tagihan.sent_at ? "dikirim ke customer" : "dibayar sebagian"} — menyimpan perubahan menjadi Revisi ${tagihan.revision + 1} (nomor tetap). Kirim ulang sesudahnya.`
            : "Nomor invoice tidak berubah setelah disimpan ulang."
        }
        aksi={<SlotAksiDokumen />}
      />

      <FormDokumen
        pemakai={sesi.id}
        kop={kop}
        paket={paket}
        menu={menu}
        hargaJual={hargaJual}
        alat={alat}
        pakaiReferensiPo
        hariPelunasan={bisnis.termin.pelunasan_hari_sebelum_acara}
        aksi={simpanTagihan}
        istilah={ISTILAH_TAGIHAN}
        pelanggan={pelanggan}
        saran={saran}
        penandatangan={penandatangan}
        isiAwal={isiAwalTagihan(tagihan, bisnis.ppn_pct, penandatangan[0]?.id)}
        syarat={syarat}
        syaratInvoice={syaratUntukInvoice(syaratQuo, pengaturan?.quotation_terms_default ?? null, pengaturan?.payment_terms_default ?? null)}
      />
    </Halaman>
  );
}
