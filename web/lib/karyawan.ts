import type { Peran } from "./peran";

/* ==========================================================================
   KARYAWAN (D-259) — pengelompokan & kelengkapan profil. Murni, tanpa database.
   ========================================================================== */

/** Bagian kerja per peran — dipakai halaman Tim & profil karyawan. */
export const BAGIAN: Record<Peran, string> = {
  admin: "Kantor",
  owner: "Kantor",
  direksi: "Kantor",
  finance: "Kantor",
  sales: "Kantor",
  bizdev: "Kantor",
  cost: "Kantor",
  kepala_dapur: "Dapur",
  dapur: "Dapur",
  captain: "Event",
  field: "Event",
  driver: "Pengantaran",
  gudang: "Gudang",
};
export const DAFTAR_BAGIAN = ["Kantor", "Dapur", "Event", "Pengantaran", "Gudang"];

export const STATUS_KERJA = [
  { nilai: "tetap", label: "Karyawan tetap" },
  { nilai: "freelance", label: "Freelance" },
] as const;

export type ProfilRingkas = {
  nik: string | null;
  join_date: Date | null;
  phone: string | null;
  emergency_phone: string | null;
  bank_account: string | null;
};

/**
 * Isian penting yang belum ada — tampil sebagai "Perlu dilengkapi" (exception-based: yang lengkap diam saja).
 * Lahir dibaca dari daftar Ulang Tahun (satu sumber).
 */
export function kurangLengkap(p: ProfilRingkas | null, adaUlangTahun: boolean): string[] {
  const kurang: string[] = [];
  if (!p?.nik) kurang.push("NIK");
  if (!p?.join_date) kurang.push("Tanggal masuk");
  if (!p?.phone) kurang.push("No. HP");
  if (!adaUlangTahun) kurang.push("Tanggal lahir");
  if (!p?.emergency_phone) kurang.push("Kontak darurat");
  return kurang;
}

/** Tanggal kolom DATE Prisma → "YYYY-MM-DD" (disimpan tengah malam UTC). */
export const teksTanggal = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
export const keTanggalDb = (t: string) => new Date(`${t}T00:00:00Z`);
