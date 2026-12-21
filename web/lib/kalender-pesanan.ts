/* ==========================================================================
   KALENDER PESANAN — logika murni (Rama 21 Des 2026: "tampilan kalender untuk
   jadwal event pesanan dan orderan, termasuk mobil terpakai ke mana").
   Tanggal = "YYYY-MM-DD". Satu acara bisa muncul di beberapa tanggal (sesi).
   ========================================================================== */

import { JENIS_ACARA, type JenisAcara, tebakJenisAcara } from "./hitung/acara";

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
  /** Jenis order untuk saringan kalender (bisa lebih dari satu, mis. Corporate + Lunch box). */
  order: JenisOrder[];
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

/**
 * Jenis order untuk saringan Kalender (Rama 21 Des 2026: "wedding, retail, corporate, lunch box, hampers dan
 * sebagainya"). Tidak ada satu kolom yang memuat semuanya, jadi dirangkai dari: jenis pesanan (retail), tipe customer
 * (corporate), jenis acara / tebakan dari nama acara (wedding, pengajian, …), dan paket/menu yang dipesan (lunch box,
 * hampers, coffee break). Urutan = urutan tampil chip.
 */
export const JENIS_ORDER = {
  wedding: "Wedding",
  corporate: "Corporate",
  retail: "Retail",
  lunch_box: "Lunch box",
  hampers: "Hampers",
  coffee_break: "Coffee break",
  pengajian: "Pengajian",
  ulang_tahun: "Ulang tahun",
  meeting: "Meeting",
  gathering: "Gathering",
  seminar: "Seminar",
  peresmian: "Peresmian",
  sosial: "Sosial",
  internal: "Internal",
} as const;
export type JenisOrder = keyof typeof JENIS_ORDER;

export function jenisOrder(o: {
  orderType: string | null;
  kategori: string | null;
  namaAcara: string | null;
  klien: string | null;
  /** Nama customer: "PT …"/"CV …" dihitung corporate walau tipe customer belum diisi. */
  namaCustomer?: string | null;
  /** Nama item, lini paket ("Preferred Lunch Box"), bentuk sajian ("Box reguler"). */
  item: (string | null)[];
}): JenisOrder[] {
  const ada = new Set<JenisOrder>();
  const acara = o.kategori && o.kategori in JENIS_ACARA ? (o.kategori as JenisAcara) : tebakJenisAcara(o.namaAcara);
  const isi = o.item.filter(Boolean).join(" | ");
  if (acara === "pernikahan" || /wedding/i.test(isi)) ada.add("wedding");
  if (o.klien === "perusahaan" || o.klien === "organisasi" || /^\s*(PT|CV)\b/i.test(o.namaCustomer ?? "") || /corporate/i.test(isi))
    ada.add("corporate");
  if (o.orderType === "retail") ada.add("retail");
  if (/lunch ?box|nasi ?box|rice ?box|nasi kotak|bento|\bbox (reguler|sedang|premium)/i.test(isi)) ada.add("lunch_box");
  if (/hampers|parcel|parsel/i.test(isi)) ada.add("hampers");
  if (/coffee ?break|snack ?box/i.test(isi)) ada.add("coffee_break");
  if (acara && acara in JENIS_ORDER) ada.add(acara as JenisOrder);
  return (Object.keys(JENIS_ORDER) as JenisOrder[]).filter((k) => ada.has(k));
}
