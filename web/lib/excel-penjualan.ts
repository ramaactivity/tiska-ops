import "server-only";

import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Decimal } from "decimal.js";
import ExcelJS from "exceljs";

import { LABEL_CARA_BAYAR, LABEL_JENIS_BAYAR, LABEL_SAAT_BAYAR, type JenisBayar, type SaatBayar } from "./hitung/riwayat-bayar";
import { type KeadaanPengakuan, LABEL_PENGAKUAN, pengakuanDokumen } from "./pengakuan";
import { acaraDalamRentang, type BarisRincian, dokumenPerBulan, type InvoiceRincian, type Jenis, JENIS, labelBulan, nilaiPerBulan, type Ringkasan, rincianInvoice, ringkasPer, selisihRincian } from "./rincian-penjualan";
import { ringkasTanggalAcara } from "./tanggal";
import { d } from "./uang";

/* ==========================================================================
   LAPORAN PENJUALAN DALAM BENTUK EXCEL

   Berkas ini diserahkan ke orang yang MENJURNAL, bukan sekadar dibaca. Jadi
   tiap barisnya memecah nilainya menjadi pos-pos yang berbeda perlakuannya:

     penjualan        pendapatan jasa katering
     service charge   pendapatan jasa, pos tersendiri
     PB1              pajak daerah yang DIPUNGUT untuk disetorkan — utang,
                      bukan penghasilan
     PPN sewa alat    PPN atas baris sewa alat (D-039) — juga utang pajak
     delivery         pendapatan di luar dasar pungutan
     biaya tambahan   pendapatan di luar dasar pungutan

   KELIMANYA BERJUMLAH TEPAT TOTAL INVOICE. Itu bukan kebetulan melainkan
   rumusnya sendiri, dan itu yang membuat tiap baris bisa diperiksa sendiri
   tanpa menebak sisanya. Satu kolom pemeriksa ikut dicetak: kalau pernah ada
   selisih, ia terbaca di situ, bukan ditemukan berbulan-bulan kemudian.

   DIPISAH PER KEADAAN PENGAKUAN, satu lembar masing-masing. Penjualan yang
   sudah diakui dan yang masih proyeksi dijurnal berbeda; menaruhnya dalam
   satu daftar panjang menyerahkan pemilahan itu kepada orang yang membacanya.
   ========================================================================== */

/** Satu pembayaran yang menutup invoice itu, sudah berurutan (lib/hitung/riwayat-bayar). */
export type PembayaranLaporan = {
  tanggal: Date;
  nominal: string;
  nomor: string;
  kwitansi: string | null;
  cara: string;
  rekening: string | null;
  pph23: string;
  totalTransfer: string | null;
  ke: number;
  dari: number;
  jenis: JenisBayar;
  saat: SaatBayar | null;
  kumulatif: string;
  sisa: string;
};

/** Satu baris laporan, sebagaimana dikembalikan ambilLaporan(). */
export type BarisLaporan = {
  nomor: string;
  tanggal: Date;
  jatuhTempo: Date;
  tanggalAcara: Date[];
  tanggalBayar: Date | null;
  pelanggan: string;
  acara: string;
  penjualan: string;
  serviceCharge: string;
  pb1: string;
  ppn: string;
  delivery: string;
  biayaTambahan: string;
  pph23: string;
  total: string;
  dibayar: string;
  sisa: string;
  status?: string;
  statusLabel: string;
  pengakuan: KeadaanPengakuan;
  /** Riwayat pembayaran berurutan; kosong bila belum dibayar. */
  pembayaran?: PembayaranLaporan[];
};

export type Perusahaan = {
  nama: string;
  logo: ArrayBuffer | null;
};

const ABU = "FF6B7280";
const KOP = "FF1F3A2E";
const KOP_TEKS = "FFFFFFFF";
const GARIS = "FFD4D4D4";

/** Rupiah utuh: "Rp 7.605.000". Nol ditulis kosong supaya mata tidak lelah. */
const FORMAT_UANG = '"Rp" #,##0;[Red]-"Rp" #,##0;""';
const FORMAT_TANGGAL = "dd/mm/yyyy";

const KOLOM: { judul: string; lebar: number; jenis: "teks" | "uang" | "tanggal" }[] = [
  { judul: "No. Invoice", lebar: 17, jenis: "teks" },
  { judul: "Tanggal", lebar: 11, jenis: "tanggal" },
  { judul: "Customer", lebar: 32, jenis: "teks" },
  { judul: "Acara", lebar: 20, jenis: "teks" },
  { judul: "Tanggal acara", lebar: 20, jenis: "teks" },
  { judul: "Jatuh tempo", lebar: 11, jenis: "tanggal" },
  { judul: "Tanggal bayar terakhir", lebar: 12, jenis: "tanggal" },
  { judul: "Penjualan", lebar: 15, jenis: "uang" },
  { judul: "Service charge", lebar: 15, jenis: "uang" },
  { judul: "PB1", lebar: 14, jenis: "uang" },
  { judul: "PPN sewa alat", lebar: 14, jenis: "uang" },
  { judul: "Delivery", lebar: 13, jenis: "uang" },
  { judul: "Biaya tambahan", lebar: 15, jenis: "uang" },
  { judul: "Total invoice", lebar: 16, jenis: "uang" },
  { judul: "Selisih", lebar: 10, jenis: "uang" },
  { judul: "Terbayar", lebar: 15, jenis: "uang" },
  { judul: "PPh 23", lebar: 13, jenis: "uang" },
  { judul: "Sisa", lebar: 15, jenis: "uang" },
  { judul: "Status", lebar: 22, jenis: "teks" },
];

