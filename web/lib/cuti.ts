import "server-only";

import { type Aturan, type CatatanCuti, hariCuti, type JenisCuti, type Libur, type PesertaCuti, saldoCuti, type StatusCuti, uraiHariKerja } from "./hitung/cuti";
import { bacaIzin } from "./izin";
import { keTanggalDb, teksTanggal } from "./karyawan";
import { bolehBuka } from "./navigasi";
import type { Peran } from "./peran";
import { AWALAN_AKUN_UJI, prisma } from "./prisma";

/* ==========================================================================
   CUTI — pembacaan database (D-259). Rumusnya di lib/hitung/cuti.ts.
   ========================================================================== */

/**
 * Saringan pemilik cuti: akun aktif dan bukan akun uji Claude. lib/prisma hanya menyaring kueri users langsung,
 * sedangkan cuti membaca users lewat relasi — jadi disaring di sini, satu tempat untuk semua kueri cuti.
 */
export const ORANG_ASLI = { is_active: true, NOT: { username: { startsWith: AWALAN_AKUN_UJI } } };

export async function aturanCuti(): Promise<Aturan> {
  const p = await prisma.leave_policy.findUnique({ where: { id: 1 } });
  return {
    jatahBawaan: p ? Number(p.default_entitlement) : 12,
    bawaMaks: p ? Number(p.carry_max) : 3,
    bawaSampai: p?.carry_until ?? "03-31",
    minimalPengajuan: p?.min_notice_days ?? 3,
  };
}

/** Semua tanggal merah & cuti bersama (tabel kecil, ±25 baris/tahun). */
export async function semuaLibur(): Promise<Libur[]> {
  const baris = await prisma.holidays.findMany({ orderBy: { date: "asc" } });
  return baris.map((l) => ({ tanggal: teksTanggal(l.date)!, nama: l.name, jenis: l.kind as Libur["jenis"], potong: l.cuts_leave }));
}

export type ProfilCuti = {
  user_id: bigint;
  work_days: string;
  join_date: Date | null;
  leave_entitlement: { toString(): string } | null;
};

export const pesertaDari = (p: ProfilCuti): PesertaCuti => ({
  tanggalMasuk: teksTanggal(p.join_date),
  hariKerja: uraiHariKerja(p.work_days),
  jatah: p.leave_entitlement === null ? null : Number(p.leave_entitlement),
});

type BarisCuti = { start_date: Date; end_date: Date; type: string; status: string; days: { toString(): string } };
export const catatanDari = (c: BarisCuti): CatatanCuti => ({
  mulai: teksTanggal(c.start_date)!,
  selesai: teksTanggal(c.end_date)!,
  jenis: c.type as JenisCuti,
  status: c.status as StatusCuti,
  hari: Number(c.days),
});

/** Saldo semua peserta cuti (atau satu orang) di tahun tertentu. */
export async function saldoPeserta(tahun: number, hariIni: string, userId?: bigint) {
  const [aturan, libur, profil] = await Promise.all([
    aturanCuti(),
    semuaLibur(),
    prisma.employee_profiles.findMany({
      where: { leave_enabled: true, ...(userId ? {} : { users: ORANG_ASLI }), ...(userId ? { user_id: userId } : {}) },
      include: { users: { select: { id: true, name: true, username: true, avatar: true, gender: true, role: true } } },
    }),
  ]);
  const ids = profil.map((p) => p.user_id);
  const [catatan, penyesuaian] = await Promise.all([
    prisma.leave_requests.findMany({ where: { user_id: { in: ids }, status: { in: ["menunggu", "disetujui"] } }, select: { user_id: true, start_date: true, end_date: true, type: true, status: true, days: true } }),
    prisma.leave_adjustments.findMany({ where: { user_id: { in: ids } }, select: { user_id: true, year: true, days: true } }),
  ]);
  return {
    aturan,
    libur,
    daftar: profil
      .map((p) => ({
        profil: p,
        peserta: pesertaDari(p),
        saldo: saldoCuti(
          pesertaDari(p),
          catatan.filter((c) => c.user_id === p.user_id).map(catatanDari),
          penyesuaian.filter((a) => a.user_id === p.user_id).map((a) => ({ tahun: a.year, hari: Number(a.days) })),
          libur,
          aturan,
          tahun,
          hariIni,
        ),
      }))
      .sort((a, b) => a.profil.users.name.localeCompare(b.profil.users.name)),
  };
}

/** Siapa yang tidak masuk (cuti/izin disetujui) pada tanggal-tanggal tertentu — hanya nama & jenis, tanpa alasan. */
export async function tidakMasukPada(dari: string, sampai: string) {
  const baris = await prisma.leave_requests.findMany({
    where: { status: "disetujui", start_date: { lte: keTanggalDb(sampai) }, end_date: { gte: keTanggalDb(dari) }, users: ORANG_ASLI },
    orderBy: { start_date: "asc" },
    select: { id: true, user_id: true, type: true, start_date: true, end_date: true, half_day: true, users: { select: { name: true, employee_profiles: { select: { work_days: true, nickname: true } } } } },
  });
  const libur = await semuaLibur();
  return baris
    .map((b) => {
      const hariKerja = uraiHariKerja(b.users.employee_profiles?.work_days);
      // Hanya tanggal kerja orang itu (cuti Jumat–Senin tidak membuatnya "tidak masuk" di hari Minggu).
      const tanggal = hariCuti(teksTanggal(b.start_date)!, teksTanggal(b.end_date)!, hariKerja, libur).tanggal.filter((t) => t >= dari && t <= sampai);
      return { id: b.id, userId: b.user_id, nama: b.users.employee_profiles?.nickname || b.users.name, jenis: b.type as JenisCuti, setengah: b.half_day, tanggal, sampai: teksTanggal(b.end_date)! };
    })
    .filter((b) => b.tanggal.length);
}

/** Orang yang boleh menyetujui: yang boleh membuka menu Cuti (admin & owner selalu), selain pemohon sendiri. */
export async function penyetujuCuti(kecuali?: bigint): Promise<bigint[]> {
  const [akun, izin] = await Promise.all([prisma.users.findMany({ where: { is_active: true }, select: { id: true, role: true } }), bacaIzin()]);
  return akun.filter((a) => bolehBuka(a.role as Peran, "cuti", izin) && a.id !== kecuali).map((a) => a.id);
}
