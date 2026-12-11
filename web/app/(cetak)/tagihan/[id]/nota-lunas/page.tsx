import type { Metadata } from "next";
import Link from "@/components/ui/intent-link";
import { notFound } from "next/navigation";

import { DokumenCetak } from "@/components/dokumen-cetak";
import { isiDokumenTagihan } from "@/lib/isi-dokumen";
import { namaBerkasCetak, nomorNotaLunas } from "@/lib/nomor-tiska";
import { prisma } from "@/lib/prisma";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/tagihan/[id]/nota-lunas">): Promise<Metadata> {
  const { id } = await params;
  const t = await prisma.invoices.findUnique({ where: { id: BigInt(id) }, select: { invoice_number: true } });
  return { title: { absolute: t ? namaBerkasCetak(nomorNotaLunas(t.invoice_number)) : "Nota Lunas" } };
}

/**
 * Nota Lunas (D-257, pola Tetra Ops): satu per invoice, terbuka setelah lunas, nomor tetap
 * (turunan nomor invoice). Isinya invoice yang sama — satu pintu `isiDokumenTagihan` — dengan
 * tanggal lunas = payment terakhir, tanpa S&K, rekening, dan kolom persetujuan klien.
 */
export default async function CetakNotaLunas({ params }: PageProps<"/tagihan/[id]/nota-lunas">) {
  const sesi = await wajibIzin("tagihan");
  const { id } = await params;
  const isi = await isiDokumenTagihan(id, hanyaMiliknya(sesi));
  if (!isi) notFound();
  const t = await prisma.invoices.findUniqueOrThrow({ where: { id: BigInt(id) }, select: { status: true } });
  const terakhir = isi.pembayaran?.reduce<Date | null>((a, p) => (a === null || p.tanggal > a ? p.tanggal : a), null) ?? null;

  if (t.status !== "paid" || !terakhir)
    return (
      <div className="mx-auto mt-16 max-w-md rounded-2xl border bg-card p-6 text-center">
        <p className="font-semibold">Nota Lunas terbuka setelah invoice lunas</p>
        <p className="mt-1 text-sm text-muted-foreground">{isi.nomor} masih punya sisa tagihan.</p>
        <Link href={`/tagihan/${id}`} className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
          Kembali ke invoice
        </Link>
      </div>
    );

  return (
    <DokumenCetak
      isi={{
        ...isi,
        judul: "Nota Lunas",
        labelNomor: "No. Nota",
        nomor: nomorNotaLunas(isi.nomor),
        revisi: 0,
        tanggal: terakhir,
        labelTanggalKedua: "Tanggal Invoice",
        tanggalKedua: isi.tanggal,
        labelReferensi: "Referensi Invoice",
        referensiPo: isi.referensiPo ? `${isi.nomor} · PO ${isi.referensiPo}` : isi.nomor,
        syarat: null,
      }}
    />
  );
}
