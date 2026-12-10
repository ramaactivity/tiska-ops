import { Decimal } from "decimal.js";

import { tanggalDalamNama } from "./hari-berikutnya";
import { NAMA_BULAN } from "./kalender";
import { d, type NilaiUang, subtotalBaris } from "./uang";

/* ==========================================================================
   RINCIAN PENJUALAN PER BARIS MENU (permintaan Mas Reza, 20 Nov 2026)

   Bentuknya meniru lembar kerja Mas Reza sendiri ("Draft penjualan buat
   Reza.xlsx"): satu baris per menu, lalu layanan, delivery, dan biaya
   tambahan sebagai baris tersendiri. Diskon, PBJT, PPN, catatan, dan total
   ditulis SEKALI per invoice, di baris pertamanya — sama seperti di lembar
   Mas Reza — supaya jumlah kolomnya tidak pernah menghitung dua kali.

   Per invoice selalu berlaku:

     Σ DPP − Diskon + PBJT + PPN = total invoice

   Itu yang dikunci tesnya. Diskon adalah biaya tambahan bernilai MINUS
   (diskon & pembulatan ditulis di sana, lib/dokumen.ts); biaya tambahan
   bernilai plus menjadi baris DPP sendiri dengan namanya.

   Kolom Jenis dan Pajak dipakai untuk menyaring & mengelompokkan: makanan
   vs sewa alat vs layanan vs delivery, dan baris mana yang menjadi dasar
   PBJT — itulah yang dibutuhkan untuk memisahkan pencatatan pajak.
   ========================================================================== */

export const JENIS = ["Makanan & minuman", "Sewa alat", "Layanan", "Delivery Fee", "Biaya tambahan"] as const;
export type Jenis = (typeof JENIS)[number];

type ItemRincian = {
  nama: string;
  qty: NilaiUang;
  pax?: NilaiUang | null;
  day?: NilaiUang;
  price: NilaiUang;
  isCompliment: boolean;
  chargePb1: boolean;
  chargePpn: boolean;
  /** 'alat' = baris Sewa alat (D-209); selain itu menu. */
  kind: string | null;
  sessionDate: Date | null;
  anak: Omit<ItemRincian, "anak">[];
};

export type InvoiceRincian = {
  nomor: string;
  tanggal: Date;
  tanggalAcara: Date[];
  pelanggan: string;
  catatan: string | null;
  pb1Enabled: boolean;
  pb1: NilaiUang;
  ppn: NilaiUang;
  serviceCharge: NilaiUang;
  serviceLabel: string | null;
  delivery: NilaiUang;
  total: NilaiUang;
  items: ItemRincian[];
  biaya: { label: string; amount: NilaiUang }[];
};

/**
 * Dari mana tanggal saji baris diambil (permintaan Mas Reza, 10 Des 2026). Dua yang terakhir sebelum
 * "Tanggal invoice" adalah perkiraan; "Dibagi sebanding" = angka tingkat invoice yang dibagi ke bulan acara.
 */
export type DasarTanggal =
  | "Sesi"
  | "Nama baris"
  | "Perkiraan: ikut baris di atas"
  | "Perkiraan: hari pertama acara"
  | "Tingkat invoice"
  | "Dibagi sebanding"
  | "Tanggal invoice";

export type BarisRincian = {
  nomor: string;
  tanggal: Date;
  /** Tanggal saji baris: tanggal Sesi, tanggal di nama baris, baris di atasnya, atau hari pertama acara. */
  tanggalPesanan: Date | null;
  /** Bulan penjualan ini diakui ("2026-11"): bulan tanggal sajinya; invoice tanpa tanggal acara → bulan invoice. */
  bulan: string;
  dasarTanggal: DasarTanggal;
  pelanggan: string;
  uraian: string;
  dpp: Decimal;
  diskon: Decimal;
  pbjt: Decimal;
  ppn: Decimal;
  catatan: string;
  jenis: Jenis;
  /** Baris ini dasar pungutan apa: PBJT, PPN, atau tidak keduanya. */
  pajak: "PBJT" | "PPN" | "";
  /** Total invoice, hanya di baris pertamanya. */
  total: Decimal | null;
};