/** Huruf kolom Excel: 1 → A, 27 → AA. */
const hurufKolom = (n: number): string => (n <= 0 ? "" : hurufKolom(Math.floor((n - 1) / 26)) + String.fromCharCode(65 + ((n - 1) % 26)));

const KOLOM_TERAKHIR = hurufKolom(KOLOM.length);

/** Kolom riwayat bayar di ujung kanan lembar keadaan: Kali bayar, lalu Bayar n · Tgl / Nominal (permintaan Mas Reza). */
function kolomBayar(maks: number) {
  if (maks === 0) return [];
  return [
    { judul: "Kali bayar", lebar: 8, jenis: "angka" as const },
    ...Array.from({ length: maks }, (_, i) => [
      { judul: `Bayar ${i + 1} · Tgl`, lebar: 11, jenis: "tanggal" as const },
      { judul: `Bayar ${i + 1} · Nominal`, lebar: 15, jenis: "uang" as const },
    ]).flat(),
  ];
}

function isiBaris(b: BarisLaporan) {
  const pecahan = d(b.penjualan)
    .plus(d(b.serviceCharge))
    .plus(d(b.pb1))
    .plus(d(b.ppn))
    .plus(d(b.delivery))
    .plus(d(b.biayaTambahan));

  return [
    b.nomor,
    b.tanggal,
    b.pelanggan,
    b.acara,
    ringkasTanggalAcara(b.tanggalAcara) ?? "",
    b.jatuhTempo,
    b.tanggalBayar,
    Number(b.penjualan),
    Number(b.serviceCharge),
    Number(b.pb1),
    Number(b.ppn),
    Number(b.delivery),
    Number(b.biayaTambahan),
    Number(b.total),
    // Harus NOL pada setiap baris. Dicetak, bukan disembunyikan: pemeriksaan
    // yang hanya dijalankan di dalam kode tidak bisa dilihat oleh orang yang
    // menerima berkasnya.
    Number(pecahan.minus(d(b.total))),
    Number(b.dibayar),
    Number(b.pph23),
    Number(b.sisa),
    b.statusLabel,
  ];
}

function gambarKop(
  lembar: ExcelJS.Worksheet,
  buku: ExcelJS.Workbook,
  perusahaan: Perusahaan,
  judul: string,
  periode: string,
  dicetakOleh: string,
  kolomTerakhir: string = KOLOM_TERAKHIR,
): number {
  if (perusahaan.logo) {
    const gambar = buku.addImage({ buffer: perusahaan.logo as never, extension: "png" });
    lembar.addImage(gambar, { tl: { col: 0, row: 0 }, ext: { width: 120, height: 44 } });
    lembar.getRow(1).height = 36;
  }

  lembar.mergeCells(`C1:${kolomTerakhir}1`);
  lembar.getCell("C1").value = perusahaan.nama;
  lembar.getCell("C1").font = { bold: true, size: 13 };

  lembar.mergeCells(`C2:${kolomTerakhir}2`);
  lembar.getCell("C2").value = judul;
  lembar.getCell("C2").font = { bold: true, size: 11 };

  lembar.mergeCells(`C3:${kolomTerakhir}3`);
  lembar.getCell("C3").value = `Periode ${periode} · dicetak ${format(new Date(), "d MMMM yyyy HH:mm", { locale: localeId })} oleh ${dicetakOleh}`;
  lembar.getCell("C3").font = { size: 9, color: { argb: ABU } };

  return 5; // Baris kepala tabel.
}

