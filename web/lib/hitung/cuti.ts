/* ==========================================================================
   CUTI KARYAWAN (D-259, docs/26-CUTI-KARYAWAN.md) — rumus murni, tanpa database.

   Satu tempat untuk: hari cuti terpotong, jatah per tahun, sisa tahun lalu
   yang dibawa, dan saldo. Halaman Cuti, Cuti saya, profil karyawan, kartu
   Dashboard, dan pengingat pagi memakai fungsi yang sama.

   Memperbaiki rumus Excel "Jatah Cuti TC": hari dihitung inklusif (cuti 1 hari
   = 1, bukan 0), hanya hari kerja orang itu, tanpa tanggal merah; hanya Cuti
   Tahunan yang memotong jatah; jatah diperbarui tiap tahun.

   Tanggal selalu string "YYYY-MM-DD" (kalender WIB), dihitung di UTC supaya
   tidak bergeser oleh zona waktu server.
   ========================================================================== */

export const JENIS_CUTI = ["tahunan", "sakit", "izin_khusus", "melahirkan", "tidak_dibayar"] as const;
export type JenisCuti = (typeof JENIS_CUTI)[number];

export const LABEL_JENIS: Record<JenisCuti, string> = {
  tahunan: "Cuti Tahunan",
  sakit: "Sakit",
  izin_khusus: "Izin Khusus",
  melahirkan: "Cuti Melahirkan",
  tidak_dibayar: "Izin Tidak Dibayar",
};

/** Satu kalimat per jenis, tampil saat memilih. */
export const JELAS_JENIS: Record<JenisCuti, string> = {
  tahunan: "Memotong jatah cuti tahunan.",
  sakit: "Tidak memotong jatah. Lampirkan surat dokter mulai hari kedua.",
  izin_khusus: "Menikah, keluarga meninggal, dan lainnya menurut undang-undang. Tidak memotong jatah.",
  melahirkan: "Paling singkat 3 bulan (UU KIA). Tidak memotong jatah.",
  tidak_dibayar: "Tidak memotong jatah, tapi hari ini tidak dibayar. Finance yang memutuskan.",
};

/** Izin yang tetap dibayar (UU Ketenagakerjaan Pasal 93 ayat 4, UU KIA) beserta lamanya. */
export const IZIN_KHUSUS = [
  { nilai: "menikah", label: "Menikah", hari: 3 },
  { nilai: "menikahkan_anak", label: "Menikahkan anak", hari: 2 },
  { nilai: "khitan_baptis_anak", label: "Khitan / baptis anak", hari: 2 },
  { nilai: "istri_melahirkan", label: "Istri melahirkan / keguguran", hari: 2 },
  { nilai: "keluarga_meninggal", label: "Suami/istri, orang tua, mertua, anak, menantu meninggal", hari: 2 },
  { nilai: "serumah_meninggal", label: "Anggota keluarga serumah meninggal", hari: 1 },
] as const;
export type IzinKhusus = (typeof IZIN_KHUSUS)[number]["nilai"];

export const STATUS_CUTI = ["menunggu", "disetujui", "ditolak", "dibatalkan"] as const;
export type StatusCuti = (typeof STATUS_CUTI)[number];

export const LABEL_STATUS: Record<StatusCuti, string> = {
  menunggu: "Menunggu persetujuan",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
  dibatalkan: "Dibatalkan",
};

export const NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export type Libur = { tanggal: string; nama: string; jenis: "libur" | "cuti_bersama"; potong: boolean | null };
export type Aturan = { jatahBawaan: number; bawaMaks: number; bawaSampai: string /* "MM-DD" */; minimalPengajuan: number };
export type PesertaCuti = { tanggalMasuk: string | null; hariKerja: number[]; jatah: number | null };
export type CatatanCuti = { mulai: string; selesai: string; jenis: JenisCuti; status: StatusCuti; hari: number };
export type Penyesuaian = { tahun: number; hari: number };

const MS_HARI = 86_400_000;
const keUtc = (t: string) => Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 1, Number(t.slice(8, 10)));
const keTeks = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** 1 = Senin … 7 = Minggu. */
export const hariIso = (t: string) => ((new Date(keUtc(t)).getUTCDay() + 6) % 7) + 1;

