// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { daftarDraf, hapusDraf, sebabGagal, simpanDraf, waktuDraf, type Draf } from "./draf-lokal";

const draf = (id: string, beda: Partial<Draf> = {}): Draf => ({
  id, jenis: "penawaran", alamat: "/penawaran/baru", judul: "Anita", ringkas: "", waktu: Date.now(), patokan: "", isi: { a: 1 }, ...beda,
});

describe("draft lokal", () => {
  beforeEach(() => localStorage.clear());

  it("tersimpan, terurut terbaru, dan terpisah per akun & jenis dokumen", () => {
    simpanDraf("41", draf("a", { waktu: Date.now() - 5000 }));
    simpanDraf("41", draf("b"));
    simpanDraf("41", draf("c", { jenis: "tagihan" }));
    simpanDraf("4", draf("d"));
    expect(daftarDraf("41", "penawaran").map((d) => d.id)).toEqual(["b", "a"]);
    expect(daftarDraf("4", "penawaran").map((d) => d.id)).toEqual(["d"]);
    hapusDraf("41", "b");
    expect(daftarDraf("41", "penawaran").map((d) => d.id)).toEqual(["a"]);
  });

  it("draft rusak tidak menyembunyikan yang lain; yang lewat 30 hari dibersihkan", () => {
    localStorage.setItem("tiska-draf:41:rusak", "{");
    simpanDraf("41", draf("lama", { waktu: Date.now() - 31 * 86_400_000 }));
    simpanDraf("41", draf("a"));
    expect(daftarDraf("41", "penawaran").map((d) => d.id)).toEqual(["a"]);
    expect(localStorage.getItem("tiska-draf:41:lama")).toBeNull();
  });

  it("browser menolak menyimpan → false, bukan diam", () => {
    const m = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("penuh"); });
    expect(simpanDraf("41", draf("a"))).toBe(false);
    m.mockRestore();
  });

  it("hanya pengalihan ?tersimpan=1 yang berarti tersimpan", () => {
    const alih = (ke: string) => Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;push;${ke};307;` });
    expect(sebabGagal(alih("/penawaran/859?tersimpan=1"))).toBe("tersimpan");
    expect(sebabGagal(alih("/masuk"))).toBe("lain");
    expect(sebabGagal(Object.assign(new Error(), { name: "UnrecognizedActionError" }))).toBe("aplikasi-baru");
    expect(sebabGagal(new TypeError("Failed to fetch"))).toBe("koneksi");
    expect(sebabGagal(new Error("x"), false)).toBe("koneksi");
    expect(sebabGagal(new Error("Sesi berakhir"))).toBe("lain");
  });

  it("waktu memakai hari WIB", () => {
    const kini = Date.parse("2026-12-29T01:00:00+07:00");
    expect(waktuDraf(kini - 60_000, kini)).toBe("hari ini 00.59");
    expect(waktuDraf(kini - 2 * 3_600_000, kini)).toBe("kemarin 23.00");
    expect(waktuDraf(Date.parse("2026-12-27T09:10:00+07:00"), kini)).toBe("27 Des 09.10");
  });
});
