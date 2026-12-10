import { describe, expect, it } from "vitest";

import { riwayatBayar, saatBayar } from "./riwayat-bayar";

const t = (s: string) => new Date(`${s}T00:00:00Z`);

describe("riwayatBayar", () => {
  it("empat pembayaran: DP, cicilan, cicilan, pelunasan — dua pembayaran bertanggal sama tetap urut catat", () => {
    const r = riwayatBayar(
      14_790_000,
      [
        { tanggal: t("2026-10-08"), nominal: 4_680_000, no: "PAY-0020" },
        { tanggal: t("2026-10-03"), nominal: 2_000_000, no: "PAY-0008" },
        { tanggal: t("2026-10-04"), nominal: 3_430_000, no: "PAY-0009" },
        { tanggal: t("2026-10-08"), nominal: 4_680_000, no: "PAY-0022" },
      ],
      [t("2026-10-04"), t("2026-10-06"), t("2026-10-08")],
    );
    expect(r.map((x) => [x.no, x.ke, x.dari, x.jenis, x.saat, x.kumulatif.toNumber(), x.sisa.toNumber()])).toEqual([
      ["PAY-0008", 1, 4, "dp", "sebelum", 2_000_000, 12_790_000],
      ["PAY-0009", 2, 4, "cicilan", "selama", 5_430_000, 9_360_000],
      ["PAY-0020", 3, 4, "cicilan", "selama", 10_110_000, 4_680_000],
      ["PAY-0022", 4, 4, "pelunasan", "selama", 14_790_000, 0],
    ]);
  });

  it("sekali bayar penuh = Lunas sekaligus; kelebihan bayar tidak membuat sisa minus", () => {
    expect(riwayatBayar(1_000, [{ tanggal: t("2026-11-01"), nominal: 1_000 }])[0].jenis).toBe("lunas_sekaligus");
    const lebih = riwayatBayar(1_000, [
      { tanggal: t("2026-11-01"), nominal: 400 },
      { tanggal: t("2026-11-02"), nominal: 700 },
    ]);
    expect(lebih.map((x) => x.jenis)).toEqual(["dp", "pelunasan"]);
    expect(lebih[1].sisa.toNumber()).toBe(0);
  });

  it("tanpa tanggal acara, saat dibayar kosong", () => {
    expect(saatBayar(t("2026-11-01"), [])).toBeNull();
    expect(saatBayar(t("2026-11-16"), [t("2026-11-10"), t("2026-11-15")])).toBe("sesudah");
  });
});
