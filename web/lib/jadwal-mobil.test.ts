import { describe, expect, it } from "vitest";

import { bentrok, labelWaktu, mobilPadaTanggal, type Pemakaian } from "./jadwal-mobil";

const p = (x: Partial<Pemakaian>): Pemakaian => ({
  kunci: Math.random().toString(),
  idMobil: "1",
  jenis: "owner",
  dari: "2026-12-23",
  sampai: "2026-12-23",
  jamMulai: null,
  jamSelesai: null,
  judul: "",
  supir: null,
  href: "/",
  kloter: null,
  idEvent: null,
  idJadwal: null,
  ...x,
});

describe("jadwal mobil", () => {
  it("bentrok: jam bertumpuk di hari yang sama", () => {
    expect(bentrok(p({ jamMulai: "08.00", jamSelesai: "12.00" }), p({ jamMulai: "11:30", jamSelesai: "14.00" }))).toBe(true);
    expect(bentrok(p({ jamMulai: "08.00", jamSelesai: "12.00" }), p({ jamMulai: "12.00", jamSelesai: "14.00" }))).toBe(false);
    // Tanpa jam selesai = sampai malam.
    expect(bentrok(p({ jamMulai: "05.30" }), p({ jamMulai: "16.00", jamSelesai: "18.00" }))).toBe(true);
    expect(bentrok(p({ jamMulai: "16.00" }), p({ jamMulai: "08.00", jamSelesai: "12.00" }))).toBe(false);
    // Tanpa jam = seharian.
    expect(bentrok(p({}), p({ jamMulai: "20.00", jamSelesai: "21.00" }))).toBe(true);
  });

  it("bukan bentrok: mobil lain, hari lain, event yang sama, dirinya sendiri", () => {
    expect(bentrok(p({ idMobil: "1" }), p({ idMobil: "2" }))).toBe(false);
    expect(bentrok(p({ dari: "2026-12-23", sampai: "2026-12-23" }), p({ dari: "2026-12-24", sampai: "2026-12-24" }))).toBe(false);
    expect(bentrok(p({ jenis: "event", idEvent: "9" }), p({ jenis: "kloter", idEvent: "9", jamMulai: "05.00" }))).toBe(false);
    const a = p({ kunci: "x" });
    expect(bentrok(a, a)).toBe(false);
  });

  it("lebih dari sehari menutup hari-hari di tengahnya", () => {
    const pinjam = p({ dari: "2026-12-22", sampai: "2026-12-26" });
    expect(bentrok(pinjam, p({ dari: "2026-12-24", sampai: "2026-12-24", jamMulai: "05.30" }))).toBe(true);
    expect(bentrok(pinjam, p({ dari: "2026-12-27", sampai: "2026-12-27" }))).toBe(false);
    expect(labelWaktu(pinjam)).toBe("22 Des – 26 Des");
    expect(labelWaktu(p({ jamMulai: "8", jamSelesai: "12.30" }))).toBe("08.00–12.30");
    expect(labelWaktu(p({}))).toBe("Seharian");
  });

  it("mobil per tanggal: urut jam, kosong bila tidak dipakai, tandai yang bentrok", () => {
    const hasil = mobilPadaTanggal(
      [{ id: "1" }, { id: "2" }],
      [
        p({ kunci: "b", jamMulai: "10.00", jamSelesai: "12.00" }),
        p({ kunci: "a", jamMulai: "05.30", jamSelesai: "10.30" }),
        p({ kunci: "c", dari: "2026-12-22", sampai: "2026-12-22" }),
      ],
      "2026-12-23",
    );
    expect(hasil[0].tugas.map((t) => t.kunci)).toEqual(["a", "b"]);
    expect(hasil[0].bentrok.sort()).toEqual(["a", "b"]);
    expect(hasil[1].tugas).toEqual([]);
  });
});