function gambarTabel(lembar: ExcelJS.Worksheet, barisKepala: number, isi: BarisLaporan[], maksBayar: number) {
  const semuaKolom = [...KOLOM, ...kolomBayar(maksBayar)];
  const kepala = lembar.getRow(barisKepala);
  kepala.values = semuaKolom.map((k) => k.judul);
  kepala.font = { bold: true, color: { argb: KOP_TEKS } };
  kepala.height = 20;
  kepala.alignment = { vertical: "middle", wrapText: true };

  for (let i = 1; i <= semuaKolom.length; i++) {
    kepala.getCell(i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: KOP } };
  }

  for (const b of isi) {
    const bayar = b.pembayaran ?? [];
    const baris = lembar.addRow([
      ...isiBaris(b),
      ...(maksBayar > 0 ? [bayar.length, ...bayar.flatMap((p) => [p.tanggal, Number(p.nominal)])] : []),
    ]);

    for (let i = 1; i <= semuaKolom.length; i++) {
      const sel = baris.getCell(i);
      sel.border = {
        top: { style: "hair", color: { argb: GARIS } },
        bottom: { style: "hair", color: { argb: GARIS } },
        left: { style: "hair", color: { argb: GARIS } },
        right: { style: "hair", color: { argb: GARIS } },
      };
    }

    // Selisih yang bukan nol diberi warna. Kalau suatu saat muncul, ia harus
    // menarik perhatian tanpa perlu dicari.
    const selisih = baris.getCell(15);
    if (Number(selisih.value) !== 0) {
      selisih.font = { bold: true, color: { argb: "FFB91C1C" } };
    }
  }

  const total = (kunci: keyof BarisLaporan) =>
    Number(isi.reduce((j, b) => j.plus(d(b[kunci] as string)), d(0)));

  const barisTotal = lembar.addRow([
    "TOTAL",
    null,
    `${isi.length} invoice`,
    null,
    null,
    null,
    null,
    total("penjualan"),
    total("serviceCharge"),
    total("pb1"),
    total("ppn"),
    total("delivery"),
    total("biayaTambahan"),
    total("total"),
    null,
    total("dibayar"),
    total("pph23"),
    total("sisa"),
    null,
  ]);
  barisTotal.font = { bold: true };
  for (let i = 1; i <= semuaKolom.length; i++) {
    barisTotal.getCell(i).border = { top: { style: "thin", color: { argb: KOP } } };
  }

  semuaKolom.forEach((k, i) => {
    const kolom = lembar.getColumn(i + 1);
    kolom.width = k.lebar;
    if (k.jenis === "uang") {
      kolom.numFmt = FORMAT_UANG;
      kolom.alignment = { horizontal: "right" };
    }
    if (k.jenis === "tanggal") {
      kolom.numFmt = FORMAT_TANGGAL;
      kolom.alignment = { horizontal: "center" };
    }
  });

  // Kepala tabel dibekukan dan diberi saringan, supaya berkas ratusan baris
  // tetap bisa dibaca tanpa kehilangan nama kolomnya.
  lembar.views = [{ state: "frozen", ySplit: barisKepala }];
  lembar.autoFilter = {
    from: { row: barisKepala, column: 1 },
    to: { row: barisKepala + isi.length, column: semuaKolom.length },
  };
}

/* ==========================================================================
   LEMBAR RINCIAN, PER PELANGGAN, PER BULAN (permintaan Mas Reza, D-222)

   Rincian meniru lembar kerja Mas Reza: satu baris per menu, kolom
   No. Faktur … Catatan dalam urutannya, ditambah Jenis, Dasar pajak, dan
   Total invoice untuk menyaring & mencocokkan. Baris total di atas kepala
   tabel memakai SUBTOTAL, jadi ikut berubah saat tabel disaring: saring satu
   pelanggan atau jenis "Makanan & minuman", totalnya hanya baris itu.
   ========================================================================== */

/** tanpaTotal: angka berjalan (kumulatif, sisa) yang tidak bermakna bila dijumlah. */
type Kolom = { judul: string; lebar: number; jenis: "teks" | "uang" | "tanggal" | "angka"; tanpaTotal?: boolean };

const KOLOM_RINCIAN: Kolom[] = [
  { judul: "No. Faktur / Order", lebar: 19, jenis: "teks" },
  { judul: "Tanggal invoice", lebar: 12, jenis: "tanggal" },
  { judul: "Tanggal pesanan", lebar: 12, jenis: "tanggal" },
  { judul: "Pelanggan", lebar: 30, jenis: "teks" },
  { judul: "Uraian", lebar: 48, jenis: "teks" },
  { judul: "Nilai penjualan (DPP)", lebar: 17, jenis: "uang" },
  { judul: "Diskon", lebar: 13, jenis: "uang" },
  { judul: "PB1 / PBJT", lebar: 14, jenis: "uang" },
  { judul: "PPN", lebar: 13, jenis: "uang" },
  { judul: "Catatan", lebar: 36, jenis: "teks" },
  { judul: "Jenis", lebar: 18, jenis: "teks" },
  { judul: "Dasar pajak", lebar: 11, jenis: "teks" },
  { judul: "Total invoice", lebar: 16, jenis: "uang" },
  // Di ujung kanan supaya kolom lama tidak bergeser (permintaan Mas Reza, 10 Des 2026).
  { judul: "Bulan diakui (bulan acara)", lebar: 17, jenis: "teks" },
  { judul: "Dasar tanggal", lebar: 26, jenis: "teks" },
];

const ZEBRA = "FFF5F6F8";
const MERAH = "FFB91C1C";
const huruf = (i: number) => String.fromCharCode(64 + i);

