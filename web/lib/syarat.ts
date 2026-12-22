import { romawi } from "./uang";

/* ==========================================================================
   SYARAT & KETENTUAN — dirakit dari bagian sesuai isi pesanan (06-DOKUMEN-
   QUOTATION §4, D-043). Murni. Penomoran bagian (I, II, …) dihitung ulang
   dari bagian yang ikut, jadi tidak pernah melompat.
   ========================================================================== */

export type BagianSyarat = { kode: string; judul: string; isi: string; berlaku: string; urut: number };
export type JenisPesanan = { buffetStall: boolean; box: boolean; setMenu: boolean };

export const JUDUL_SYARAT = "SYARAT DAN KETENTUAN PEMESANAN DI TISKA CATERING";

function ikut(berlaku: string, p: JenisPesanan): boolean {
  switch (berlaku) {
    case "buffet_stall":
      return p.buffetStall;
    case "set_menu":
      return p.setMenu;
    case "box":
      return p.box;
    // Bagian harga versi buffet dipakai kecuali pesanannya box saja.
    case "bukan_box":
      return p.buffetStall || p.setMenu || !p.box;
    case "hanya_box":
      return p.box && !p.buffetStall && !p.setMenu;
    default:
      return true;
  }
}

export function rakitSyarat(bagian: BagianSyarat[], pesanan: JenisPesanan): string {
  const dipakai = bagian.filter((b) => ikut(b.berlaku, pesanan)).sort((a, b) => a.urut - b.urut);
  return [JUDUL_SYARAT, ...dipakai.map((b, i) => `${romawi(i + 1)}. ${b.judul}:\n${b.isi}`)].join("\n\n");
}

/** Tebakan awal jenis pesanan dari baris dokumen; sales tetap bisa mengubahnya. */
export function tebakJenisPesanan(baris: { charge_service: boolean; unit: string; price: string }[]): Omit<JenisPesanan, "setMenu"> {
  return {
    buffetStall: baris.some((b) => b.charge_service && b.price.trim() !== ""),
    box: baris.some((b) => /box/i.test(b.unit)),
  };
}

/** Kepala bagian S&K bernomor romawi: "VI. TERMIN PEMBAYARAN/ DEPOSIT:". */
const KEPALA_BAGIAN = /^[IVXLC]+\.\s+\S/;

/** Banyaknya bagian bernomor romawi di teks S&K — lebih dari satu = S&K versi lengkap. */
export function banyakBagian(teks: string): number {
  return teks.split(/\r?\n/).filter((l) => KEPALA_BAGIAN.test(l.trim())).length;
}

/**
 * Bagian Termin Pembayaran saja (D-284): invoice hanya mengulang termin dari S&K lengkap quotation, dicari dari
 * judulnya (nomor romawinya bergantung bagian yang ikut). null = teks tidak punya bagian termin.
 */
export function terminSaja(teks: string): string | null {
  const baris = teks.split(/\r?\n/);
  const awal = baris.findIndex((l) => KEPALA_BAGIAN.test(l.trim()) && /TERMIN PEMBAYARAN/i.test(l));
  if (awal < 0) return null;
  const akhir = baris.findIndex((l, i) => i > awal && KEPALA_BAGIAN.test(l.trim()));
  return baris.slice(awal, akhir < 0 ? undefined : akhir).join("\n").trim();
}

/**
 * S&K invoice (D-284, D-285): `termin` = bawaan invoice (poin Termin Pembayaran dari S&K quotation asal, atau dari S&K
 * bawaan quotation di Perusahaan — sama dengan yang dilihat customer di quotation); `lengkap` = isi centang "versi
 * lengkap" (S&K quotation asal yang disepakati). `cadangan` (S&K invoice di Perusahaan) hanya dipakai bila tidak ada bagian termin sama sekali.
 */
export function syaratUntukInvoice(quo: string | null, bawaanQuo: string | null, cadangan: string | null): { termin: string; lengkap: string | null } {
  const penuh = (t: string | null) => (t?.trim() && banyakBagian(t) > 1 ? t.trim() : null);
  return {
    termin: terminSaja(quo ?? "") ?? terminSaja(bawaanQuo ?? "") ?? cadangan?.trim() ?? "",
    // Tanpa quotation asal: null → form merakit S&K lengkap sesuai jenis pesanan (box tidak dapat versi buffet).
    lengkap: penuh(quo),
  };
}
