import { format } from "date-fns";
import { type NextRequest, NextResponse } from "next/server";

import { penggunaAktif } from "@/lib/auth";
import { bacaIzin } from "@/lib/izin";
import { bolehBuka } from "@/lib/navigasi";
import { buatBukuPenjualan } from "@/lib/excel-penjualan";
import { ambilLaporan, ambilRincian, bacaSaring, judulPeriode } from "@/lib/laporan-penjualan";
import { prisma } from "@/lib/prisma";
import { hanyaMiliknya } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/**
 * Mengunduh laporan penjualan sebagai berkas Excel.
 *
 * Bentuk berkasnya disusun di lib/excel-penjualan.ts; di sini hanya hak
 * akses, penyaringan, dan pengambilan datanya.
 *
 * Nilai uang ditulis sebagai ANGKA, bukan teks — supaya bisa dijumlah
 * langsung di Excel oleh siapa pun yang menerimanya.
 */
export async function GET(request: NextRequest) {
  // Dibaca ulang dari database, bukan dari cookie: pengguna yang sudah
  // dinonaktifkan tidak boleh masih bisa mengunduh laporan penjualan.
  const sesi = await penggunaAktif();
  if (!sesi) {
    return NextResponse.json({ pesan: "Silakan masuk lebih dulu." }, { status: 401 });
  }
  // Sama dengan penjaga halamannya (wajibIzin), supaya centang admin
  // berlaku juga untuk unduhannya.
  if (!bolehBuka(sesi.peran, "laporan-penjualan", await bacaIzin())) {
    return NextResponse.json({ pesan: "Anda tidak punya akses." }, { status: 403 });
  }

  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const saring = bacaSaring(params);

  const [{ baris }, rincian, perusahaan] = await Promise.all([
    ambilLaporan(saring, hanyaMiliknya(sesi)),
    ambilRincian(saring, hanyaMiliknya(sesi)),
    prisma.company_settings.findUnique({
      where: { id: BigInt(1) },
      select: { company_name: true, logo_path: true },
    }),
  ]);

  const buku = await buatBukuPenjualan({
    baris,
    rincian,
    periode: judulPeriode(saring),
    perusahaan: {
      nama: perusahaan?.company_name ?? "Perusahaan",
      logo: await ambilLogo(perusahaan?.logo_path ?? null),
    },
    dicetakOleh: sesi.nama,
    rentangAcara: saring.dasar === "acara" ? { dari: saring.dari, sampai: saring.sampai } : undefined,
    // Pengaturan unduhan (popup Excel): bawaannya dibagi per bulan acara.
    bagiLintasBulan: params.lintas !== "utuh",
  });

  const isi = await buku.xlsx.writeBuffer();
  const namaBerkas = `laporan-penjualan-${format(new Date(), "yyyyMMdd-HHmm")}.xlsx`;

  return new NextResponse(isi as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${namaBerkas}"`,
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Mengambil logo untuk ditempel di kop.
 *
 * Gagal mengambilnya TIDAK menggagalkan laporannya. Logo adalah hiasan;
 * angkanya yang dicari orang, dan menolak menerbitkan laporan karena
 * gambarnya tidak terunduh akan menukar sesuatu yang penting dengan sesuatu
 * yang tidak.
 */
async function ambilLogo(tautan: string | null): Promise<ArrayBuffer | null> {
  if (!tautan || !tautan.startsWith("http")) return null;

  try {
    const tanggapan = await fetch(tautan, { cache: "no-store" });
    if (!tanggapan.ok) return null;
    return await tanggapan.arrayBuffer();
  } catch (galat) {
    console.error("Logo gagal diambil untuk laporan Excel", galat);
    return null;
  }
}