/** Kepala tabel, lebar & format kolom, saringan, dan baris total SUBTOTAL di atasnya. */
function siapkanTabel(lembar: ExcelJS.Worksheet, kolom: Kolom[], barisKepala: number, jumlahBaris: number, labelTotal: { kolom: number; teks: string }) {
  const kepala = lembar.getRow(barisKepala);
  kepala.values = kolom.map((k) => k.judul);
  kepala.font = { bold: true, color: { argb: KOP_TEKS } };
  kepala.height = 30;
  kepala.alignment = { vertical: "middle", wrapText: true };
  kolom.forEach((k, i) => {
    kepala.getCell(i + 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: KOP } };
    const c = lembar.getColumn(i + 1);
    c.width = k.lebar;
    if (k.jenis === "uang") c.numFmt = FORMAT_UANG;
    if (k.jenis === "tanggal") c.numFmt = FORMAT_TANGGAL;
  });

  const awal = barisKepala + 1;
  const akhir = Math.max(awal, barisKepala + jumlahBaris);
  const total = lembar.getRow(barisKepala - 1);
  total.getCell(labelTotal.kolom).value = labelTotal.teks;
  kolom.forEach((k, i) => {
    if ((k.jenis !== "uang" && k.jenis !== "angka") || k.tanpaTotal) return;
    const h = huruf(i + 1);
    const sel = total.getCell(i + 1);
    // Hasil ikut disimpan supaya pratinjau (WA, iPhone) yang tidak menghitung rumus tetap menampilkan angkanya.
    let hasil = 0;
    for (let r = awal; r <= akhir; r++) hasil += Number(lembar.getRow(r).getCell(i + 1).value) || 0;
    sel.value = { formula: `SUBTOTAL(9,${h}${awal}:${h}${akhir})`, result: hasil };
    sel.numFmt = k.jenis === "uang" ? FORMAT_UANG : "#,##0";
  });
  total.font = { bold: true };

  lembar.views = [{ state: "frozen", ySplit: barisKepala }];
  lembar.autoFilter = { from: { row: barisKepala, column: 1 }, to: { row: akhir, column: kolom.length } };
}

function lembarRincian(buku: ExcelJS.Workbook, a: ArgumenBuku, invoice: InvoiceRincian[]) {
  const lembar = buku.addWorksheet("Rincian penjualan", { properties: { defaultRowHeight: 16 } });
  const kepala = gambarKop(lembar, buku, a.perusahaan, "Rincian Penjualan per Menu", a.periode, a.dicetakOleh, huruf(KOLOM_RINCIAN.length)) + 1;

  // Dasar tanggal acara: hanya bagian bulan yang punya hari acara di periode (invoice lintas bulan bisa masuk sebagian).
  const r = a.rentangAcara;
  const perInvoice = invoice.map((inv) => {
    const baris = rincianInvoice(inv);
    return r ? baris.filter((b) => acaraDalamRentang(inv.tanggalAcara, inv.tanggal, r.dari, r.sampai, inv.tanggalAcara.length ? b.bulan : undefined)) : baris;
  });
  const meleset = invoice.filter((_, i) => !selisihRincian(perInvoice[i]).isZero()).map((t) => t.nomor);

  // Pemeriksa dicetak, bukan hanya dites: penerima berkas bisa melihat sendiri bahwa rinciannya utuh.
  const catatan = lembar.getCell(`A${kepala - 2}`);
  lembar.mergeCells(`A${kepala - 2}:${huruf(KOLOM_RINCIAN.length)}${kepala - 2}`);
  catatan.value =
    meleset.length === 0
      ? `${invoice.length} invoice (tanpa yang batal). Tiap invoice: jumlah DPP − Diskon + PBJT + PPN = Total invoice. Diskon, PBJT, PPN, Catatan & Total ditulis sekali di baris pertama invoice. Tanggal pesanan = tanggal saji baris. Invoice yang acaranya lintas bulan dibagi per bulan acara: Total ditulis per bagian bulan, dan layanan/delivery/diskon/pajaknya dibagi sebanding nilai menu.`
      : `PERIKSA: rincian tidak sama dengan total invoice di ${meleset.join(", ")}.`;
  catatan.font = { italic: true, size: 9, color: { argb: meleset.length === 0 ? ABU : MERAH }, bold: meleset.length > 0 };

  // Kepala ditulis DULU: addRow() menambah di bawah baris terakhir yang terisi, jadi tanpa ini
  // baris data pertama jatuh ke baris total & kepala lalu tertimpa.
  lembar.getRow(kepala).values = KOLOM_RINCIAN.map((k) => k.judul);
  let jumlah = 0;
  perInvoice.forEach((baris, i) => {
    for (const b of baris) {
      const r = lembar.addRow([
        b.nomor,
        b.tanggal,
        b.tanggalPesanan,
        b.pelanggan,
        b.uraian,
        b.dpp.toNumber(),
        b.diskon.toNumber(),
        b.pbjt.toNumber(),
        b.ppn.toNumber(),
        b.catatan.replace(/\s*\n+\s*/g, " / "),
        b.jenis,
        b.pajak,
        b.total?.toNumber() ?? null,
        labelBulan(b.bulan),
        b.dasarTanggal,
      ]);
      jumlah++;
      // Pita selang-seling per invoice: baris satu faktur terbaca sebagai satu kelompok.
      if (i % 2 === 1) {
        for (let k = 1; k <= KOLOM_RINCIAN.length; k++) {
          r.getCell(k).fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
        }
      }
    }
  });

  siapkanTabel(lembar, KOLOM_RINCIAN, kepala, jumlah, { kolom: 5, teks: "Total (mengikuti saringan)" });
  return perInvoice.flat();
}

