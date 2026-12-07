import { describe, expect, it } from "vitest";

import { angkaHp, jenisSetoran, kelompokTagih, labelRekening, nomorWa, pesanPengingat, rapikanNomorHp } from "./penagihan";

const H = "2026-10-16";

describe("kelompok penagihan", () => {
  it("lewat tempo tanpa kabar → tagih; dihubungi ≤3 hari / janji aktif → menunggu", () => {
    expect(kelompokTagih({ tempo: ["2026-08-30"], kontakTerakhir: null, janji: null }, H)).toEqual({ kelompok: "tagih", terlambat: 47, menujuTempo: Infinity });
    expect(kelompokTagih({ tempo: ["2026-08-30"], kontakTerakhir: "2026-10-14", janji: null }, H).kelompok).toBe("menunggu");
    expect(kelompokTagih({ tempo: ["2026-08-30"], kontakTerakhir: "2026-10-01", janji: null }, H).kelompok).toBe("tagih");
    expect(kelompokTagih({ tempo: ["2026-08-30"], kontakTerakhir: "2026-10-01", janji: "2026-10-17" }, H).kelompok).toBe("menunggu");
    expect(kelompokTagih({ tempo: ["2026-08-30"], kontakTerakhir: "2026-10-01", janji: "2026-10-15" }, H).kelompok).toBe("tagih");
  });

  it("belum lewat: ≤7 hari → segera; lebih → belum", () => {
    expect(kelompokTagih({ tempo: ["2026-10-20", "2026-11-30"], kontakTerakhir: null, janji: null }, H)).toEqual({ kelompok: "segera", terlambat: 0, menujuTempo: 4 });
    expect(kelompokTagih({ tempo: ["2026-10-25"], kontakTerakhir: null, janji: null }, H).kelompok).toBe("belum");
  });

  it("draf pesan & nomor WA", () => {
    const satu = [{ nomor: "INV/TC/2608/017", sisa: "4380000", tempo: "2026-08-30" }];
    expect(pesanPengingat(satu, { jam: 13 })).toBe(
      "Selamat siang Kak, kami dari Tiska Catering mau mengingatkan invoice INV/TC/2608/017 sebesar Rp4.380.000 (jatuh tempo Minggu, 30 Agu 2026).\n\nMohon info jadwal pembayarannya ya, Kak. Terima kasih.",
    );
    expect(pesanPengingat(satu, { jam: 8, korporat: true })).toMatch(/^Selamat pagi Bapak\/Ibu,[\s\S]*\n\nMohon informasi jadwal pembayarannya, Bapak\/Ibu\. Terima kasih\.$/);
    expect(pesanPengingat(satu, { jam: 19 })).toMatch(/^Selamat malam Kak/);
    // Nama acara + rekening (rekening contoh, bukan rekening asli).
    expect(pesanPengingat([{ ...satu[0], acara: "Wedding Rina" }], { jam: 13, rekening: "BCA 1234567890 a.n. PT Contoh" })).toBe(
      "Selamat siang Kak, kami dari Tiska Catering mau mengingatkan invoice INV/TC/2608/017 untuk Wedding Rina sebesar Rp4.380.000 (jatuh tempo Minggu, 30 Agu 2026).\n\nPembayaran bisa ditransfer ke BCA 1234567890 a.n. PT Contoh.\n\nMohon info jadwal pembayarannya ya, Kak. Terima kasih.",
    );
    expect(nomorWa("0812-0000-1111")).toBe("6281200001111");
    expect(nomorWa("+62 812 0000 1111")).toBe("6281200001111");
    expect(nomorWa("-")).toBeNull();
  });
});

describe("rapikan nomor HP customer", () => {
  it("menyeragamkan format apa pun jadi 0812-3456-7890", () => {
    expect(rapikanNomorHp("0812 3456 7890")).toBe("0812-3456-7890");
    expect(rapikanNomorHp("+62 812-3456-7890")).toBe("0812-3456-7890");
    expect(rapikanNomorHp("6281234567890")).toBe("0812-3456-7890");
    expect(rapikanNomorHp("81234567890")).toBe("0812-3456-7890");
    expect(rapikanNomorHp("0251.8312345")).toBe("0251-8312-345");
    expect(rapikanNomorHp("0816-703-880")).toBe("0816-703-880");
    expect(rapikanNomorHp("08111104975")).toBe("0811-1104-975");
    expect(rapikanNomorHp("0896282980951")).toBe("0896-2829-80951");
  });
  it("nomor luar negeri tidak diubah", () => {
    expect(rapikanNomorHp("+44 (0) 1865 954972")).toBe("+44 (0) 1865 954972");
  });
  it("menerima dua nomor sekaligus dan membiarkan yang bukan nomor", () => {
    expect(rapikanNomorHp("0812 3456 7890 / 0813-1111-2222")).toBe("0812-3456-7890 / 0813-1111-2222");
    expect(rapikanNomorHp("081234567890 atau 0251 8312345")).toBe("0812-3456-7890 / 0251-8312-345");
    expect(rapikanNomorHp("ext 12")).toBe("ext 12");
    expect(rapikanNomorHp("  ")).toBeNull();
  });
  it("angkaHp menyamakan nomor untuk dicari & dicek kembar", () => {
    expect(angkaHp("+62 812-3456")).toBe("08123456");
    expect(angkaHp("0812-3456-7890")).toBe(angkaHp("62 812 3456 7890"));
  });
});

describe("label rekening perusahaan", () => {
  it("nama bank tanpa kurung + nomor tanpa tanda baca", () => {
    expect(labelRekening("BCA (Bank Central Asia)", "123-456-7890")).toBe("BCA 1234567890");
    expect(labelRekening(null, "1234567890")).toBe("1234567890");
    expect(labelRekening("BCA", "")).toBeNull();
  });
});

describe("jenis setoran di kwitansi", () => {
  const u = [
    { id: "9", tanggal: "2026-11-20" },
    { id: "3", tanggal: "2026-11-01" },
    { id: "5", tanggal: "2026-11-10" },
  ];
  it("DP, ke-n, pelunasan menurut urutan tanggal", () => {
    expect(jenisSetoran(u, "3", true)).toBe("DP");
    expect(jenisSetoran(u, "5", true)).toBe("Pembayaran ke-2");
    expect(jenisSetoran(u, "9", true)).toBe("Pelunasan");
    expect(jenisSetoran(u, "9", false)).toBe("Pembayaran ke-3");
  });
  it("sekali bayar lunas = Pembayaran; sekali bayar belum lunas = DP", () => {
    expect(jenisSetoran([{ id: "1", tanggal: "2026-11-01" }], "1", true)).toBe("Pembayaran");
    expect(jenisSetoran([{ id: "1", tanggal: "2026-11-01" }], "1", false)).toBe("DP");
  });
});
