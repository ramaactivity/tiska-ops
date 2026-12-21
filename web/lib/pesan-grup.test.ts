import { describe, expect, it } from "vitest";

import { gabungTemplate, isiTemplate, kapan, perluOrder, TEMPLATE_BAWAAN, tanggalGrup } from "./pesan-grup";

const baris = (x: Partial<Parameters<typeof gabungTemplate>[0][number]>) => ({
  id: BigInt(1),
  template_key: null,
  name: "X",
  emoji: "✍️",
  target_group: null,
  body: "",
  hidden: false,
  ...x,
});

describe("pesan grup", () => {
  it("mengisi variabel, membiarkan yang tidak dikenal, dan tidak meninggalkan celah berlapis", () => {
    expect(isiTemplate("‼️ *Dadakan*\n\n{konfirmasi}\n\n\n{menu}\n{salah}", { konfirmasi: "ISI", menu: "" })).toBe("‼️ *Dadakan*\n\nISI\n\n{salah}");
    expect(isiTemplate("Halo {pemesan}", {})).toBe("Halo");
    expect(isiTemplate("👉🏻 *PENUGASAN {kapan}*\n📆 *{tanggal}*", { kapan: "", tanggal: "Senin" })).toBe("👉🏻 *PENUGASAN*\n📆 *Senin*");
    expect(isiTemplate("👉🏻 *PENUGASAN {kapan}*", { kapan: "BESOK" })).toBe("👉🏻 *PENUGASAN BESOK*");
  });

  it("mode kerangka: blok kosong jadi format grup, data order kosong jadi …, data yang ada tetap dipakai", () => {
    const k = isiTemplate("{konfirmasi}", { tanggal: "Senin, 21 Des 2026" }, { kerangka: true });
    expect(k).toContain("🛎️ *KONFIRMASI NEW ORDER @TISKA CATERING*");
    expect(k).toContain("*Nama Pemesan:* …");
    expect(k).toContain("*Hari/Tgl. Kirim:* Senin, 21 Des 2026");
    expect(k).toContain("🍱 *… = … box*");
    expect(isiTemplate("{konfirmasi}", { konfirmasi: "ISI" }, { kerangka: true })).toBe("ISI");
    expect(isiTemplate("{delivery}", { pemesan: "Ibu Elly" }, { kerangka: true })).toBe("🚚 *Delivery order Ibu Elly:* …\n⏰ *… WIB berangkat dari Julang*");
    expect(isiTemplate("👉🏻 *PENUGASAN {kapan}*\n{tim}", { kapan: "", tim: "" }, { kerangka: true })).toBe("👉🏻 *PENUGASAN*\n1. …\n2. …");
  });

  it("bawaan ditimpa baris pengganti, disembunyikan, dan buatan sendiri di akhir", () => {
    const { aktif, tersembunyi } = gabungTemplate([
      baris({ id: BigInt(5), template_key: "konfirmasi", name: "Konfirmasi baru", body: "‼️\n{konfirmasi}" }),
      baris({ id: BigInt(6), template_key: "belanja", hidden: true }),
      baris({ id: BigInt(7), name: "Kajian rutin", body: "📿 {tanggal}" }),
    ]);
    expect(aktif[0]).toMatchObject({ id: "b:konfirmasi", nama: "Konfirmasi baru", isi: "‼️\n{konfirmasi}", diubah: true });
    expect(aktif.some((t) => t.kunci === "belanja")).toBe(false);
    expect(tersembunyi.map((t) => t.kunci)).toEqual(["belanja"]);
    expect(aktif.at(-1)).toMatchObject({ id: "t:7", kunci: null, nama: "Kajian rutin" });
    expect(aktif.length).toBe(TEMPLATE_BAWAAN.length - 1 + 1);
  });

  it("tahu template mana yang butuh order", () => {
    expect(perluOrder("{konfirmasi}")).toBe(true);
    expect(perluOrder("{jadwal_masak}")).toBe(false);
    expect(perluOrder("📌 {tanggal} {kapan}")).toBe(false);
  });

  it("tanggal & kapan ala grup", () => {
    expect(tanggalGrup("2026-12-20")).toBe("Minggu, 20 Des 2026");
    expect(kapan("2026-12-21", "2026-12-21")).toBe("HARI INI");
    expect(kapan("2026-12-22", "2026-12-21")).toBe("BESOK");
    expect(kapan("2026-12-25", "2026-12-21")).toBe("");
  });

  it("template bawaan tidak memuat variabel uang", () => {
    for (const t of TEMPLATE_BAWAAN) expect(t.isi).not.toMatch(/harga|total|rp/i);
  });
});