function lembarRingkasan(buku: ExcelJS.Workbook, a: ArgumenBuku, nama: string, judulKunci: string, isi: Ringkasan[], keterangan = "") {
  const lembar = buku.addWorksheet(nama, { properties: { defaultRowHeight: 16 } });
  const kolom: Kolom[] = [
    { judul: judulKunci, lebar: 32, jenis: "teks" },
    { judul: "Jumlah invoice", lebar: 10, jenis: "angka" },
    ...JENIS.map((j): Kolom => ({ judul: j, lebar: 16, jenis: "uang" })),
    { judul: "Diskon", lebar: 14, jenis: "uang" },
    { judul: "Dasar PBJT", lebar: 16, jenis: "uang" },
    { judul: "PB1 / PBJT", lebar: 15, jenis: "uang" },
    { judul: "PPN", lebar: 14, jenis: "uang" },
    { judul: "Total", lebar: 17, jenis: "uang" },
  ];
  const kepala = gambarKop(lembar, buku, a.perusahaan, `Penjualan ${nama.toLowerCase()}`, a.periode, a.dicetakOleh, huruf(kolom.length)) + 1;

  const catatan = lembar.getCell(`A${kepala - 2}`);
  lembar.mergeCells(`A${kepala - 2}:${huruf(kolom.length)}${kepala - 2}`);
  catatan.value =
    `Dari lembar Rincian penjualan. Makanan & minuman + Sewa alat + Layanan + Delivery Fee + Biaya tambahan − Diskon + PBJT + PPN = Total. Dasar PBJT = baris yang dikenai PBJT.${keterangan ? ` ${keterangan}` : ""}`;
  catatan.font = { italic: true, size: 9, color: { argb: ABU } };

  lembar.getRow(kepala).values = kolom.map((k) => k.judul); // lihat catatan di lembarRincian
  for (const r of isi) {
    lembar.addRow([
      r.kunci,
      r.invoice,
      ...JENIS.map((j) => r.perJenis[j].toNumber()),
      r.diskon.toNumber(),
      r.dasarPbjt.toNumber(),
      r.pbjt.toNumber(),
      r.ppn.toNumber(),
      r.total.toNumber(),
    ]);
  }
  siapkanTabel(lembar, kolom, kepala, isi.length, { kolom: 1, teks: "Total (mengikuti saringan)" });
}

const KOLOM_SEWA: Kolom[] = [
  { judul: "No. Faktur / Order", lebar: 19, jenis: "teks" },
  { judul: "Tanggal invoice", lebar: 12, jenis: "tanggal" },
  { judul: "Tanggal pesanan", lebar: 12, jenis: "tanggal" },
  { judul: "Pelanggan", lebar: 30, jenis: "teks" },
  { judul: "Uraian", lebar: 52, jenis: "teks" },
  { judul: "Nilai sewa (DPP)", lebar: 17, jenis: "uang" },
  { judul: "Dasar pajak", lebar: 11, jenis: "teks" },
  { judul: "PPN", lebar: 13, jenis: "uang" },
];

/**
 * Sewa alat dipisah sendiri (Rama, 20 Nov): perlakuan pajaknya berbeda dari makanan (PPN, bukan PBJT).
 * PPN invoice ditulis di baris sewa pertama invoice itu — PPN hanya dikenakan pada baris sewa (D-039).
 */
function lembarSewa(buku: ExcelJS.Workbook, a: ArgumenBuku, semua: BarisRincian[]) {
  const lembar = buku.addWorksheet("Sewa alat", { properties: { defaultRowHeight: 16 } });
  const kepala = gambarKop(lembar, buku, a.perusahaan, "Sewa Alat", a.periode, a.dicetakOleh, huruf(KOLOM_SEWA.length)) + 1;

  const ppnInvoice = new Map(semua.filter((b) => b.total !== null).map((b) => [b.nomor, b.ppn]));
  const sewa = semua.filter((b) => b.jenis === "Sewa alat");

  const catatan = lembar.getCell(`A${kepala - 2}`);
  lembar.mergeCells(`A${kepala - 2}:${huruf(KOLOM_SEWA.length)}${kepala - 2}`);
  catatan.value =
    "Baris section Sewa alat, ditambah baris yang nama/judul kelompoknya menyebut \"sewa\". Dasar pajak menunjukkan pungutan yang tertagih di invoicenya (PPN, PBJT, atau tidak ada).";
  catatan.font = { italic: true, size: 9, color: { argb: ABU } };

  lembar.getRow(kepala).values = KOLOM_SEWA.map((k) => k.judul); // lihat catatan di lembarRincian
  const sudah = new Set<string>();
  for (const b of sewa) {
    const pertama = !sudah.has(b.nomor);
    sudah.add(b.nomor);
    lembar.addRow([b.nomor, b.tanggal, b.tanggalPesanan, b.pelanggan, b.uraian, b.dpp.toNumber(), b.pajak, pertama ? (ppnInvoice.get(b.nomor)?.toNumber() ?? 0) : 0]);
  }
  siapkanTabel(lembar, KOLOM_SEWA, kepala, sewa.length, { kolom: 5, teks: "Total (mengikuti saringan)" });
}

