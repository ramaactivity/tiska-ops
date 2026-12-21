import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DokumenPoGabungan } from "@/components/dokumen-po-gabungan";
import { tanggalGrup } from "@/lib/pesan-grup";
import { pesananDapur } from "@/lib/pesanan-dapur";
import { wajibIzin } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

export async function generateMetadata({ params }: PageProps<"/pesan-grup/po/[tanggal]">): Promise<Metadata> {
  const { tanggal } = await params;
  return { title: { absolute: `PO-Kitchen-Gabungan-${TANGGAL.test(tanggal) ? tanggal : "tanggal"}` } };
}

/* PO to Kitchen gabungan satu tanggal (docs/28 M4): dilampirkan Pesan Grup ke pesan Jadwal Persiapan. Tanpa harga. */
export default async function PoGabungan({ params }: PageProps<"/pesan-grup/po/[tanggal]">) {
  await wajibIzin("pesan-grup");
  const { tanggal } = await params;
  if (!TANGGAL.test(tanggal)) notFound();
  const pesanan = (await pesananDapur(tanggal, null)).toSorted((a, b) => (a.jam ?? "99").localeCompare(b.jam ?? "99"));
  return <DokumenPoGabungan judulTanggal={tanggalGrup(tanggal)} pesanan={pesanan} />;
}
