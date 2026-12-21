import { describe, expect, it } from "vitest";

import { type AnggotaTim, bentrokTim, namaGrup, samaOrang, teksTim } from "./buku-orang";

const a = (x: Partial<AnggotaTim>): AnggotaTim => ({ kunci: "k", userId: null, nama: "", peran: null, tugas: "", kendaraanId: null, kendaraan: null, tersimpan: false, ...x });

describe("buku orang", () => {
  it("nama grup memakai panggilan yang aktif", () => {
    expect(namaGrup({ name: "Agil Saputra", team_contacts: { name: "Pak Agil", active: true } })).toBe("Pak Agil");
    expect(namaGrup({ name: "Agil Saputra", team_contacts: { name: "Pak Agil", active: false } })).toBe("Agil Saputra");
    expect(namaGrup({ name: "Agil Saputra", team_contacts: null })).toBe("Agil Saputra");
  });

  it("orang sama: akun dulu, nama tanpa akun tidak peka huruf & spasi", () => {
    expect(samaOrang({ userId: "1", nama: "A" }, { userId: "1", nama: "B" })).toBe(true);
    expect(samaOrang({ userId: "1", nama: "Asep" }, { userId: null, nama: "Asep" })).toBe(false);
    expect(samaOrang({ userId: null, nama: " pak  Asep" }, { userId: null, nama: "Pak Asep" })).toBe(true);
  });

  it("teks tim bergaya grup (kendaraan - peran, tugas)", () => {
    expect(
      teksTim([
        a({ nama: "Pak Agil", peran: "captain" }),
        a({ nama: "Pak Mul", peran: "driver", kendaraan: "Avanza", tugas: "ambil es batu" }),
        a({ nama: "Asep", tugas: " beli bunga " }),
      ]),
    ).toBe("1. Pak Agil (PIC)\n2. Pak Mul (Avanza) 👉🏻 ambil es batu\n3. Asep 👉🏻 beli bunga");
  });

  it("bentrok hanya dengan acara lain di tanggal itu", () => {
    const hariItu = [
      { idEvent: "7", judul: "PORCHE", kloter: 1, jam: "09.00", userId: "3", nama: "Sukir" },
      { idEvent: "8", judul: "Ibu Yanne", kloter: 2, jam: "13.30", userId: null, nama: "asep" },
    ];
    const tim = [a({ kunci: "x", userId: "3", nama: "Pak Sukir" }), a({ kunci: "y", nama: "Asep" }), a({ kunci: "z", nama: "Budi" })];
    expect(bentrokTim(tim, hariItu, "8")).toEqual({ x: "Pak Sukir juga di PORCHE (kloter 1 09.00)" });
    expect(bentrokTim(tim, hariItu, null)).toEqual({ x: "Pak Sukir juga di PORCHE (kloter 1 09.00)", y: "Asep juga di Ibu Yanne (kloter 2 13.30)" });
  });
});