const KOLOM_RIWAYAT: Kolom[] = [
  { judul: "Tanggal bayar", lebar: 12, jenis: "tanggal" },
  { judul: "No. Payment", lebar: 16, jenis: "teks" },
  { judul: "No. Kwitansi", lebar: 16, jenis: "teks" },
  { judul: "Pelanggan", lebar: 30, jenis: "teks" },
  { judul: "No. Invoice", lebar: 18, jenis: "teks" },
  { judul: "Acara", lebar: 28, jenis: "teks" },
  { judul: "Tanggal acara", lebar: 20, jenis: "teks" },
  { judul: "Pembayaran ke-", lebar: 11, jenis: "teks" },
  { judul: "Jenis", lebar: 15, jenis: "teks" },
  { judul: "Saat dibayar", lebar: 14, jenis: "teks" },
  { judul: "Cara bayar", lebar: 13, jenis: "teks" },
  { judul: "Rekening / Kas", lebar: 20, jenis: "teks" },
  { judul: "Nominal untuk invoice ini", lebar: 17, jenis: "uang" },
  { judul: "PPh 23", lebar: 13, jenis: "uang" },
  { judul: "Total transfer (bila untuk beberapa invoice)", lebar: 17, jenis: "uang", tanpaTotal: true },
  { judul: "Terbayar s.d. pembayaran ini", lebar: 17, jenis: "uang", tanpaTotal: true },
  { judul: "Sisa sesudahnya", lebar: 16, jenis: "uang", tanpaTotal: true },
  { judul: "Total invoice", lebar: 16, jenis: "uang", tanpaTotal: true },
];

/**
 * Riwayat pembayaran (permintaan Mas Reza, 7 Des 2026): satu baris per pembayaran per invoice, untuk dijurnal &
 * disaring. "Saat dibayar" memisahkan uang muka (sebelum acara) dari pelunasan piutang (sesudah acara). Seluruh
 * riwayat invoice di laporan ikut, termasuk pembayaran di luar periode, supaya cerita tiap invoice utuh.
 */
function lembarRiwayat(buku: ExcelJS.Workbook, a: ArgumenBuku) {
  const lembar = buku.addWorksheet("Riwayat pembayaran", { properties: { defaultRowHeight: 16 } });
  const akhir = huruf(KOLOM_RIWAYAT.length);
  const kepala = gambarKop(lembar, buku, a.perusahaan, "Riwayat Pembayaran per Invoice", a.periode, a.dicetakOleh, akhir) + 1;

  const invoice = a.baris
    .filter((b) => b.status !== "cancelled" && (b.pembayaran?.length ?? 0) > 0)
    .sort((x, y) => x.tanggal.getTime() - y.tanggal.getTime() || x.nomor.localeCompare(y.nomor));
  // Pemeriksa: jumlah nominal per invoice harus sama dengan kolom Terbayar di lembar keadaan.
  const meleset = invoice.filter((b) => !b.pembayaran!.reduce((j, p) => j.plus(d(p.nominal)), d(0)).eq(d(b.dibayar))).map((b) => b.nomor);

  const catatan = lembar.getCell(`A${kepala - 2}`);
  lembar.mergeCells(`A${kepala - 2}:${akhir}${kepala - 2}`);
  catatan.value =
    meleset.length === 0
      ? `${invoice.length} invoice berpembayaran (tanpa yang batal). Jenis: pembayaran pertama = DP (Lunas sekaligus bila langsung menutup semua), yang menutup sisa = Pelunasan, di antaranya = Cicilan. Sebelum acara = uang muka; sesudah acara = pelunasan piutang.`
      : `PERIKSA: jumlah pembayaran tidak sama dengan kolom Terbayar di ${meleset.join(", ")}.`;
  catatan.font = { italic: true, size: 9, color: { argb: meleset.length === 0 ? ABU : MERAH }, bold: meleset.length > 0 };

  lembar.getRow(kepala).values = KOLOM_RIWAYAT.map((k) => k.judul); // lihat catatan di lembarRincian
  let jumlah = 0;
  invoice.forEach((b, i) => {
    for (const p of b.pembayaran!) {
      const r = lembar.addRow([
        p.tanggal,
        p.nomor,
        p.kwitansi ?? "",
        b.pelanggan,
        b.nomor,
        b.acara,
        ringkasTanggalAcara(b.tanggalAcara) ?? "",
        `${p.ke} dari ${p.dari}`,
        LABEL_JENIS_BAYAR[p.jenis],
        p.saat ? LABEL_SAAT_BAYAR[p.saat] : "",
        LABEL_CARA_BAYAR[p.cara] ?? p.cara,
        p.rekening ?? "",
        Number(p.nominal),
        Number(p.pph23),
        p.totalTransfer === null ? null : Number(p.totalTransfer),
        Number(p.kumulatif),
        Number(p.sisa),
        Number(b.total),
      ]);
      jumlah++;
      if (i % 2 === 1) {
        for (let k = 1; k <= KOLOM_RIWAYAT.length; k++) r.getCell(k).fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      }
    }
  });
  siapkanTabel(lembar, KOLOM_RIWAYAT, kepala, jumlah, { kolom: 4, teks: "Total (mengikuti saringan)" });
}