const angka = (n: Decimal) => n.toNumber().toLocaleString("id-ID");

/** "2026-11" → "November 2026". */
export const labelBulan = (kunci: string) => `${NAMA_BULAN[Number(kunci.slice(5, 7)) - 1]} ${kunci.slice(0, 4)}`;
/** Tanggal @db.Date disimpan tengah malam UTC: hari & bulannya dibaca dari UTC. */
const isoHari = (t: Date) => t.toISOString().slice(0, 10);
const kunciBulan = (t: Date) => t.toISOString().slice(0, 7);

/** Membagi nilai sebanding bobot, dibulatkan ke rupiah; bagian terakhir menampung sisa supaya jumlahnya tepat. */
function bagiSebanding(nilai: Decimal, bobot: Decimal[]): Decimal[] {
  const total = bobot.reduce((j, b) => j.plus(b), new Decimal(0));
  const pakai = total.gt(0) ? bobot : bobot.map(() => new Decimal(1));
  const jumlah = total.gt(0) ? total : new Decimal(bobot.length);
  let terpakai = new Decimal(0);
  return pakai.map((b, i) => {
    if (i === pakai.length - 1) return nilai.minus(terpakai);
    const bagian = nilai.times(b).dividedBy(jumlah).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    terpakai = terpakai.plus(bagian);
    return bagian;
  });
}

/** "Nasi Box (85 x 48.500)", "Tumpeng Kerucut" bila semuanya satu — gaya lembar Mas Reza. */
function uraianItem(nama: string, it: Omit<ItemRincian, "anak">): string {
  const pengali = [d(it.day), d(it.qty), d(it.pax)].filter((n) => !n.isZero() && !n.eq(1));
  const keterangan = it.isCompliment ? " (compliment)" : "";
  if (pengali.length === 0) return `${nama}${keterangan}`;
  return `${nama} (${[...pengali, d(it.price)].map(angka).join(" x ")})${keterangan}`;
}

