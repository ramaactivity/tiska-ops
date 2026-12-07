import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DokumenCetak } from "@/components/dokumen-cetak";
import { TandaTerkirim } from "@/components/tanda-terkirim";
import { hariWib, labelTanggal } from "@/lib/kalender";
import { isiDokumenTagihan } from "@/lib/isi-dokumen";
import { prisma } from "@/lib/prisma";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";
import { namaBerkasCetak } from "@/lib/nomor-tiska";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/tagihan/[id]/cetak">): Promise<Metadata> {
  const { id } = await params;
  // Judul tab saja. Halamannya sendiri yang menyaring; kalau dokumennya
  // bukan miliknya, yang terbuka tetap halaman "tidak ditemukan".
  const t = await prisma.invoices.findUnique({
    where: { id: BigInt(id) },
    select: { invoice_number: true },
  });
  return { title: { absolute: t ? namaBerkasCetak(t.invoice_number) : "Invoice" } };
}

export default async function CetakTagihan({ params }: PageProps<"/tagihan/[id]/cetak">) {
  const sesi = await wajibIzin("tagihan");
  const { id } = await params;

  // Dibaca lewat satu pintu yang sama dengan unduhan Excel-nya, supaya
  // kertas dan berkasnya tidak pernah berbeda isi. Lihat lib/isi-dokumen.ts.
  const isi = await isiDokumenTagihan(id, hanyaMiliknya(sesi));
  if (!isi) notFound();
  const t = await prisma.invoices.findUniqueOrThrow({ where: { id: BigInt(id) }, select: { sent_at: true, revision: true, status: true } });

  return (
    <>
      <DokumenCetak isi={isi} />
      <TandaTerkirim
        jenis="invoice"
        id={id}
        terkirim={t.sent_at ? `Ditandai terkirim ${labelTanggal(hariWib(t.sent_at))}` : null}
        bisaDitandai={t.status !== "cancelled"}
        revisiBerikut={`Revisi ${t.revision + 1}`}
      />
    </>
  );
}
