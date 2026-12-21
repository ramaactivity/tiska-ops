import { describe, expect, it } from "vitest";

import {
  type Agenda,
  jamAwal,
  jenisOrder,
  perTanggal,
  tanggalAcara,
} from "./kalender-pesanan";

describe("kalender pesanan", () => {
  it("jam pertama dari teks sesi", () => {
    expect(jamAwal("11.00–13.00")).toBe("11.00");
    expect(jamAwal("jam 9:30 pagi")).toBe("09.30");
    expect(jamAwal("Makan siang")).toBeNull();
    expect(jamAwal("25.00")).toBeNull();
  });

  it("acara beberapa hari: tiap tanggal sesi, jam paling awal; tanpa sesi → tanggal pertama", () => {
    expect(
      tanggalAcara("2026-12-23", [
        { tanggal: "2026-12-24", jam: "18.00" },
        { tanggal: "2026-12-23", jam: "12.00–14.00" },
        { tanggal: "2026-12-23", jam: "07.00" },
        { tanggal: null, jam: null },
      ]),
    ).toEqual([
      { tanggal: "2026-12-23", jam: "07.00" },
      { tanggal: "2026-12-24", jam: "18.00" },
    ]);
    expect(tanggalAcara("2026-12-23", [])).toEqual([
      { tanggal: "2026-12-23", jam: null },
    ]);
    expect(tanggalAcara(null, [])).toEqual([]);
  });

  it("satu hari urut jam, tanpa jam di belakang", () => {
    const a = (kunci: string, jam: string | null): Agenda => ({
      kunci,
      order: [],
      jenis: "event",
      tanggal: "2026-12-23",
      jam,
      judul: kunci,
      keterangan: null,
      href: "/",
      idEvent: null,
    });
    expect(
      [
        ...perTanggal([a("c", null), a("b", "12.00"), a("a", "07.00")]).get(
          "2026-12-23",
        )!,
      ].map((x) => x.kunci),
    ).toEqual(["a", "b", "c"]);
  });

  it("jenis order dirangkai dari jenis pesanan, customer, acara, dan paket", () => {
    const o = (x: Partial<Parameters<typeof jenisOrder>[0]>) =>
      jenisOrder({ orderType: null, kategori: null, namaAcara: null, klien: null, item: [], ...x });
    expect(o({ kategori: "pernikahan" })).toEqual(["wedding"]);
    expect(o({ namaAcara: "Resepsi [The Wedding]" })).toEqual(["wedding"]);
    expect(o({ item: ["Paket A", "Wedding Bogor 2026", "Buffet"] })).toEqual(["wedding"]);
    expect(o({ klien: "perusahaan", item: ["Nasi Ayam Bakar", "Preferred Lunch Box", "Box sedang"], namaAcara: "Lunch Meeting" })).toEqual(["corporate", "lunch_box", "meeting"]);
    expect(o({ orderType: "retail", item: ["Hampers Natal Kecil"] })).toEqual(["retail", "hampers"]);
    expect(o({ item: ["Snack box 2 kue"] })).toEqual(["coffee_break"]);
    expect(o({ namaCustomer: "PT. Telkomsat BOGOR" })).toEqual(["corporate"]);
    expect(o({ namaCustomer: "Ibu Ptria" })).toEqual([]);
    expect(o({ kategori: "lainnya" })).toEqual([]);
    expect(o({})).toEqual([]);
  });
});
