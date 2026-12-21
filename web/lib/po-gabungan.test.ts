import { describe, expect, it } from "vitest";

import { angkaJumlah, totalMasak } from "./po-gabungan";

describe("PO gabungan", () => {
  it("membaca jumlah dokumen", () => {
    expect(angkaJumlah("65 BOX")).toEqual({ n: 65, satuan: "box" });
    expect(angkaJumlah("1.693 BOX")).toEqual({ n: 1693, satuan: "box" });
    expect(angkaJumlah("2 × 50 PAX")).toEqual({ n: 100, satuan: "pax" });
    expect(angkaJumlah("13 box · 120 pax")).toEqual({ n: 13, satuan: "box" });
    expect(angkaJumlah("secukupnya")).toBeNull();
  });

  it("menjumlah isi paket lintas pesanan; isi berjumlah sendiri tidak dikali induk", () => {
    const hasil = totalMasak([
      { items: [{ nama: "Snack Box", jumlah: "65 BOX", isi: ["1. Bakpao", "Lemper"] }] },
      { items: [{ nama: "[SESI PAGI] Snack Box", jumlah: "60 BOX", isi: ["Bakpao"] }] },
      { items: [{ nama: "Lunch & Dinner Box", jumlah: "26 BOX", isi: ["LUNCH BOX: Nasi Ayam"], ket: { "LUNCH BOX: Nasi Ayam": "13 box" } }] },
      { items: [{ nama: "[SESI I] Tumpeng", jumlah: "1 PCS", isi: [] }, { nama: "STARTER", jumlah: null, isi: ["Sup"] }] },
    ]);
    expect(hasil).toEqual([
      { nama: "Bakpao", n: 125, satuan: "box" },
      { nama: "Lemper", n: 65, satuan: "box" },
      { nama: "LUNCH BOX: Nasi Ayam", n: 13, satuan: "box" },
      { nama: "Tumpeng", n: 1, satuan: "pcs" },
    ]);
  });
});
