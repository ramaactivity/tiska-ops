/* ==========================================================================
   BUKU ORANG (docs/28 M2). Murni.

   Nama-nama yang biasa ditugaskan / disebut di grup WA: staf ber-akun (boleh
   punya nama panggilan grup, "Pak Agil") dan orang tanpa akun (DW, freelance,
   driver luar, vendor). Dipakai pemilih nama di Pesan Grup & penugasan event.
   ========================================================================== */

import { LABEL_PERAN_BRIEF } from "@/lib/brief";

/** Satu nama di Buku Orang. kunci: "u:<id akun>" atau "c:<id kontak tanpa akun>". */
export type Orang = { kunci: string; userId: string | null; nama: string; peran: string | null; hp: string | null; ket: string | null };

/** Satu baris tim di pesan. kunci "a:<id penugasan>" = sudah tersimpan di event. */
export type AnggotaTim = {
  kunci: string;
  userId: string | null;
  nama: string;
  /** Kunci PERAN_TUGAS; null = tanpa peran (pesan tanpa order). */
  peran: string | null;
  tugas: string;
  kendaraanId: string | null;
  kendaraan: string | null;
  tersimpan: boolean;
};

/** Penugasan orang di kloter mana pun pada satu tanggal (bahan cek bentrok). */
export type TugasHariItu = { idEvent: string; judul: string; kloter: number; jam: string; userId: string | null; nama: string };

/** Nama yang dipakai di grup: panggilan dari Buku Orang bila ada, selain itu nama akun. */
export function namaGrup(u: { name: string; team_contacts?: { name: string; active: boolean } | null }): string {
  return u.team_contacts?.active && u.team_contacts.name.trim() ? u.team_contacts.name.trim() : u.name;
}

const rapi = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** Orang yang sama: akun yang sama, atau (tanpa akun) nama yang sama. */
export function samaOrang(a: { userId: string | null; nama: string }, b: { userId: string | null; nama: string }): boolean {
  return a.userId || b.userId ? a.userId === b.userId : rapi(a.nama) === rapi(b.nama);
}

/** Daftar tim gaya grup: "1. Pak Agil (Avanza - PIC) 👉🏻 ambil bunga" — sama dengan brief Loading & Service. */
export function teksTim(anggota: AnggotaTim[]): string {
  return anggota
    .map((a, n) => {
      const kurung = [a.kendaraan, a.peran ? LABEL_PERAN_BRIEF[a.peran] : null].filter(Boolean).join(" - ");
      const tugas = a.tugas.trim();
      return `${n + 1}. ${a.nama}${kurung ? ` (${kurung})` : ""}${tugas ? ` 👉🏻 ${tugas}` : ""}`;
    })
    .join("\n");
}

/** Peringatan per anggota: orang yang sama sudah ditugaskan di acara lain pada tanggal itu. */
export function bentrokTim(anggota: AnggotaTim[], hariItu: TugasHariItu[], idEvent: string | null): Record<string, string> {
  const hasil: Record<string, string> = {};
  for (const a of anggota) {
    const lain = hariItu.filter((t) => t.idEvent !== idEvent && samaOrang(a, t));
    if (lain.length) hasil[a.kunci] = `${a.nama} juga di ${[...new Set(lain.map((t) => `${t.judul} (kloter ${t.kloter} ${t.jam})`))].join(" & ")}`;
  }
  return hasil;
}
