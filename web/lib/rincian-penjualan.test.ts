import type { Decimal } from "decimal.js";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import { type BarisLaporan, buatBukuPenjualan, type PembayaranLaporan, pecahPerBulanAcara } from "./excel-penjualan";
import { acaraDalamRentang, dokumenPerBulan, type InvoiceRincian, nilaiPerBulan, rincianInvoice, ringkasPer, selisihRincian } from "./rincian-penjualan";
import { d, hitungTotalDokumen } from "./uang";

const tgl = (s: string) => new Date(`${s}T00:00:00Z`);

const menu = (nama: string, qty: number, price: number, lain: Partial<InvoiceRincian["items"][number]> = {}) => ({
  nama,
  qty: String(qty),
  pax: null,
  day: "1",
  price: String(price),
  isCompliment: false,
  chargePb1: true,
  chargePpn: false,
  kind: null,
  sessionDate: null,
  anak: [],
  ...lain,
});

/** Invoice yang memuat semua bentuk baris; totalnya dari rumus invoice aplikasi (satu sumber). */
function invoiceLengkap(pb1Enabled = true): InvoiceRincian {
  const items = [
    // Paket berharga + isi paket tanpa harga → satu baris.
    menu("Indonesian Buffet", 150, 115_000, { anak: [menu("Nasi Putih", 0, 0), menu("Ayam Bakar", 0, 0)] }),
    // Judul kelompok bernilai nol + anak berharga → anak saja, berawalan nama kelompok.
    menu("GUBUKAN/ STALL", 1, 0, { anak: [menu("Bakwan Malang", 75, 39_500)] }),
    // Hari × pax.
    menu("Lunch Box", 1, 48_500, { day: "3", pax: 130 }),
    menu("Tumpeng Mini", 1, 50_000, { isCompliment: true }),
    menu("Kursi Tiffany", 50, 25_000, { kind: "alat", chargePb1: false, chargePpn: true }),
  ];
  const biaya = [
    { label: "Tim servis tambahan", amount: "350000" },
    { label: "Diskon", amount: "-25000" },
    { label: "Pembulatan", amount: "-375" },
  ];
  const hasil = hitungTotalDokumen({
    items: items.map((i) => ({
      qty: i.qty,
      pax: i.pax,
      day: i.day,
      price: i.price,
      is_compliment: i.isCompliment,
      charge_pb1: i.chargePb1,
      charge_ppn: i.chargePpn,
      charge_service: !i.chargePpn,
      children: i.anak.map((a) => ({ qty: a.qty, price: a.price, pax: a.pax, day: a.day })),
    })),
    service_charge_percent: 15,
    pb1_enabled: pb1Enabled,
    pb1_percent: 10,
    ppn_percent: 11,
    delivery_amount: 250_000,
    biaya_tambahan: biaya,
  });
  return {
    nomor: "INV/TC/2611/001",
    tanggal: tgl("2026-11-02"),
    tanggalAcara: [tgl("2026-11-10"), tgl("2026-11-11")],
    pelanggan: "Ibu Evi",
    catatan: "PO 123\nbayar transfer",
    pb1Enabled,
    pb1: hasil.pb1_amount.toString(),
    ppn: hasil.ppn_amount.toString(),
    serviceCharge: hasil.service_charge_amount.toString(),
    serviceLabel: null,
    delivery: "250000",
    total: hasil.nett_total.toString(),
    items,
    biaya,
  };
}