export function rincianInvoice(inv: InvoiceRincian): BarisRincian[] {
  const acara = [...inv.tanggalAcara].sort((a, b) => a.getTime() - b.getTime());
  const hariPertama = acara[0] ?? null;
  const awalAcara = hariPertama ? isoHari(hariPertama) : null;
  const akhirAcara = acara.length ? isoHari(acara[acara.length - 1]) : null;
  /** Tanggal baris hanya dipercaya bila jatuh di rentang acara — salah ketik tahun tidak memindahkan penjualan ke bulan lain. */
  const dalamAcara = (t: Date | null | undefined): t is Date =>
    !!t && !Number.isNaN(t.getTime()) && awalAcara !== null && isoHari(t) >= awalAcara && isoHari(t) <= akhirAcara!;
  const baris: BarisRincian[] = [];
  /** Baris menu & sewa (bukan layanan/delivery/biaya tambahan) — dasar pembagian per bulan. */
  const barisItem = new Set<BarisRincian>();
  let tanggalSebelumnya: Date | null = null;

  const tambah = (b: Pick<BarisRincian, "uraian" | "dpp" | "jenis" | "pajak"> & { tanggalPesanan?: Date | null; dasarTanggal?: DasarTanggal }) => {
    const tanggalPesanan = b.tanggalPesanan ?? hariPertama;
    const baru: BarisRincian = {
      nomor: inv.nomor,
      tanggal: inv.tanggal,
      tanggalPesanan,
      bulan: kunciBulan(hariPertama ? (tanggalPesanan ?? hariPertama) : inv.tanggal),
      dasarTanggal: hariPertama ? (b.dasarTanggal ?? "Tingkat invoice") : "Tanggal invoice",
      pelanggan: inv.pelanggan,
      uraian: b.uraian,
      dpp: b.dpp,
      diskon: new Decimal(0),
      pbjt: new Decimal(0),
      ppn: new Decimal(0),
      catatan: "",
      jenis: b.jenis,
      pajak: b.pajak,
      total: null,
    };
    baris.push(baru);
    return baru;
  };

  /** Tanggal saji: Sesi → tanggal di nama baris → baris berharga di atasnya → hari pertama acara (disetujui Mas Reza). */
  const tanggalSaji = (nama: string, sesi: Date | null): { tanggal: Date | null; dasar: DasarTanggal } => {
    if (!hariPertama) return { tanggal: sesi, dasar: "Tanggal invoice" };
    if (dalamAcara(sesi)) return { tanggal: sesi, dasar: "Sesi" };
    const tertulis = tanggalDalamNama(nama);
    const dariNama = tertulis ? new Date(`${tertulis}T00:00:00Z`) : null;
    if (dalamAcara(dariNama)) return { tanggal: dariNama, dasar: "Nama baris" };
    if (tanggalSebelumnya) return { tanggal: tanggalSebelumnya, dasar: "Perkiraan: ikut baris di atas" };
    return { tanggal: hariPertama, dasar: "Perkiraan: hari pertama acara" };
  };

  const tambahItem = (nama: string, it: Omit<ItemRincian, "anak">) => {
    // Sewa alat = baris section Sewa alat (D-209), ATAU baris yang namanya / judul kelompoknya
    // menyebut "sewa": dokumen lama mengetik sewa peralatan sebagai menu (INV-2026-0013).
    const alat = it.kind === "alat" || /\bsewa\b/i.test(nama);
    const saji = tanggalSaji(nama, it.sessionDate);
    if (saji.tanggal && hariPertama) tanggalSebelumnya = saji.tanggal;
    const baru = tambah({
      uraian: uraianItem(nama, it),
      dpp: subtotalBaris({ day: it.day, qty: it.qty, pax: it.pax, price: it.price, is_compliment: it.isCompliment }),
      jenis: alat ? "Sewa alat" : "Makanan & minuman",
      pajak: it.isCompliment ? "" : it.chargePpn ? "PPN" : inv.pb1Enabled && it.chargePb1 ? "PBJT" : "",
      tanggalPesanan: saji.tanggal,
      dasarTanggal: saji.dasar,
    });
    barisItem.add(baru);
  };

  for (const induk of inv.items) {
    // Judul kelompok ("GUBUKAN/ STALL") bernilai nol — namanya menjadi awalan
    // anak-anaknya, bukan baris sendiri. Isi paket (anak tanpa harga) adalah
    // rincian isi, bukan penjualan, jadi tidak ditulis.
    const indukBerharga = d(induk.qty).times(d(induk.price)).gt(0);
    if (indukBerharga) tambahItem(induk.nama, induk);

    for (const a of induk.anak) {
      if (!d(a.qty).times(d(a.price)).gt(0)) continue;
      // Anak mewarisi penanda induknya, sama dengan ratakanBaris() di lib/uang.
      tambahItem(`${induk.nama} - ${a.nama}`, {
        ...a,
        isCompliment: a.isCompliment || induk.isCompliment,
        kind: a.kind ?? induk.kind,
        day: d(a.day).isZero() ? induk.day : a.day,
        sessionDate: a.sessionDate ?? induk.sessionDate,
      });
    }
  }

  if (d(inv.serviceCharge).gt(0)) {
    tambah({ uraian: inv.serviceLabel?.trim() || "Layanan", dpp: d(inv.serviceCharge), jenis: "Layanan", pajak: "" });
  }
  if (d(inv.delivery).gt(0)) {
    tambah({ uraian: "Delivery Fee", dpp: d(inv.delivery), jenis: "Delivery Fee", pajak: "" });
  }

  let diskon = new Decimal(0);
  for (const b of inv.biaya) {
    const n = d(b.amount);
    if (n.lt(0)) diskon = diskon.plus(n.abs());
    else if (n.gt(0)) tambah({ uraian: b.label, dpp: n, jenis: "Biaya tambahan", pajak: "" });
  }

  // Invoice tanpa baris berharga tetap butuh satu baris untuk membawa pajak & totalnya.
  if (baris.length === 0) {
    tambah({ uraian: "(tanpa rincian menu)", dpp: new Decimal(0), jenis: "Makanan & minuman", pajak: "" });
  }

  const bulanItem = [...new Set([...barisItem].map((b) => b.bulan))].sort();
  if (bulanItem.length <= 1) {
    // Satu bulan (hampir semua invoice): bentuknya persis seperti sebelum ada pembagian per bulan.
    for (const b of baris) b.bulan = bulanItem[0] ?? b.bulan;
    const pertama = baris[0];
    pertama.diskon = diskon;
    pertama.pbjt = d(inv.pb1);
    pertama.ppn = d(inv.ppn);
    pertama.catatan = inv.catatan?.trim() ?? "";
    pertama.total = d(inv.total);
    return baris;
  }
  return bagiPerBulan(inv, baris, [...barisItem], bulanItem, diskon);
}

