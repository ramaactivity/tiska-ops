import { describe, expect, it } from "vitest";

import { banyakBagian, type BagianSyarat, rakitSyarat, syaratUntukInvoice, tebakJenisPesanan, terminSaja } from "./syarat";

const B = (kode: string, berlaku: string, urut: number): BagianSyarat => ({ kode, judul: kode.toUpperCase(), isi: `isi ${kode}`, berlaku, urut });
const semua = [
  B("buffet", "buffet_stall", 10),
  B("set", "set_menu", 20),
  B("box", "box", 30),
  B("harga_buffet", "bukan_box", 40),
  B("harga_box", "hanya_box", 41),
  B("termin", "semua", 50),
];
const judul = (s: string) => s.split("\n").filter((l) => /^[IVX]+\. /.test(l));

describe("rakit S&K", () => {
  it("box saja → bagian box + harga versi box, bernomor I–III tanpa lompat", () => {
    expect(judul(rakitSyarat(semua, { buffetStall: false, box: true, setMenu: false }))).toEqual(["I. BOX:", "II. HARGA_BOX:", "III. TERMIN:"]);
  });

  it("box + stall → buffet, box, harga versi buffet", () => {
    expect(judul(rakitSyarat(semua, { buffetStall: true, box: true, setMenu: false }))).toEqual([
      "I. BUFFET:",
      "II. BOX:",
      "III. HARGA_BUFFET:",
      "IV. TERMIN:",
    ]);
  });

  it("tebakan dari baris: kena layanan & berharga → buffet; satuan box → box", () => {
    expect(
      tebakJenisPesanan([
        { charge_service: false, unit: "box", price: "48.500" },
        { charge_service: true, unit: "pax", price: "88.500" },
      ]),
    ).toEqual({ buffetStall: true, box: true });
  });

  it("terminSaja: hanya bagian termin dari S&K lengkap, dicari dari judul (D-284)", () => {
    const lengkap = [
      "SYARAT DAN KETENTUAN PEMESANAN DI TISKA CATERING",
      "",
      "I. KATEGORI BUFFET:",
      "1 Sudah termasuk taplak",
      "",
      "V. TERMIN PEMBAYARAN/ DEPOSIT:",
      "1 Tahap 1: Booking Fee",
      "2 Tahap 2: DP 50% (H-30)",
      "",
      "VI. PERATURAN PEMESANAN:",
      "1 Lain-lain",
    ].join("\r\n");
    expect(terminSaja(lengkap)).toBe("V. TERMIN PEMBAYARAN/ DEPOSIT:\n1 Tahap 1: Booking Fee\n2 Tahap 2: DP 50% (H-30)");
    expect(banyakBagian(lengkap)).toBe(3);
    expect(banyakBagian(terminSaja(lengkap)!)).toBe(1);
    expect(terminSaja("Termin Pembayaran Deposit :\n1 Approval")).toBeNull();
  });

  it("syaratUntukInvoice: invoice tanpa quotation ikut poin termin S&K bawaan quotation (D-285)", () => {
    const bawaan = "JUDUL\n\nI. KATEGORI:\n1 a\n\nVI. TERMIN PEMBAYARAN/ DEPOSIT:\n1 Booking fee\n\nVII. LAIN:\n1 b";
    const quo = "I. KATEGORI:\n1 a\n\nV. TERMIN PEMBAYARAN:\n1 DP khusus";
    expect(syaratUntukInvoice(null, bawaan, "cadangan")).toEqual({ termin: "VI. TERMIN PEMBAYARAN/ DEPOSIT:\n1 Booking fee", lengkap: bawaan });
    expect(syaratUntukInvoice(quo, bawaan, "cadangan")).toEqual({ termin: "V. TERMIN PEMBAYARAN:\n1 DP khusus", lengkap: quo });
    expect(syaratUntukInvoice(null, "tanpa bagian", "cadangan")).toEqual({ termin: "cadangan", lengkap: null });
  });
});
