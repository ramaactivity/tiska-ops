/* ==========================================================================
   KALENDER PESANAN — logika murni (Rama 21 Des 2026: "tampilan kalender untuk
   jadwal event pesanan dan orderan, termasuk mobil terpakai ke mana").
   Tanggal = "YYYY-MM-DD". Satu acara bisa muncul di beberapa tanggal (sesi).
   ========================================================================== */

/** event = acara jadi; belum = quotation disetujui tanpa event; antar = kirim Ikut Menu Pesta. */
export type JenisAgenda = "event" | "belum" | "antar";

export type Agenda = {
  kunci: string;
  jenis: JenisAgenda;
  tanggal: string;
  jam: string | null;
  judul: string;
  keterangan: string | null;
  href: string;
  /** Id event (untuk progres & mobil), null untuk yang belum jadi event. */
  idEvent: string | null;
};

/** Satu mobil dipakai satu kloter pada satu tanggal. */
export type PakaiMobil = {
  idMobil: string;
  tanggal: string;
  jam: string;
  judul: string;
  kloter: number;
  href: string;
  supir: string | null;
};

/** Jam pertama dari teks sesi ("11.00–13.00", "jam 9:30", "Makan siang 12.00") → "11.00"; tanpa jam → null. */
export function jamAwal(teks: string | null | undefined): string | null {
  const c = teks ? /(\d{1,2})[.:](\d{2})/.exec(teks) : null;
  if (!c || Number(c[1]) > 23 || Number(c[2]) > 59) return null;
  return `${c[1].padStart(2, "0")}.${c[2]}`;
}

/**
 * Tanggal-tanggal sebuah acara dengan jam paling awal tiap tanggal: tanggal sesi menu, atau tanggal acara
 * pertama bila belum ada sesi bertanggal.
 */
export function tanggalAcara(
  pertama: string | null,
  sesi: { tanggal: string | null; jam: string | null }[],
): { tanggal: string; jam: string | null }[] {
  const per = new Map<string, string | null>();
  for (const s of sesi) {
    const t = s.tanggal ?? pertama;
    if (!t) continue;
    const j = jamAwal(s.jam);
    const lama = per.get(t);
    per.set(
      t,
      lama === undefined ? j : lama && j ? (j < lama ? j : lama) : (lama ?? j),
    );
  }
  if (!per.size && pertama) per.set(pertama, null);
  return [...per]
    .map(([tanggal, jam]) => ({ tanggal, jam }))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}

const URUT_JENIS: Record<JenisAgenda, number> = {
  event: 0,
  antar: 1,
  belum: 2,
};

/** Kelompokkan per tanggal; dalam satu hari urut jam (tanpa jam di belakang), lalu jenis. */
export function perTanggal(agenda: Agenda[]): Map<string, Agenda[]> {
  const peta = new Map<string, Agenda[]>();
  for (const a of agenda)
    peta.set(a.tanggal, [...(peta.get(a.tanggal) ?? []), a]);
  for (const daftar of peta.values())
    daftar.sort(
      (a, b) =>
        (a.jam ?? "99").localeCompare(b.jam ?? "99") ||
        URUT_JENIS[a.jenis] - URUT_JENIS[b.jenis] ||
        a.judul.localeCompare(b.judul, "id"),
    );
  return peta;
}

/** Status tiap mobil pada satu tanggal: dipakai ke mana saja (urut jam), atau kosong. */
export function mobilPadaTanggal(
  mobil: { id: string; nama: string; pelat: string | null }[],
  pakai: PakaiMobil[],
  tanggal: string,
) {
  return mobil.map((m) => ({
    ...m,
    tugas: pakai
      .filter((p) => p.idMobil === m.id && p.tanggal === tanggal)
      .sort((a, b) => a.jam.localeCompare(b.jam)),
  }));
}