/**
 * INVOICE LINTAS BULAN (permintaan Mas Reza, 10 Des 2026). Invoice ke klien tetap satu; penjualannya dibagi
 * ke bulan acara. Menu & sewa ikut bulan tanggal sajinya. Layanan, Delivery Fee, biaya tambahan, dan diskon
 * dibagi sebanding nilai menu tiap bulan; PBJT sebanding dasar PBJT, PPN sebanding baris ber-PPN. Tiap bulan
 * menjadi satu kelompok baris dengan Diskon/PBJT/PPN/Total di baris pertamanya, jadi Σ DPP − Diskon + PBJT +
 * PPN = Total tetap berlaku per bulan. Total bulan terakhir = total invoice − bulan lainnya, supaya selisih
 * rincian (kalau pernah ada) tetap terbaca oleh pemeriksa, bukan tertelan pembagian.
 */
function bagiPerBulan(inv: InvoiceRincian, baris: BarisRincian[], item: BarisRincian[], bulan: string[], diskon: Decimal): BarisRincian[] {
  const bobot = (saring: (b: BarisRincian) => boolean) =>
    bulan.map((m) => item.filter((b) => b.bulan === m && saring(b)).reduce((j, b) => j.plus(b.dpp), new Decimal(0)));
  const bobotMenu = bobot(() => true);
  const bobotPbjt = bobot((b) => b.pajak === "PBJT");
  const bobotPpn = bobot((b) => b.pajak === "PPN");
  const pakai = (b: Decimal[]) => (b.some((x) => x.gt(0)) ? b : bobotMenu);

  const diskonBulan = bagiSebanding(diskon, bobotMenu);
  const pbjtBulan = bagiSebanding(d(inv.pb1), pakai(bobotPbjt));
  const ppnBulan = bagiSebanding(d(inv.ppn), pakai(bobotPpn));

  const hasil: BarisRincian[] = [];
  const bagianLain = baris.filter((b) => !item.includes(b)).map((b) => ({ b, bagian: bagiSebanding(b.dpp, bobotMenu) }));
  let totalLain = new Decimal(0);
  bulan.forEach((m, i) => {
    const isi = item.filter((b) => b.bulan === m);
    const tanggalAwal = isi.map((b) => b.tanggalPesanan).filter((t): t is Date => !!t).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
    const kelompok = [
      ...isi,
      ...bagianLain
        .filter(({ bagian }) => !bagian[i].isZero())
        .map(({ b, bagian }) => ({
          ...b,
          uraian: `${b.uraian} (bagian ${labelBulan(m)})`,
          dpp: bagian[i],
          tanggalPesanan: tanggalAwal,
          bulan: m,
          dasarTanggal: "Dibagi sebanding" as const,
        })),
    ];
    const pertama = kelompok[0];
    pertama.diskon = diskonBulan[i];
    pertama.pbjt = pbjtBulan[i];
    pertama.ppn = ppnBulan[i];
    if (i === 0) pertama.catatan = inv.catatan?.trim() ?? "";
    const nilai = kelompok.reduce((j, b) => j.plus(b.dpp), new Decimal(0)).minus(diskonBulan[i]).plus(pbjtBulan[i]).plus(ppnBulan[i]);
    pertama.total = i === bulan.length - 1 ? d(inv.total).minus(totalLain) : nilai;
    totalLain = totalLain.plus(nilai);
    hasil.push(...kelompok);
  });
  return hasil;
}