/**
 * Lembar keadaan dengan invoice lintas bulan dipecah satu baris per bulan acara (Rama, 10 Des 2026) — rumus
 * sama dengan kartu Laporan penjualan (D-264): nilai tiap kolom dari lembar Rincian bulan itu, keadaan dari
 * hari acara bulan itu, dan pembayaran menutup bulan paling awal dulu (Bayar n ikut terpecah). Dengan
 * `rentang` (laporan menurut tanggal acara) hanya bulan yang masuk rentang yang ditulis.
 */
export function pecahPerBulanAcara(baris: BarisLaporan[], rincian: InvoiceRincian[], rentang?: { dari: string; sampai: string }): BarisLaporan[] {
  const perNomor = new Map(rincian.map((inv) => [inv.nomor, inv]));
  return baris.flatMap((b) => {
    const inv = perNomor.get(b.nomor);
    const semua = inv ? rincianInvoice(inv) : [];
    const perBulan = nilaiPerBulan(semua);
    if (perBulan.size <= 1) return [b];

    const bulan = dokumenPerBulan(perBulan, b.tanggalAcara, b.dibayar);
    const antre = (b.pembayaran ?? []).map((p) => ({ p, sisa: d(p.nominal) }));
    const dibayar = d(b.dibayar);
    let pphLain = new Decimal(0);
    return bulan.flatMap((m, i) => {
      // Pembayaran dialokasikan untuk SEMUA bulan, juga yang di luar rentang, supaya bulan berikutnya menerima sisanya.
      let butuh = m.paid_amount;
      const bayar: PembayaranLaporan[] = [];
      for (const a of antre) {
        if (butuh.lte(0)) break;
        const ambil = Decimal.min(a.sisa, butuh);
        if (ambil.lte(0)) continue;
        a.sisa = a.sisa.minus(ambil);
        butuh = butuh.minus(ambil);
        bayar.push({ ...a.p, nominal: ambil.toString() });
      }
      const pph = i === bulan.length - 1 ? d(b.pph23).minus(pphLain) : dibayar.gt(0) ? d(b.pph23).times(m.paid_amount).dividedBy(dibayar).toDecimalPlaces(2) : d(0);
      pphLain = pphLain.plus(pph);
      if (rentang && !acaraDalamRentang(b.tanggalAcara, b.tanggal, rentang.dari, rentang.sampai, m.bulan)) return [];

      const isi = semua.filter((r) => r.bulan === m.bulan);
      const dpp = (...jenis: Jenis[]) => isi.filter((r) => jenis.includes(r.jenis)).reduce((j, r) => j.plus(r.dpp), new Decimal(0));
      const jumlah = (ambil: (r: BarisRincian) => Decimal) => isi.reduce((j, r) => j.plus(ambil(r)), new Decimal(0));
      return [
        {
          ...b,
          tanggalAcara: m.tanggalAcara,
          tanggalBayar: bayar.length ? bayar[bayar.length - 1].tanggal : null,
          pembayaran: bayar,
          // Kolom yang sama dengan baris utuh: diskon ikut Biaya tambahan (minus), persis seperti invoice_charges.
          penjualan: dpp("Makanan & minuman", "Sewa alat").toString(),
          serviceCharge: dpp("Layanan").toString(),
          pb1: jumlah((r) => r.pbjt).toString(),
          ppn: jumlah((r) => r.ppn).toString(),
          delivery: dpp("Delivery Fee").toString(),
          biayaTambahan: dpp("Biaya tambahan").minus(jumlah((r) => r.diskon)).toString(),
          pph23: pph.toFixed(2),
          total: m.grand_total.toString(),
          dibayar: m.paid_amount.toString(),
          sisa: m.grand_total.minus(m.paid_amount).toString(),
          statusLabel: `${b.statusLabel} · bagian ${labelBulan(m.bulan)}`,
          pengakuan: pengakuanDokumen(m).keadaan,
        },
      ];
    });
  });
}

type ArgumenBuku = {
  baris: BarisLaporan[];
  /** Invoice beserta menunya; bila diisi, tiga lembar rincian ditaruh paling depan. */
  rincian?: InvoiceRincian[];
  periode: string;
  perusahaan: Perusahaan;
  dicetakOleh: string;
  /** Laporan disaring menurut tanggal acara ("YYYY-MM-DD", kosong = tak terbatas): Rincian hanya memuat bagian bulan di periode itu. */
  rentangAcara?: { dari: string; sampai: string };
  /** Lembar keadaan memecah invoice lintas bulan per bulan acara (bawaan di pengaturan unduhan); butuh `rincian`. */
  bagiLintasBulan?: boolean;
};

