import { describe, expect, it } from "vitest";

import {
  type Agenda,
  jamAwal,
  mobilPadaTanggal,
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

  it("mobil: dipakai ke mana di tanggal itu, sisanya kosong", () => {
    const hasil = mobilPadaTanggal(
      [
        { id: "1", nama: "Luxio", pelat: null },
        { id: "2", nama: "Zenix", pelat: null },
      ],
      [
        {
          idMobil: "1",
          tanggal: "2026-12-23",
          jam: "10.00",
          judul: "B",
          kloter: 2,
          href: "/",
          supir: null,
        },
        {
          idMobil: "1",
          tanggal: "2026-12-23",
          jam: "05.30",
          judul: "A",
          kloter: 1,
          href: "/",
          supir: "Pak Agil",
        },
        {
          idMobil: "1",
          tanggal: "2026-12-24",
          jam: "05.30",
          judul: "C",
          kloter: 1,
          href: "/",
          supir: null,
        },
      ],
      "2026-12-23",
    );
    expect(hasil[0].tugas.map((t) => t.judul)).toEqual(["A", "B"]);
    expect(hasil[1].tugas).toEqual([]);
  });
});