/** "12345" → [1,2,3,4,5]. Isian rusak/kosong → Senin–Jumat (Postel: longgar menerima). */
export function uraiHariKerja(teks: string | null | undefined): number[] {
  const hari = [...new Set((teks ?? "").split("").map(Number))].filter((n) => n >= 1 && n <= 7).sort();
  return hari.length ? hari : [1, 2, 3, 4, 5];
}

/** [1,2,3] → "Senin–Rabu"; [1,3,5] → "Senin, Rabu, Jumat". */
export function labelHariKerja(hari: number[]): string {
  const urut = [...hari].sort();
  if (!urut.length) return "—";
  const berurutan = urut.every((n, i) => i === 0 || n === urut[i - 1] + 1);
  if (berurutan && urut.length > 2) return `${NAMA_HARI[urut[0] - 1]}–${NAMA_HARI[urut[urut.length - 1] - 1]}`;
  return urut.map((n) => NAMA_HARI[n - 1]).join(", ");
}

/** Semua tanggal dari mulai s.d. selesai (inklusif). */
export function rentangTanggal(mulai: string, selesai: string): string[] {
  const hasil: string[] = [];
  for (let ms = keUtc(mulai); ms <= keUtc(selesai); ms += MS_HARI) hasil.push(keTeks(ms));
  return hasil;
}

/**
 * Tanggal yang benar-benar terpotong: hari kerja orang itu dan bukan tanggal merah / cuti bersama.
 * Setengah hari hanya berlaku untuk satu tanggal → 0,5.
 */
export function hariCuti(mulai: string, selesai: string, hariKerja: number[], libur: Libur[], setengah = false): { tanggal: string[]; jumlah: number } {
  if (!mulai || !selesai || selesai < mulai) return { tanggal: [], jumlah: 0 };
  const merah = new Set(libur.map((l) => l.tanggal));
  const tanggal = rentangTanggal(mulai, selesai).filter((t) => hariKerja.includes(hariIso(t)) && !merah.has(t));
  return { tanggal, jumlah: setengah && tanggal.length === 1 ? 0.5 : tanggal.length };
}