const URUTAN: KeadaanPengakuan[] = ["diakui", "uang_muka", "diterima_di_muka", "proyeksi"];

/** Satu kalimat yang menjelaskan cara menjurnal keadaan itu. */
const PENJELASAN: Record<KeadaanPengakuan, string> = {
  diakui: "Acaranya sudah terjadi. Penjualan diakui; sisanya piutang.",
  uang_muka:
    "Acaranya belum terjadi dan belum lunas. Uang yang masuk adalah uang muka — utang, bukan penghasilan.",
  diterima_di_muka:
    "Acaranya belum terjadi dan sudah lunas. Seluruhnya pendapatan diterima di muka — utang sampai acaranya berjalan.",
  proyeksi: "Acaranya belum terjadi dan belum ada uang masuk. Belum dijurnal sebagai apa pun.",
};

export async function buatBukuPenjualan(argumen: ArgumenBuku): Promise<ExcelJS.Workbook> {
  const buku = new ExcelJS.Workbook();
  buku.creator = argumen.perusahaan.nama;
  buku.created = new Date();

  if (argumen.rincian) {
    const semua = lembarRincian(buku, argumen, argumen.rincian);
    lembarRiwayat(buku, argumen);
    lembarSewa(buku, argumen, semua);
    const perPelanggan = ringkasPer(semua, (b) => b.pelanggan).sort((x, y) => y.total.comparedTo(x.total));
    lembarRingkasan(buku, argumen, "Per pelanggan", "Pelanggan", perPelanggan);
    // Dua lembar per bulan untuk dicek silang (Mas Reza, 10 Des 2026): bulan acara = pengakuan penjualan & PBJT,
    // bulan invoice = penagihan & laporan sales. Jumlah keduanya sama; yang berbeda hanya bulan tempatnya.
    // Kunci "2026-11" supaya urut; tanggal invoice disimpan tengah malam UTC, jadi bulannya dibaca dari UTC.
    const perBulan = (kunci: (b: BarisRincian) => string) =>
      ringkasPer(semua, kunci)
        .sort((x, y) => x.kunci.localeCompare(y.kunci))
        .map((r) => ({ ...r, kunci: labelBulan(r.kunci) }));
    lembarRingkasan(buku, argumen, "Per bulan (acara)", "Bulan acara", perBulan((b) => b.bulan),
      "Bulan acara = bulan tanggal saji tiap baris; invoice lintas bulan dibagi ke bulan-bulannya. Dasar pengakuan penjualan & PBJT.");
    lembarRingkasan(buku, argumen, "Per bulan (invoice)", "Bulan invoice", perBulan((b) => b.tanggal.toISOString().slice(0, 7)),
      "Bulan invoice = bulan tanggal invoice terbit. Untuk penagihan & laporan sales; jumlahnya sama dengan lembar Per bulan (acara).");
  }

  // Invoice batal bukan penjualan: tidak masuk lembar keadaan, sama dengan kartu laporan & lembar Rincian.
  const hidup = argumen.baris.filter((b) => b.status !== "cancelled");
  const keadaanBaris = argumen.bagiLintasBulan && argumen.rincian ? pecahPerBulanAcara(hidup, argumen.rincian, argumen.rentangAcara) : hidup;
  const adaPecahan = keadaanBaris.some((b) => !hidup.includes(b));

  // Kolom Bayar n sebanyak pembayaran terbanyak di berkas ini, sama di keempat lembar keadaan.
  const maksBayar = Math.max(0, ...keadaanBaris.map((b) => b.pembayaran?.length ?? 0));
  const kolomAkhir = hurufKolom(KOLOM.length + kolomBayar(maksBayar).length);

  for (const keadaan of URUTAN) {
    const isi = keadaanBaris.filter((b) => b.pengakuan === keadaan);

    // Lembar kosong TETAP DIBUAT. Lembar yang hilang terbaca sebagai
    // "laporannya tidak lengkap"; lembar kosong yang menyebutkan sendiri
    // bahwa memang tidak ada isinya tidak menimbulkan pertanyaan.
    const lembar = buku.addWorksheet(LABEL_PENGAKUAN[keadaan], {
      properties: { defaultRowHeight: 16 },
    });

    const barisKepala = gambarKop(
      lembar,
      buku,
      argumen.perusahaan,
      `Laporan Penjualan — ${LABEL_PENGAKUAN[keadaan]}`,
      argumen.periode,
      argumen.dicetakOleh,
      kolomAkhir,
    );

    lembar.mergeCells(`A${barisKepala - 1}:${kolomAkhir}${barisKepala - 1}`);
    lembar.getCell(`A${barisKepala - 1}`).value =
      PENJELASAN[keadaan] + (adaPecahan ? " Invoice yang acaranya lintas bulan ditulis per bulan acara (Status: \"bagian <bulan>\")." : "");
    lembar.getCell(`A${barisKepala - 1}`).font = { italic: true, size: 9, color: { argb: ABU } };

    gambarTabel(lembar, barisKepala, isi, maksBayar);
  }

  return buku;
}
