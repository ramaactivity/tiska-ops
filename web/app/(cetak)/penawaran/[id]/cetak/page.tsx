import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DokumenCetak } from "@/components/dokumen-cetak";
import { TandaTerkirim } from "@/components/tanda-terkirim";
import { isiDokumenPenawaran } from "@/lib/isi-dokumen";
import { prisma } from "@/lib/prisma";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";
import { namaBerkasCetak, nomorRevisi } from "@/lib/nomor-tiska";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/penawaran/[id]/cetak">): Promise<Metadata> {
  const { id } = await params;
  // Judul tab saja. Halamannya sendiri yang menyaring; kalau dokumennya
  // bukan miliknya, yang terbuka tetap halaman "tidak ditemukan".
  const p = await prisma.quotations.findUnique({
    where: { id: BigInt(id) },
    select: { quotation_number: true },
  });
  return { title: { absolute: p ? namaBerkasCetak(p.quotation_number) : "Quotation" } };
}

export default async function CetakPenawaran({ params }: PageProps<"/penawaran/[id]/cetak">) {
  const sesi = await wajibIzin("penawaran");
  const { id } = await params;

  // Dibaca lewat satu pintu yang sama dengan unduhan Excel-nya, supaya
  // kertas dan berkasnya tidak pernah berbeda isi. Lihat lib/isi-dokumen.ts.
  const isi = await isiDokumenPenawaran(id, hanyaMiliknya(sesi));
  if (!isi) notFound();
  const p = await prisma.quotations.findUniqueOrThrow({ where: { id: BigInt(id) }, select: { status: true, revision: true, quotation_number: true } });

  return (
    <>
      <DokumenCetak isi={isi} />
      {/* Draft → bisa ditandai; terkirim → kabar revisi (D-042: mengubah quotation terkirim = -R berikutnya). */}
      <TandaTerkirim
        jenis="quotation"
        id={id}
        terkirim={p.status === "sent" ? "Berstatus terkirim" : null}
        bisaDitandai={p.status === "draft"}
        revisiBerikut={nomorRevisi(p.quotation_number, p.revision + 1)}
      />
    </>
  );
}