/** Tanggal mulai berhak cuti tahunan: genap 12 bulan sejak masuk (UU 13/2003 Pasal 79). 29 Feb → 28 Feb. */
export function mulaiBerhak(tanggalMasuk: string): string {
  const y = Number(tanggalMasuk.slice(0, 4)) + 1;
  const m = Number(tanggalMasuk.slice(5, 7));
  const akhirBulan = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${tanggalMasuk.slice(5, 7)}-${String(Math.min(Number(tanggalMasuk.slice(8, 10)), akhirBulan)).padStart(2, "0")}`;
}

/**
 * Jatah satu tahun. Sudah berhak sebelum 1 Januari → penuh. Mulai berhak di tengah tahun → sebanding
 * bulan tersisa (bulan mulai berhak ikut dihitung), dibulatkan ke bawah. Belum berhak → 0.
 * Tanggal masuk belum diisi → dianggap penuh (ditandai "perlu dilengkapi" di layar).
 */
export function jatahTahun(p: PesertaCuti, tahun: number, aturan: Aturan): number {
  const penuh = p.jatah ?? aturan.jatahBawaan;
  if (!p.tanggalMasuk) return penuh;
  const berhak = mulaiBerhak(p.tanggalMasuk);
  const tahunBerhak = Number(berhak.slice(0, 4));
  if (tahunBerhak < tahun) return penuh;
  if (tahunBerhak > tahun) return 0;
  return Math.floor((penuh * (13 - Number(berhak.slice(5, 7)))) / 12);
}

export type SaldoCuti = {
  tahun: number;
  jatah: number;
  /** Sisa tahun lalu yang dibawa (maks. aturan.bawaMaks). */
  bawaan: number;
  /** Bagian bawaan yang hangus karena tidak dipakai sampai batasnya (hanya bila batasnya sudah lewat). */
  hangus: number;
  /** Bawaan yang masih bisa dipakai sampai `bawaSampai` (0 bila batas lewat). */
  bawaanTersisa: number;
  bawaSampai: string;
  penyesuaian: number;
  /** Cuti Tahunan disetujui di tahun ini. */
  terpakai: number;
  /** Cuti bersama yang ditetapkan memotong jatah, jatuh di hari kerja orang itu. */
  cutiBersama: number;
  /** Cuti Tahunan yang masih menunggu persetujuan (belum memotong). */
  menunggu: number;
  sisa: number;
};

const bulat = (n: number) => Math.round(n * 10) / 10;

/**
 * Saldo cuti tahunan di tahun `tahun`, dihitung berantai dari tahun pertama data supaya sisa yang dibawa
 * benar. Pemakaian Januari s.d. batas bawaan menghabiskan bawaan lebih dulu.
 */
export function saldoCuti(p: PesertaCuti, catatan: CatatanCuti[], penyesuaian: Penyesuaian[], libur: Libur[], aturan: Aturan, tahun: number, hariIni: string): SaldoCuti {
  // Pemakaian per tanggal (untuk membagi cuti yang melewati pergantian tahun & urutan pakai bawaan).
  const pakai: { tanggal: string; hari: number; menunggu: boolean; cutiBersama: boolean }[] = [];
  for (const c of catatan) {
    if (c.jenis !== "tahunan" || (c.status !== "disetujui" && c.status !== "menunggu")) continue;
    const tanggal = hariCuti(c.mulai, c.selesai, p.hariKerja, libur).tanggal;
    // ponytail: hari tersimpan dibagi rata ke tanggalnya; bila kalender berubah sesudah disetujui, semua masuk tahun mulai.
    if (tanggal.length && Math.abs(tanggal.length - c.hari) < 1) {
      const per = c.hari / tanggal.length;
      for (const t of tanggal) pakai.push({ tanggal: t, hari: per, menunggu: c.status === "menunggu", cutiBersama: false });
    } else if (c.hari > 0) {
      pakai.push({ tanggal: c.mulai, hari: c.hari, menunggu: c.status === "menunggu", cutiBersama: false });
    }
  }
  for (const l of libur) {
    if (l.jenis !== "cuti_bersama" || l.potong !== true || !p.hariKerja.includes(hariIso(l.tanggal))) continue;
    if (p.tanggalMasuk && l.tanggal < p.tanggalMasuk) continue;
    pakai.push({ tanggal: l.tanggal, hari: 1, menunggu: false, cutiBersama: true });
  }

  // Rantai dimulai dari tahun pertama yang punya catatan, bukan dari tahun masuk: tahun sebelum aplikasi
  // dipakai tidak diketahui pemakaiannya, jadi tidak boleh dianggap utuh lalu dibawa (sisa lama = penyesuaian).
  const tahunData = [...pakai.map((x) => Number(x.tanggal.slice(0, 4))), ...penyesuaian.map((x) => x.tahun)];
  const awal = Math.min(tahun, ...tahunData);

  let sisaLalu = 0;
  let hasil: SaldoCuti | null = null;
  for (let y = awal; y <= tahun; y++) {
    const jatah = jatahTahun(p, y, aturan);
    const bawaan = bulat(Math.min(Math.max(sisaLalu, 0), aturan.bawaMaks));
    const batas = `${y}-${aturan.bawaSampai}`;
    const tahunIni = pakai.filter((x) => x.tanggal.startsWith(`${y}-`));
    const sah = tahunIni.filter((x) => !x.menunggu);
    const terpakai = bulat(sah.filter((x) => !x.cutiBersama).reduce((n, x) => n + x.hari, 0));
    const cutiBersama = bulat(sah.filter((x) => x.cutiBersama).reduce((n, x) => n + x.hari, 0));
    const menunggu = bulat(tahunIni.filter((x) => x.menunggu).reduce((n, x) => n + x.hari, 0));
    const sampaiBatas = sah.filter((x) => x.tanggal <= batas).reduce((n, x) => n + x.hari, 0);
    const bawaanTerpakai = Math.min(bawaan, sampaiBatas);
    const lewatBatas = hariIni > batas || y < Number(hariIni.slice(0, 4));
    const hangus = lewatBatas ? bulat(bawaan - bawaanTerpakai) : 0;
    const adj = bulat(penyesuaian.filter((x) => x.tahun === y).reduce((n, x) => n + x.hari, 0));
    const sisa = bulat(jatah + bawaan - hangus + adj - terpakai - cutiBersama);
    hasil = {
      tahun: y,
      jatah,
      bawaan,
      hangus,
      bawaanTersisa: lewatBatas ? 0 : bulat(bawaan - bawaanTerpakai),
      bawaSampai: batas,
      penyesuaian: adj,
      terpakai,
      cutiBersama,
      menunggu,
      sisa,
    };
    // Yang dibawa ke tahun depan hanya dari jatah tahun ini; bawaan lama sudah hangus di batasnya.
    sisaLalu = jatah + adj - (terpakai + cutiBersama - bawaanTerpakai);
  }
  return hasil!;
}

export type PeringatanCuti = { kode: "saldo" | "bentrok" | "mendadak" | "belum_berhak" | "izin_lebih" | "libur_semua"; pesan: string };

/**
 * Peringatan saat mengajukan/menyetujui — bukan larangan; keputusan tetap di penyetuju.
 * `lain` = cuti orang kantor lain (menunggu/disetujui) yang tanggalnya beririsan.
 */
export function peringatanCuti(x: {
  jenis: JenisCuti;
  izin?: IzinKhusus | null;
  mulai: string;
  hari: { tanggal: string[]; jumlah: number };
  saldo: SaldoCuti | null;
  berhak: string | null;
  lain: { nama: string; mulai: string; selesai: string }[];
  hariIni: string;
  hariKerja: number[];
  libur: Libur[];
  aturan: Aturan;
}): PeringatanCuti[] {
  const hasil: PeringatanCuti[] = [];
  if (!x.hari.jumlah) hasil.push({ kode: "libur_semua", pesan: "Semua tanggal ini hari libur, tidak ada hari kerja yang terpotong." });
  if (x.jenis === "tahunan" && x.saldo && x.hari.jumlah > x.saldo.sisa) {
    hasil.push({ kode: "saldo", pesan: `Sisa cuti ${angkaHari(x.saldo.sisa)}, diajukan ${angkaHari(x.hari.jumlah)}. Kalau disetujui, sisanya jadi ${angkaHari(bulat(x.saldo.sisa - x.hari.jumlah))}.` });
  }
  if (x.jenis === "tahunan" && x.berhak && x.mulai < x.berhak) {
    hasil.push({ kode: "belum_berhak", pesan: `Baru berhak cuti tahunan mulai ${labelTanggalPanjang(x.berhak)} (genap 12 bulan bekerja).` });
  }
  if (x.jenis === "izin_khusus" && x.izin) {
    const batas = IZIN_KHUSUS.find((i) => i.nilai === x.izin)?.hari ?? 0;
    if (x.hari.jumlah > batas) hasil.push({ kode: "izin_lebih", pesan: `Izin ini ${batas} hari menurut aturan. Kelebihannya sebaiknya dicatat sebagai Cuti Tahunan.` });
  }
  if (x.jenis === "tahunan" && x.aturan.minimalPengajuan > 0 && x.mulai >= x.hariIni) {
    const jeda = hariCuti(x.hariIni, x.mulai, x.hariKerja, x.libur).tanggal.filter((t) => t > x.hariIni && t < x.mulai).length;
    if (jeda < x.aturan.minimalPengajuan) hasil.push({ kode: "mendadak", pesan: `Diajukan kurang dari ${x.aturan.minimalPengajuan} hari kerja sebelumnya.` });
  }
  if (x.lain.length) {
    const nama = [...new Set(x.lain.map((l) => l.nama))];
    hasil.push({ kode: "bentrok", pesan: `${gabungNama(nama)} juga tidak masuk di sebagian tanggal ini.` });
  }
  return hasil;
}

/** 1 → "1 hari", 0,5 → "½ hari", 2,5 → "2½ hari", -1 → "-1 hari". */
export function angkaHari(n: number): string {
  const mutlak = Math.abs(n);
  const utuh = Math.floor(mutlak);
  const setengah = Math.abs(mutlak - utuh - 0.5) < 0.01;
  const teks = setengah ? `${utuh || ""}½` : String(bulat(mutlak)).replace(".", ",");
  return `${n < 0 ? "-" : ""}${teks} hari`;
}

export function gabungNama(nama: string[]): string {
  if (nama.length <= 1) return nama[0] ?? "";
  return `${nama.slice(0, -1).join(", ")} & ${nama[nama.length - 1]}`;
}

/** "2027-03-09" → "Selasa, 9 Maret 2027". */
export function labelTanggalPanjang(t: string): string {
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(keUtc(t)));
}

/** Rentang ringkas: "Sel, 9 Mar 2027" atau "Sel, 9 – Jum, 12 Mar 2027". */
export function labelRentang(mulai: string, selesai: string): string {
  const f = (t: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...o }).format(new Date(keUtc(t)));
  if (mulai === selesai) return f(mulai, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const tahunSama = mulai.slice(0, 4) === selesai.slice(0, 4);
  const bulanSama = tahunSama && mulai.slice(5, 7) === selesai.slice(5, 7);
  const awal = f(mulai, bulanSama ? { weekday: "short", day: "numeric" } : tahunSama ? { weekday: "short", day: "numeric", month: "short" } : { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `${awal} – ${f(selesai, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`;
}

/** Masa kerja: "2 tahun 3 bulan", "8 bulan", "Baru masuk". */
export function masaKerja(tanggalMasuk: string, hariIni: string): string {
  let bulan = (Number(hariIni.slice(0, 4)) - Number(tanggalMasuk.slice(0, 4))) * 12 + Number(hariIni.slice(5, 7)) - Number(tanggalMasuk.slice(5, 7));
  if (Number(hariIni.slice(8, 10)) < Number(tanggalMasuk.slice(8, 10))) bulan--;
  if (bulan < 0) return "Belum mulai";
  if (bulan === 0) return "Baru masuk";
  const th = Math.floor(bulan / 12);
  const bl = bulan % 12;
  return [th ? `${th} tahun` : "", bl ? `${bl} bulan` : ""].filter(Boolean).join(" ");
}

/** Usulan jatah untuk pekerja paruh waktu: sebanding hari kerja dari 5 hari (dibulatkan ke bawah). */
export function usulJatahSebanding(jatahBawaan: number, hariKerja: number[]): number | null {
  return hariKerja.length < 5 ? Math.floor((jatahBawaan * hariKerja.length) / 5) : null;
}

/* ---------------------------------------------------------------- Notifikasi HP (satu tempat untuk kalimatnya) */

type Pesan = { judul: string; isi: string; url: string; tag?: string };

export function pesanCutiDiajukan(nama: string, jenis: JenisCuti, mulai: string, selesai: string, hari: number): Pesan {
  return { judul: "Pengajuan cuti", isi: `${nama} · ${LABEL_JENIS[jenis]} ${labelRentang(mulai, selesai)} (${angkaHari(hari)})`, url: "/cuti", tag: "cuti-menunggu" };
}

export function pesanCutiDiputus(disetujui: boolean, jenis: JenisCuti, mulai: string, selesai: string, catatan: string | null): Pesan {
  const isi = `${LABEL_JENIS[jenis]} ${labelRentang(mulai, selesai)}${catatan ? ` · "${catatan}"` : ""}`;
  return { judul: disetujui ? "Cuti disetujui" : "Cuti tidak disetujui", isi, url: "/cuti-saya", tag: `cuti-${mulai}` };
}

export function pesanCutiDicatat(jenis: JenisCuti, mulai: string, selesai: string, hari: number): Pesan {
  return { judul: "Cuti dicatat", isi: `${LABEL_JENIS[jenis]} ${labelRentang(mulai, selesai)} (${angkaHari(hari)}) dicatat atas nama Anda.`, url: "/cuti-saya", tag: `cuti-${mulai}` };
}

export function pesanCutiMenunggu(jumlah: number): Pesan | null {
  if (!jumlah) return null;
  return { judul: "Cuti menunggu persetujuan", isi: `${jumlah} pengajuan cuti belum diputuskan.`, url: "/cuti", tag: "cuti-menunggu" };
}

/** Pengingat sisa: `bawaan` = bawaan tahun lalu yang akan hangus di `batas`; selain itu sisa akhir tahun. */
export function pesanSisaCuti(sisa: number, batas: string | null, bawaMaks: number): Pesan | null {
  if (sisa <= 0) return null;
  const isi = batas
    ? `${angkaHari(sisa)} sisa cuti tahun lalu hangus kalau tidak dipakai sampai ${labelTanggalPanjang(batas)}.`
    : `Sisa cuti tahun ini ${angkaHari(sisa)}. Yang bisa dibawa ke tahun depan paling banyak ${angkaHari(bawaMaks)}.`;
  return { judul: "Sisa cuti", isi, url: "/cuti-saya", tag: "cuti-sisa" };
}