/** Nilai penjualan per bulan acara satu invoice (Σ DPP − Diskon + PBJT + PPN per bulan) — Dashboard & detail invoice. */
export function nilaiPerBulan(baris: BarisRincian[]): Map<string, Decimal> {
  const peta = new Map<string, Decimal>();
  for (const b of baris) peta.set(b.bulan, (peta.get(b.bulan) ?? new Decimal(0)).plus(b.total ?? 0));
  return peta;
}

/**
 * Invoice lintas bulan sebagai satu dokumen pengakuan per bulan acara (kartu Laporan penjualan menurut tanggal
 * acara): nilai = bagian bulan itu, tanggal acara = hari acara di bulan itu, dan uang yang sudah masuk
 * dialokasikan ke bulan paling awal dulu (DP menutup bagian yang lebih dulu dilayani).
 */
export function dokumenPerBulan(perBulan: Map<string, Decimal>, tanggalAcara: Date[], dibayar: NilaiUang) {
  let sisa = d(dibayar);
  return [...perBulan]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bulan, nilai]) => {
      const bayar = Decimal.max(0, Decimal.min(sisa, nilai));
      sisa = sisa.minus(bayar);
      return { bulan, grand_total: nilai, paid_amount: bayar, tanggalAcara: tanggalAcara.filter((t) => kunciBulan(t) === bulan) };
    });
}

/**
 * Apakah bagian bulan `bulan` invoice ini (atau seluruh invoice bila bulan kosong) punya hari acara di rentang
 * [dari, sampai] ("YYYY-MM-DD", kosong = tak terbatas). Invoice tanpa tanggal acara memakai tanggal invoice.
 */
export function acaraDalamRentang(tanggalAcara: Date[], tanggalInvoice: Date, dari: string, sampai: string, bulan?: string): boolean {
  const hari = (tanggalAcara.length ? tanggalAcara : [tanggalInvoice]).map(isoHari);
  return hari.some((h) => (!bulan || h.startsWith(bulan)) && (!dari || h >= dari) && (!sampai || h <= sampai));
}

/** Σ DPP − Diskon + PBJT + PPN − total, per invoice. Harus nol; dicetak di Excel bila tidak. */
export function selisihRincian(baris: BarisRincian[]): Decimal {
  return baris.reduce(
    (j, b) => j.plus(b.dpp).minus(b.diskon).plus(b.pbjt).plus(b.ppn).minus(b.total ?? 0),
    new Decimal(0),
  );
}

export type Ringkasan = {
  kunci: string;
  invoice: number;
  perJenis: Record<Jenis, Decimal>;
  diskon: Decimal;
  dasarPbjt: Decimal;
  pbjt: Decimal;
  ppn: Decimal;
  total: Decimal;
};

/**
 * Mengelompokkan baris rincian per pelanggan, per bulan, atau kunci lain.
 * Untuk tiap kelompok: Σ jenis − diskon + PBJT + PPN = total.
 */
export function ringkasPer(baris: BarisRincian[], kunci: (b: BarisRincian) => string): Ringkasan[] {
  const peta = new Map<string, Ringkasan & { nomor: Set<string> }>();
  for (const b of baris) {
    const k = kunci(b);
    let r = peta.get(k);
    if (!r) {
      r = {
        kunci: k,
        invoice: 0,
        nomor: new Set(),
        perJenis: Object.fromEntries(JENIS.map((j) => [j, new Decimal(0)])) as Record<Jenis, Decimal>,
        diskon: new Decimal(0),
        dasarPbjt: new Decimal(0),
        pbjt: new Decimal(0),
        ppn: new Decimal(0),
        total: new Decimal(0),
      };
      peta.set(k, r);
    }
    r.nomor.add(b.nomor);
    r.perJenis[b.jenis] = r.perJenis[b.jenis].plus(b.dpp);
    if (b.pajak === "PBJT") r.dasarPbjt = r.dasarPbjt.plus(b.dpp);
    r.diskon = r.diskon.plus(b.diskon);
    r.pbjt = r.pbjt.plus(b.pbjt);
    r.ppn = r.ppn.plus(b.ppn);
    r.total = r.total.plus(b.total ?? 0);
  }
  return [...peta.values()].map(({ nomor, ...r }) => ({ ...r, invoice: nomor.size }));
}
