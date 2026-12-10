import { afterAll, describe, expect, it } from "vitest";

import { buatBukuPenjualan } from "../lib/excel-penjualan";
import { ambilLaporan, ambilRincian } from "../lib/laporan-penjualan";
import { prisma } from "../lib/prisma";
import { nilaiPerBulan, rincianInvoice, selisihRincian } from "../lib/rincian-penjualan";
import { Decimal } from "decimal.js";

import { d } from "../lib/uang";

/* ==========================================================================
   PENJUALAN PER BULAN ACARA & RIWAYAT PEMBAYARAN — DIPERIKSA KE DATA ASLI
   (permintaan Mas Reza, 10 Des 2026). Baca saja.

   1. Tiap invoice dibagi habis ke bulan acaranya: jumlah bagian bulan =
      total invoice, sampai rupiahnya. Invoice lintas bulan tidak boleh
      kehilangan atau menggandakan angka saat dibagi.
   2. Riwayat pembayaran tiap invoice menjumlah ke kolom Terbayar, dan sisa
      sesudah pembayaran terakhir = sisa tagihan invoice.
   3. Dasar tanggal acara: periode satu bulan hanya memuat bagian bulan itu.
   ========================================================================== */

const KOSONG = { dari: "", sampai: "", pelanggan: "" };

afterAll(async () => {
  await prisma.$disconnect();
});

describe("penjualan per bulan acara (data asli)", () => {
  it("tiap invoice dibagi habis ke bulan acaranya", async () => {
    const rincian = await ambilRincian(KOSONG, {});
    expect(rincian.length).toBeGreaterThan(0);
    for (const inv of rincian) {
      const baris = rincianInvoice(inv);
      expect(selisihRincian(baris).toNumber(), `selisih rincian ${inv.nomor}`).toBe(0);
      const jumlah = [...nilaiPerBulan(baris).values()].reduce((j, n) => j.plus(n), d(0));
      expect(jumlah.toString(), `bagian bulan ${inv.nomor}`).toBe(d(inv.total).toString());
    }
  });

  it("kartu laporan menurut tanggal acara: November + Desember = rentang Nov–Des, tanpa angka ganda", async () => {
    const acara = (dari: string, sampai: string) => ambilLaporan({ dari, sampai, pelanggan: "", dasar: "acara" }, {}).then((x) => x.ringkasan);
    const [nov, des, dua] = await Promise.all([acara("2026-11-01", "2026-11-30"), acara("2026-12-01", "2026-12-31"), acara("2026-11-01", "2026-12-31")]);
    for (const k of ["nilaiTagihan", "totalTerbayar", "penjualanDiakui", "diterimaDiMuka", "proyeksiPenjualan", "uangMuka", "totalPiutang"] as const)
      expect(nov[k].plus(des[k]).toString(), k).toBe(dua[k].toString());
    for (const r of [nov, des, dua])
      expect(r.penjualanDiakui.plus(r.diterimaDiMuka).plus(r.proyeksiPenjualan).toString()).toBe(r.nilaiTagihan.toString());
  });

  it("lembar keadaan Excel (dibagi per bulan acara) menjumlah sama dengan kartu laporan", async () => {
    for (const [dari, sampai] of [["2026-11-01", "2026-11-30"], ["2026-12-01", "2026-12-31"]]) {
      const saring = { dari, sampai, pelanggan: "", dasar: "acara" as const };
      const [{ baris, ringkasan }, rincian] = await Promise.all([ambilLaporan(saring, {}), ambilRincian(saring, {})]);
      const buku = await buatBukuPenjualan({
        baris, rincian, periode: "", dicetakOleh: "", perusahaan: { nama: "Uji", logo: null },
        rentangAcara: { dari, sampai }, bagiLintasBulan: true,
      });
      // Kolom N = Total invoice; baris data diawali nomor invoice di kolom A.
      const total = (...lembar: string[]) =>
        lembar
          .flatMap((n) => buku.getWorksheet(n)!.getSheetValues())
          .filter((v) => Array.isArray(v) && typeof v[1] === "string" && v[1].startsWith("INV"))
          .reduce((j, v) => j.plus(d((v as unknown[])[14] as string)), d(0))
          .toString();
      expect(total("Penjualan"), `diakui ${dari}`).toBe(ringkasan.penjualanDiakui.toString());
      expect(total("Diterima di muka"), `diterima di muka ${dari}`).toBe(ringkasan.diterimaDiMuka.toString());
      expect(total("Uang muka", "Proyeksi"), `proyeksi ${dari}`).toBe(ringkasan.proyeksiPenjualan.toString());
    }
  });

  it("periode menurut tanggal acara hanya memuat invoice yang punya hari acara di periode", async () => {
    const saring = { dari: "2026-12-01", sampai: "2026-12-31", pelanggan: "", dasar: "acara" as const };
    const rincian = await ambilRincian(saring, {});
    for (const inv of rincian) {
      const hari = (inv.tanggalAcara.length ? inv.tanggalAcara : [inv.tanggal]).map((t) => t.toISOString().slice(0, 10));
      expect(hari.some((h) => h >= saring.dari && h <= saring.sampai), inv.nomor).toBe(true);
    }
  });
});

describe("riwayat pembayaran (data asli)", () => {
  it("menjumlah ke Terbayar, berurutan, dan berakhir di sisa tagihan", async () => {
    const { baris } = await ambilLaporan(KOSONG, {});
    for (const b of baris) {
      const bayar = b.pembayaran;
      const jumlah = bayar.reduce((j, p) => j.plus(d(p.nominal)), d(0));
      expect(jumlah.toString(), `terbayar ${b.nomor}`).toBe(d(b.dibayar).toString());
      bayar.forEach((p, i) => expect(p.ke, b.nomor).toBe(i + 1));
      if (bayar.length > 0) {
        expect(d(bayar[bayar.length - 1].sisa).toString(), `sisa ${b.nomor}`).toBe(Decimal.max(0, d(b.total).minus(d(b.dibayar))).toString());
        expect(bayar[0].jenis === "dp" || bayar[0].jenis === "lunas_sekaligus", b.nomor).toBe(true);
      }
    }
  });
});
