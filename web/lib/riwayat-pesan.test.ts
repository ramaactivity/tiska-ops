import { describe, expect, it } from "vitest";

import { bacaSorot, bedaBaris, kenaSorot, sudahDikabari, teksUpdate } from "./riwayat-pesan";

describe("riwayat pesan grup", () => {
  it("konfirmasi & update berlaku kapan pun, jadwal hanya di tanggalnya", () => {
    const pesan = [
      { idEvent: "1", jenis: "konfirmasi", tanggal: "2026-12-20" },
      { idEvent: "1", jenis: "loading", tanggal: "2026-12-21" },
      { idEvent: "1", jenis: "loading", tanggal: "2026-12-22" },
      { idEvent: "2", jenis: "delivery", tanggal: "2026-12-21" },
      { idEvent: "1", jenis: "konfirmasi", tanggal: "2026-12-22" },
    ];
    expect(sudahDikabari(pesan, "2026-12-22")).toEqual({ "1": ["konfirmasi", "loading"] });
    expect(sudahDikabari(pesan, "2026-12-21")).toEqual({ "1": ["konfirmasi", "loading"], "2": ["delivery"] });
  });

  it("beda baris mengabaikan garis pemisah & spasi ujung", () => {
    const lama = "*ORDER:*\n🍱 *LUNCH BOX = 65 box*\n1. Nasi\n-------------------------------\nAlamat lama  ";
    const baru = "*ORDER:*\n🍱 *LUNCH BOX = 80 box*\n1. Nasi\n———————————————\nAlamat lama";
    expect(bedaBaris(lama, baru)).toEqual({ tambah: ["🍱 *LUNCH BOX = 80 box*"], hapus: ["🍱 *LUNCH BOX = 65 box*"] });
  });

  it("UPDATE ke-n: baris baru tebal apa adanya, baris lama dicoret tanpa tanda format", () => {
    expect(teksUpdate({ ke: 2, pemesan: "Ibu Lisa", acara: "Pengajian", lama: "A\n*B = 65 box*", baru: "A\n*B = 80 box*" })).toBe(
      "‼️ *UPDATE ke-2* — Ibu Lisa (Pengajian)\n\n*Berubah jadi:*\n*B = 80 box*\n\n*Sebelumnya:*\n~B = 65 box~\n\n_Merujuk brief Konfirmasi New Order sebelumnya._",
    );
    expect(teksUpdate({ ke: 1, pemesan: "X", acara: null, lama: "A\nB", baru: "B\nA" })).toBeNull();
  });

  it("sorot REVISI di PO: dari alamat, cocokkan nama menu dengan baris yang berubah", () => {
    expect(bacaSorot({})).toBeNull();
    const sorot = bacaSorot({ revisi: "3", ubah: ["🥐 *Snack Box [Isi 3 kue] = 65 box*", "3. Pisang Roll Keju"] });
    expect(sorot?.ke).toBe(3);
    expect(kenaSorot("Snack Box [Isi 3 kue]", sorot)).toBe(true);
    expect(kenaSorot("1. Pisang  Roll Keju", sorot)).toBe(true);
    expect(kenaSorot("Lemper", sorot)).toBe(false);
    expect(kenaSorot("Box", sorot)).toBe(false);
    expect(kenaSorot("Snack Box [Isi 3 kue]", null)).toBe(false);
  });
});
