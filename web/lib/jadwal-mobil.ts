/* ==========================================================================
   JADWAL MOBIL — logika murni (D-277, Rama 21 Des 2026: "bisa mengassign,
   menjadwalkan suatu mobil untuk event tertentu, pengantaran, dipakai owner").
   Satu daftar "pemakaian" menggabungkan dua sumber:
   - kloter di tab Tim & kirim (mobil dipilih per orang), dan
   - jadwal yang dibuat di halaman Kendaraan (tabel vehicle_bookings).
   Tanggal = "YYYY-MM-DD", jam = "HH.MM" (lib/kalender rapikanJam).
   ========================================================================== */

import { rapikanJam } from "./kalender";

/** Keperluan jadwal yang dibuat di halaman Kendaraan (kolom purpose). */
export const KEPERLUAN = {
  event: "Event",
  antar: "Antar pesanan",
  owner: "Dipakai owner",
  servis: "Servis / bengkel",
  lainnya: "Lainnya",
} as const;
export type Keperluan = keyof typeof KEPERLUAN;

export type Pemakaian = {
  kunci: string;
  idMobil: string;
  /** "kloter" = dari tab Tim & kirim; selain itu keperluan jadwal manual. */
  jenis: "kloter" | Keperluan;
  dari: string;
  /** Sama dengan `dari` bila sehari. */
  sampai: string;
  jamMulai: string | null;
  jamSelesai: string | null;
  judul: string;
  supir: string | null;
  /** Kloter → tab Tim event; jadwal → buka jadwalnya di halaman Kendaraan. */
  href: string;
  kloter: number | null;
  idEvent: string | null;
  /** Id baris vehicle_bookings; null untuk kloter. */
  idJadwal: string | null;
};

export const padaTanggal = (p: Pemakaian, tanggal: string) => p.dari <= tanggal && tanggal <= p.sampai;

const jam = (t: string | null) => (t ? rapikanJam(t) : null);

/**
 * Dua pemakaian berebut mobil yang sama? Pemakaian untuk event yang sama tidak dihitung bentrok (jadwal "Event X"
 * lalu kloter Event X memakai mobil itu = rencana yang sama). Tanpa jam / lebih dari sehari = dianggap seharian.
 */
export function bentrok(a: Pemakaian, b: Pemakaian): boolean {
  if (a.kunci === b.kunci || a.idMobil !== b.idMobil) return false;
  if (a.idEvent && a.idEvent === b.idEvent) return false;
  if (a.sampai < b.dari || b.sampai < a.dari) return false;
  if (a.dari !== a.sampai || b.dari !== b.sampai) return true;
  const am = jam(a.jamMulai);
  const bm = jam(b.jamMulai);
  if (!am || !bm) return true;
  const as = jam(a.jamSelesai) ?? "24.00";
  const bs = jam(b.jamSelesai) ?? "24.00";
  return am < bs && bm < as;
}

export const cariBentrok = (calon: Pemakaian, semua: Pemakaian[]) => semua.filter((x) => bentrok(calon, x));

/** "08.00–12.00", "08.00", "Seharian", atau "21–23 Des" untuk yang lebih dari sehari. */
export function labelWaktu(p: Pemakaian): string {
  if (p.dari !== p.sampai) {
    const f = (t: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${t}T00:00:00Z`));
    return `${f(p.dari)} – ${f(p.sampai)}`;
  }
  const m = jam(p.jamMulai);
  const s = jam(p.jamSelesai);
  return m ? (s ? `${m}–${s}` : m) : "Seharian";
}

/** Status tiap mobil pada satu tanggal: dipakai ke mana saja (urut jam, seharian di depan), atau kosong. */
export function mobilPadaTanggal<M extends { id: string }>(mobil: M[], pakai: Pemakaian[], tanggal: string) {
  return mobil.map((m) => {
    const tugas = pakai
      .filter((p) => p.idMobil === m.id && padaTanggal(p, tanggal))
      .sort((a, b) => (jam(a.jamMulai) ?? "").localeCompare(jam(b.jamMulai) ?? ""));
    return { ...m, tugas, bentrok: tugas.filter((t) => tugas.some((u) => bentrok(t, u))).map((t) => t.kunci) };
  });
}
