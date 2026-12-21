/* ==========================================================================
   RIWAYAT PESAN GRUP (docs/28 M3). Murni.
   ========================================================================== */

import { briefUpdate } from "@/lib/brief";
import type { AnggotaTim } from "@/lib/buku-orang";

/** Jenis yang berlaku untuk seluruh order (tidak terikat tanggal kirim). */
const SEKALI_PER_ORDER = new Set(["konfirmasi", "update"]);

/** Jenis pesan yang sudah tercatat per order pada tanggal ini: Konfirmasi/Update kapan pun, sisanya di tanggal itu saja. */
export function sudahDikabari(pesan: { idEvent: string; jenis: string; tanggal: string | null }[], tanggal: string): Record<string, string[]> {
  const hasil: Record<string, string[]> = {};
  for (const p of pesan) {
    if (!SEKALI_PER_ORDER.has(p.jenis) && p.tanggal !== tanggal) continue;
    const ada = (hasil[p.idEvent] ??= []);
    if (!ada.includes(p.jenis)) ada.push(p.jenis);
  }
  return hasil;
}

const rapi = (s: string) =>
  s
    .split("\n")
    .map((b) => b.trimEnd())
    .filter((b) => b.trim() && !/^[-—–_=]{5,}$/.test(b.trim()));

/** Baris yang berubah antara pesan lama dan isi sekarang (garis pemisah diabaikan). */
export function bedaBaris(lama: string, baru: string): { tambah: string[]; hapus: string[] } {
  const L = rapi(lama);
  const B = rapi(baru);
  const adaL = new Set(L);
  const adaB = new Set(B);
  return { tambah: B.filter((b) => !adaL.has(b)), hapus: L.filter((l) => !adaB.has(l)) };
}

/** "‼️ *UPDATE ke-n*" berisi baris yang berubah saja; null bila isinya masih sama. Baris lama dicoret. */
export function teksUpdate(m: { ke: number; pemesan: string; acara: string | null; lama: string; baru: string }): string | null {
  const { tambah, hapus } = bedaBaris(m.lama, m.baru);
  if (!tambah.length && !hapus.length) return null;
  const coret = (b: string) => `~${b.replace(/[*_~]/g, "").trim()}~`;
  const perubahan = [
    ...(tambah.length ? ["*Berubah jadi:*", ...tambah] : []),
    ...(tambah.length && hapus.length ? [""] : []),
    ...(hapus.length ? ["*Sebelumnya:*", ...hapus.map(coret)] : []),
  ].join("\n");
  return briefUpdate({ ke: m.ke, pemesan: m.pemesan, acara: m.acara, perubahan });
}

/** Draf yang dilanjutkan dari perangkat mana pun (message_drafts.body). */
export type DrafPesan = {
  tanggal: string;
  pilihId: string;
  idOrder: string | null;
  /** Teks yang sudah diedit manual; null = isi dari template. */
  teks: string | null;
  /** Jenis untuk riwayat bila beda dari template (mis. "update"). */
  jenis: string | null;
  tim: AnggotaTim[];
  waktu: string;
};