describe("rincian penjualan per menu (format Mas Reza)", () => {
  it("satu baris per menu berharga, lalu layanan, delivery fee, biaya tambahan", () => {
    const b = rincianInvoice(invoiceLengkap());
    expect(b.map((x) => x.uraian)).toEqual([
      "Indonesian Buffet (150 x 115.000)",
      "GUBUKAN/ STALL - Bakwan Malang (75 x 39.500)",
      "Lunch Box (3 x 130 x 48.500)",
      "Tumpeng Mini (compliment)",
      "Kursi Tiffany (50 x 25.000)",
      "Layanan",
      "Delivery Fee",
      "Tim servis tambahan",
    ]);
    expect(b.map((x) => x.jenis)).toEqual([
      "Makanan & minuman",
      "Makanan & minuman",
      "Makanan & minuman",
      "Makanan & minuman",
      "Sewa alat",
      "Layanan",
      "Delivery Fee",
      "Biaya tambahan",
    ]);
    expect(b.map((x) => x.pajak)).toEqual(["PBJT", "PBJT", "PBJT", "", "PPN", "", "", ""]);
    expect(b[2].dpp.toNumber()).toBe(3 * 130 * 48_500);
    expect(b[3].dpp.toNumber()).toBe(0);
  });

  it("diskon, PBJT, PPN, catatan & total hanya di baris pertama invoice", () => {
    const b = rincianInvoice(invoiceLengkap());
    expect(b[0].diskon.toNumber()).toBe(25_375);
    expect(b[0].pbjt.toNumber()).toBeGreaterThan(0);
    expect(b[0].ppn.toNumber()).toBe(137_500);
    expect(b[0].catatan).toBe("PO 123\nbayar transfer");
    expect(b[0].total).not.toBeNull();
    for (const x of b.slice(1)) {
      expect([x.diskon.toNumber(), x.pbjt.toNumber(), x.ppn.toNumber(), x.catatan, x.total]).toEqual([0, 0, 0, "", null]);
    }
  });

  it("Σ DPP − Diskon + PBJT + PPN tepat sama dengan total invoice", () => {
    expect(selisihRincian(rincianInvoice(invoiceLengkap())).toNumber()).toBe(0);
    expect(selisihRincian(rincianInvoice(invoiceLengkap(false))).toNumber()).toBe(0);
  });

  it("dasar PBJT = baris kena PBJT; tanpa PBJT di invoice tidak ada yang ditandai", () => {
    const b = rincianInvoice(invoiceLengkap());
    const dasar = b.filter((x) => x.pajak === "PBJT").reduce((j, x) => j + x.dpp.toNumber(), 0);
    expect(b[0].pbjt.toNumber()).toBe(Math.round(dasar * 0.1));
    expect(rincianInvoice(invoiceLengkap(false)).some((x) => x.pajak === "PBJT")).toBe(false);
  });

  it("sewa yang diketik sebagai menu (judul kelompok 'SEWA …') tetap terpisah sebagai Sewa alat", () => {
    const inv = invoiceLengkap();
    inv.items = [
      menu("SEWA PERALATAN MAKAN STANDARD", 0, 0, { anak: [menu("Mangkok baso", 40, 2_000)] }),
      menu("Sewa tenda", 1, 500_000),
      menu("Nasi Box", 10, 30_000),
    ];
    const b = rincianInvoice(inv).filter((x) => x.jenis !== "Layanan" && x.jenis !== "Delivery Fee" && x.jenis !== "Biaya tambahan");
    expect(b.map((x) => [x.uraian, x.jenis, x.pajak])).toEqual([
      ["SEWA PERALATAN MAKAN STANDARD - Mangkok baso (40 x 2.000)", "Sewa alat", "PBJT"],
      ["Sewa tenda", "Sewa alat", "PBJT"],
      ["Nasi Box (10 x 30.000)", "Makanan & minuman", "PBJT"],
    ]);
  });

  it("tanggal pesanan = tanggal sesi, tanggal di nama baris, ikut baris di atas, atau hari pertama acara", () => {
    const inv = invoiceLengkap();
    const tanpa = rincianInvoice(inv);
    expect(tanpa[0].tanggalPesanan).toEqual(tgl("2026-11-10"));
    expect(tanpa[0].dasarTanggal).toBe("Perkiraan: hari pertama acara");

    inv.items[0].sessionDate = tgl("2026-11-11");
    inv.items[2].nama = "Lunch Box [Selasa, 10 Nov 2026]";
    const b = rincianInvoice(inv);
    expect(b.slice(0, 3).map((x) => [x.tanggalPesanan, x.dasarTanggal])).toEqual([
      [tgl("2026-11-11"), "Sesi"],
      // Baris tanpa tanggal ikut baris berharga di atasnya (disetujui Mas Reza, 10 Des 2026).
      [tgl("2026-11-11"), "Perkiraan: ikut baris di atas"],
      [tgl("2026-11-10"), "Nama baris"],
    ]);
    // Tanggal di nama yang di luar rentang acara (salah ketik) tidak dipercaya.
    inv.items[0].sessionDate = null;
    inv.items[0].nama = "Indonesian Buffet [Rabu, 11 Nov 2025]";
    expect(rincianInvoice(inv)[0].dasarTanggal).toBe("Perkiraan: hari pertama acara");
  });

  it("invoice satu bulan: semua baris satu bulan, bentuknya tidak berubah", () => {
    const b = rincianInvoice(invoiceLengkap());
    expect(new Set(b.map((x) => x.bulan))).toEqual(new Set(["2026-11"]));
    expect(b.filter((x) => x.total !== null)).toHaveLength(1);
    expect(selisihRincian(b).toNumber()).toBe(0);
  });

  it("invoice lintas bulan (acara 29 Nov – 3 Des): dibagi per tanggal saji, jumlahnya tepat", () => {
    const inv: InvoiceRincian = {
      ...invoiceLengkap(),
      nomor: "INV/TC/UJI/001",
      tanggal: tgl("2026-11-25"),
      tanggalAcara: ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"].map(tgl),
      catatan: null,
      items: [
        menu("Arrival: Organic-BBQ DINNER BUFFET (Forest to Table-East Meet West); Minggu, 29 Nov 2026", 30, 495_000),
        menu("EQUIL Sparkling Water 380ml [1 dus = 12 pcs]", 1, 40_000, { pax: 12 }),
        menu("Day-1: Organic-LUNCH (Peranakan-Baba Nyonya) BUFFET [Senin, 30 Nov 2026]", 30, 350_000, {
          anak: [menu("- Regular = 20 pax; Vegetarian = 10 pax", 0, 0)],
        }),
        menu("Day-2: Organic-LUNCH (Korean) BUFFET [Selasa, 1 Des 2026]", 30, 350_000),
        menu("Day-3: LUNCH (Mediterranian) BUFFET [Rabu, 2 Des 2026]", 140, 350_000),
        menu("Day-4: LUNCH (Western) BUFFET [Kamis, 3 Des 2026]", 30, 350_000),
      ],
      biaya: [],
      serviceCharge: "15437000",
      serviceLabel: "Layanan Servis Penyediaan Perlengkapan Lunch-Dinner Buffet & Stall",
      delivery: "0",
      pb1Enabled: true,
      pb1: "9583000",
      ppn: "0",
      total: "120850000",
    };
    const b = rincianInvoice(inv);
    expect(selisihRincian(b).toNumber()).toBe(0);
    expect([...nilaiPerBulan(b)].map(([m, n]) => [m, n.toNumber()])).toEqual([
      ["2026-11", 32_573_886],
      ["2026-12", 88_276_114],
    ]);
    expect(b.find((x) => x.uraian.startsWith("EQUIL"))?.dasarTanggal).toBe("Perkiraan: ikut baris di atas");
    expect(b.filter((x) => x.jenis === "Layanan").map((x) => [x.bulan, x.dpp.toNumber()])).toEqual([
      ["2026-11", 4_160_886],
      ["2026-12", 11_276_114],
    ]);
    const nov = b.filter((x) => x.bulan === "2026-11");
    expect(nov[0].pbjt.toNumber()).toBe(2_583_000);
    expect(ringkasPer(b, (x) => x.bulan).map((r) => r.total.toNumber())).toEqual([32_573_886, 88_276_114]);
  });

  it("pecahPerBulanAcara: kolom & pembayaran pecahan menjumlah ke baris utuh, bayar menutup bulan awal dulu", () => {
    const inv = { ...invoiceLengkap(), tanggalAcara: [tgl("2026-11-30"), tgl("2026-12-01")] };
    inv.items = inv.items.map((it) => (it.nama === "Lunch Box" ? { ...it, sessionDate: tgl("2026-12-01") } : it));
    const biaya = inv.biaya.reduce((j, b) => j.plus(d(b.amount)), d(0));
    const lain = d(inv.serviceCharge).plus(d(inv.pb1)).plus(d(inv.ppn)).plus(d(inv.delivery)).plus(biaya);
    const dibayar = d(inv.total).minus(1_000_000);
    const bayar = (tanggal: Date, nominal: Decimal | number, ke: number): PembayaranLaporan => ({
      tanggal, nominal: d(nominal).toString(), nomor: `PAY-${ke}`, kwitansi: null, cara: "transfer", rekening: null, pph23: "0",
      totalTransfer: null, ke, dari: 2, jenis: ke === 1 ? "dp" : "cicilan", saat: "sebelum", kumulatif: "0", sisa: "0",
    });
    const utuh: BarisLaporan = {
      nomor: inv.nomor, tanggal: inv.tanggal, jatuhTempo: inv.tanggal, tanggalAcara: inv.tanggalAcara, tanggalBayar: tgl("2026-11-20"),
      pelanggan: inv.pelanggan, acara: "", penjualan: d(inv.total).minus(lain).toString(), serviceCharge: d(inv.serviceCharge).toString(), pb1: d(inv.pb1).toString(),
      ppn: d(inv.ppn).toString(), delivery: d(inv.delivery).toString(), biayaTambahan: biaya.toString(), pph23: "1000.00", total: d(inv.total).toString(), dibayar: dibayar.toString(),
      sisa: "1000000", statusLabel: "Belum lunas", pengakuan: "diakui",
      pembayaran: [bayar(tgl("2026-11-15"), 5_000_000, 1), bayar(tgl("2026-11-20"), dibayar.minus(5_000_000), 2)],
    };
    const pecah = pecahPerBulanAcara([utuh], [inv]);
    expect(pecah.map((x) => x.statusLabel)).toEqual(["Belum lunas · bagian November 2026", "Belum lunas · bagian Desember 2026"]);
    const kolom = ["penjualan", "serviceCharge", "pb1", "ppn", "delivery", "biayaTambahan", "pph23", "total", "dibayar", "sisa"] as const;
    for (const k of kolom) expect(pecah.reduce((j, x) => j.plus(d(x[k])), d(0)).toString(), k).toBe(d(utuh[k]).toString());
    for (const x of pecah) {
      const pecahan = kolom.slice(0, 6).reduce((j, k) => j.plus(d(x[k])), d(0));
      expect(pecahan.toString(), "kolom = total").toBe(d(x.total).toString());
      expect(x.pembayaran!.reduce((j, p) => j.plus(d(p.nominal)), d(0)).toString(), "Bayar n = Terbayar").toBe(d(x.dibayar).toString());
    }
    expect([d(pecah[0].sisa).toNumber(), d(pecah[1].sisa).toNumber()]).toEqual([0, 1_000_000]);
    expect(pecahPerBulanAcara([utuh], [inv], { dari: "2026-12-01", sampai: "2026-12-31" }).map((x) => x.statusLabel)).toEqual([
      "Belum lunas · bagian Desember 2026",
    ]);
    // Invoice satu bulan tidak disentuh.
    expect(pecahPerBulanAcara([utuh], [invoiceLengkap()])[0]).toBe(utuh);
  });

  it("dokumenPerBulan: bayar menutup bulan paling awal dulu, tanggal acara ikut bulannya", () => {
    const perBulan = new Map([["2026-12", d(88_276_114)], ["2026-11", d(32_573_886)]]);
    const acara = ["2026-11-29", "2026-11-30", "2026-12-01"].map(tgl);
    const [nov, des] = dokumenPerBulan(perBulan, acara, 50_000_000);
    expect([nov.bulan, nov.paid_amount.toNumber(), nov.tanggalAcara.length]).toEqual(["2026-11", 32_573_886, 2]);
    expect([des.bulan, des.paid_amount.toNumber(), des.tanggalAcara.length]).toEqual(["2026-12", 17_426_114, 1]);
    expect(dokumenPerBulan(perBulan, acara, 0).map((x) => x.paid_amount.toNumber())).toEqual([0, 0]);
  });

  it("acaraDalamRentang: per bagian bulan; tanpa tanggal acara memakai tanggal invoice", () => {
    const acara = [tgl("2026-11-29"), tgl("2026-12-01")];
    expect(acaraDalamRentang(acara, tgl("2026-11-25"), "2026-12-01", "2026-12-31")).toBe(true);
    expect(acaraDalamRentang(acara, tgl("2026-11-25"), "2026-12-01", "2026-12-31", "2026-11")).toBe(false);
    expect(acaraDalamRentang([], tgl("2026-11-25"), "2026-11-01", "2026-11-30")).toBe(true);
  });

  it("invoice tanpa baris berharga tetap punya satu baris pembawa total", () => {
    const b = rincianInvoice({ ...invoiceLengkap(), items: [], biaya: [], serviceCharge: "0", delivery: "0", pb1: "0", ppn: "0", total: "0" });
    expect(b).toHaveLength(1);
    expect(b[0].total?.toNumber()).toBe(0);
  });

  it("berkas Excel: lembar rincian di depan, tiap baris utuh, total SUBTOTAL benar", async () => {
    const satu = invoiceLengkap();
    const dua = { ...invoiceLengkap(false), nomor: "INV/TC/2611/002", pelanggan: "Bapak Henry", tanggal: tgl("2026-10-05") };
    const buku = await buatBukuPenjualan({
      baris: [],
      rincian: [satu, dua],
      periode: "uji",
      perusahaan: { nama: "PT Uji", logo: null },
      dicetakOleh: "uji",
    });
    const dibaca = new ExcelJS.Workbook();
    await dibaca.xlsx.load((await buku.xlsx.writeBuffer()) as ArrayBuffer);
    expect(dibaca.worksheets.map((w) => w.name).slice(0, 4)).toEqual(["Rincian penjualan", "Riwayat pembayaran", "Sewa alat", "Per pelanggan"]);

    // Lembar Sewa alat: hanya baris sewa; PPN invoice sekali di baris sewa pertamanya.
    const s = dibaca.getWorksheet("Sewa alat")!;
    expect([s.getCell("E7").value, s.getCell("E8").value, s.getCell("E9").value ?? null]).toEqual([
      "Kursi Tiffany (50 x 25.000)",
      "Kursi Tiffany (50 x 25.000)",
      null,
    ]);
    expect([s.getCell("H7").value, s.getCell("H8").value]).toEqual([137_500, Number(dua.ppn)]);

    const r = dibaca.getWorksheet("Rincian penjualan")!;
    expect(r.getCell("A6").value).toBe("No. Faktur / Order");
    expect(r.getCell("J6").value).toBe("Catatan");
    const harap = [satu, dua].flatMap(rincianInvoice);
    // Baris data mulai tepat di bawah kepala dan tidak ada yang hilang/tertimpa.
    harap.forEach((b, i) => expect(r.getCell(`E${7 + i}`).value).toBe(b.uraian));
    expect(r.getCell(`E${7 + harap.length}`).value ?? null).toBeNull();
    const total = r.getCell("M5").value as { formula: string; result: number };
    expect(total.formula).toBe(`SUBTOTAL(9,M7:M${6 + harap.length})`);
    expect(total.result).toBe(Number(satu.total) + Number(dua.total));

    expect(dibaca.worksheets.map((w) => w.name).slice(4, 6)).toEqual(["Per bulan (acara)", "Per bulan (invoice)"]);
    const b = dibaca.getWorksheet("Per bulan (invoice)")!;
    expect([b.getCell("A7").value, b.getCell("A8").value]).toEqual(["Oktober 2026", "November 2026"]);
    // Kedua invoice beracara November → satu baris November di bulan acara.
    const ba = dibaca.getWorksheet("Per bulan (acara)")!;
    expect([ba.getCell("A7").value, ba.getCell("B7").value]).toEqual(["November 2026", 2]);
    expect(r.getCell("N7").value).toBe("November 2026");
    const p = dibaca.getWorksheet("Per pelanggan")!;
    expect([p.getCell("A7").value, p.getCell("A8").value].sort()).toEqual(["Bapak Henry", "Ibu Evi"]);
  });

  it("ringkasan per pelanggan: jenis − diskon + PBJT + PPN = total", () => {
    const satu = invoiceLengkap();
    const dua = { ...invoiceLengkap(false), nomor: "INV/TC/2611/002" };
    const tiga = { ...invoiceLengkap(), nomor: "INV/TC/2611/003", pelanggan: "Bapak Henry" };
    const r = ringkasPer([satu, dua, tiga].flatMap(rincianInvoice), (b) => b.pelanggan);
    const evi = r.find((x) => x.kunci === "Ibu Evi")!;
    expect(evi.invoice).toBe(2);
    expect(r.find((x) => x.kunci === "Bapak Henry")!.invoice).toBe(1);
    for (const x of r) {
      const jenis = Object.values(x.perJenis).reduce((j, n) => j.plus(n), x.diskon.negated());
      expect(jenis.plus(x.pbjt).plus(x.ppn).minus(x.total).toNumber()).toBe(0);
    }
  });
});
