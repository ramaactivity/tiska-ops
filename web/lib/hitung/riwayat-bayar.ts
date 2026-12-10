import { Decimal } from "decimal.js";

import { d, type NilaiUang } from "../uang";

/* ==========================================================================
   RIWAYAT PEMBAYARAN SATU INVOICE (permintaan Mas Reza, 7 Des 2026). Murni.

   Klien bisa membayar satu invoice sekali, dua kali, atau lebih. Tiap
   pembayaran diberi urutan dan jenis yang DIHITUNG dari urutan tanggalnya —
   admin tidak mengisi apa pun, dan pembayaran lama ikut berlabel. Aturan
   jenisnya meniru `jenisBayar` Tetra Ops:

     pertama dan langsung menutup semua   -> Lunas sekaligus
     menutup sisa tagihan                 -> Pelunasan
     pertama, belum menutup semua         -> DP
     selebihnya                           -> Cicilan

   "Saat dibayar" dibandingkan dengan hari acara: sebelum hari pertama =
   uang muka di pembukuan, sesudah hari terakhir = pelunasan piutang.
   ========================================================================== */

export type JenisBayar = "lunas_sekaligus" | "dp" | "cicilan" | "pelunasan";
export type SaatBayar = "sebelum" | "selama" | "sesudah";

export const LABEL_JENIS_BAYAR: Record<JenisBayar, string> = {
  lunas_sekaligus: "Lunas sekaligus",
  dp: "DP",
  cicilan: "Cicilan",
  pelunasan: "Pelunasan",
};

export const LABEL_SAAT_BAYAR: Record<SaatBayar, string> = {
  sebelum: "Sebelum acara",
  selama: "Selama acara",
  sesudah: "Sesudah acara",
};

/** Label cara bayar (nilai `payments.payment_method`), untuk laporan. */
export const LABEL_CARA_BAYAR: Record<string, string> = { transfer: "Transfer bank", cash: "Tunai", giro: "Giro", lainnya: "Lainnya" };

export type BayarMasuk = { tanggal: Date; nominal: NilaiUang };

export type BarisRiwayat<T extends BayarMasuk> = T & {
  ke: number;
  dari: number;
  jenis: JenisBayar;
  saat: SaatBayar | null;
  /** Terbayar sampai dengan pembayaran ini. */
  kumulatif: Decimal;
  /** Sisa tagihan sesudah pembayaran ini (tidak pernah minus). */
  sisa: Decimal;
};

/** Hari kalender (tanggal @db.Date disimpan tengah malam UTC). */
const hari = (t: Date) => t.toISOString().slice(0, 10);

export function jenisBayar(m: { ke: number; sebelumnya: Decimal; nominal: Decimal; total: Decimal }): JenisBayar {
  const menutup = m.sebelumnya.plus(m.nominal).gte(m.total);
  if (m.ke === 1) return menutup ? "lunas_sekaligus" : "dp";
  return menutup ? "pelunasan" : "cicilan";
}

export function saatBayar(tanggal: Date, tanggalAcara: Date[]): SaatBayar | null {
  if (tanggalAcara.length === 0) return null;
  const urut = tanggalAcara.map(hari).sort();
  const t = hari(tanggal);
  if (t < urut[0]) return "sebelum";
  if (t > urut[urut.length - 1]) return "sesudah";
  return "selama";
}

/**
 * Pembayaran diurutkan menurut tanggal; yang bertanggal sama tetap dalam urutan masukannya
 * (pemanggil mengirim urut id, jadi yang dicatat lebih dulu tetap lebih dulu).
 */
export function riwayatBayar<T extends BayarMasuk>(total: NilaiUang, bayar: T[], tanggalAcara: Date[] = []): BarisRiwayat<T>[] {
  const nilaiTotal = d(total);
  const urut = bayar.map((b, i) => ({ b, i })).sort((x, y) => x.b.tanggal.getTime() - y.b.tanggal.getTime() || x.i - y.i);
  let kumulatif = new Decimal(0);
  return urut.map(({ b }, i) => {
    const nominal = d(b.nominal);
    const jenis = jenisBayar({ ke: i + 1, sebelumnya: kumulatif, nominal, total: nilaiTotal });
    kumulatif = kumulatif.plus(nominal);
    return {
      ...b,
      ke: i + 1,
      dari: urut.length,
      jenis,
      saat: saatBayar(b.tanggal, tanggalAcara),
      kumulatif,
      sisa: Decimal.max(0, nilaiTotal.minus(kumulatif)),
    };
  });
}
