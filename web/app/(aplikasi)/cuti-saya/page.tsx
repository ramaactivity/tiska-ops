import { CalendarHeart } from "lucide-react";
import type { Metadata } from "next";

import { Halaman, KeadaanKosong, KepalaHalaman } from "@/components/halaman";
import { DialogCuti } from "@/app/(aplikasi)/cuti/dialog-cuti";
import { dataDialog, ItemCatatan, RingkasSaldo } from "@/app/(aplikasi)/cuti/komponen-cuti";
import { penyetujuCuti } from "@/lib/cuti";
import { gabungNama, labelHariKerja, labelTanggalPanjang } from "@/lib/hitung/cuti";
import { hariIniWib } from "@/lib/kalender";
import { prisma } from "@/lib/prisma";
import { wajibSesi } from "@/lib/rbac";

export const metadata: Metadata = { title: "Cuti saya" };
export const dynamic = "force-dynamic";

/* Cuti saya (D-259): saldo pribadi + ajukan + riwayat. Terbuka untuk siapa pun yang ikut jatah cuti (menu akun),
   tanpa izin menu — setiap orang hanya melihat miliknya sendiri. */
export default async function HalamanCutiSaya() {
  const sesi = await wajibSesi();
  const id = BigInt(sesi.id);
  const hariIni = hariIniWib();
  const profil = await prisma.employee_profiles.findUnique({ where: { user_id: id }, select: { leave_enabled: true } });

  if (!profil?.leave_enabled)
    return (
      <Halaman>
        <KepalaHalaman ikon={CalendarHeart} judul="Cuti saya" />
        <div className="kartu">
          <KeadaanKosong judul="Jatah cuti belum aktif untuk akun ini" keterangan="Saat ini fitur cuti berlaku untuk karyawan kantor. Tanyakan ke Mas Reza kalau seharusnya Anda ikut." />
        </div>
      </Halaman>
    );

  const [form, riwayat, penyetuju] = await Promise.all([
    dataDialog(hariIni, id),
    prisma.leave_requests.findMany({ where: { user_id: id }, orderBy: { start_date: "desc" }, take: 50 }),
    penyetujuCuti(id).then((ids) => prisma.users.findMany({ where: { id: { in: ids }, role: { not: "owner" } }, select: { name: true }, orderBy: { name: "asc" } })),
  ]);
  const saya = form.peserta[0];
  const saldo = saya?.saldo[Number(hariIni.slice(0, 4))];
  const tahunDepan = saya?.saldo[Number(hariIni.slice(0, 4)) + 1];

  return (
    <Halaman>
      <KepalaHalaman
        ikon={CalendarHeart}
        judul="Cuti saya"
        keterangan={`Hari kerja Anda ${saya ? labelHariKerja(saya.hariKerja) : "—"}. Pengajuan diputuskan ${penyetuju.length ? gabungNama(penyetuju.map((p) => p.name)) : "penyetuju"}, kabarnya masuk ke HP.`}
        aksi={<DialogCuti peserta={form.peserta} libur={form.libur} aturan={form.aturan} lain={form.cutiLain} hariIni={hariIni} untuk={sesi.id} pengelola={false} />}
      />

      {saldo ? (
        <section className="mb-6 kartu p-5 sm:p-6">
          <RingkasSaldo saldo={saldo} besar />
          {saya.berhak && saya.berhak > hariIni ? <p className="mt-3 text-sm text-muted-foreground">Berhak cuti tahunan mulai {labelTanggalPanjang(saya.berhak)} (genap 12 bulan bekerja).</p> : null}
          {tahunDepan && hariIni.slice(5) >= "10-01" ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Perkiraan {tahunDepan.tahun}: jatah {tahunDepan.jatah} hari{tahunDepan.bawaan ? ` + sisa dibawa ${String(tahunDepan.bawaan).replace(".", ",")} hari (habis ${labelTanggalPanjang(tahunDepan.bawaSampai)})` : ""}.
            </p>
          ) : null}
        </section>
      ) : null}

      <h2 className="pb-3 text-lg font-semibold text-primary-strong">Riwayat</h2>
      {riwayat.length ? (
        <ul className="overflow-hidden kartu">
          {riwayat.map((c) => (
            <ItemCatatan key={c.id.toString()} c={c} bolehBatal="pemohon" hariIni={hariIni} />
          ))}
        </ul>
      ) : (
        <div className="kartu">
          <KeadaanKosong judul="Belum pernah mengajukan cuti" keterangan="Tekan Ajukan cuti, pilih tanggalnya, dan lihat berapa hari yang terpotong sebelum dikirim." />
        </div>
      )}
    </Halaman>
  );
}
