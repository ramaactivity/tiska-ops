import { describe, expect, it } from "vitest";

import { awalHariWib, statusGoogle, susunIndeks, type StatusGoogle } from "./minta-indeks";

describe("statusGoogle", () => {
  it("PASS = di Google, FAIL = masalah, lainnya = belum; keterangan diterjemahkan", () => {
    expect(statusGoogle(true, "PASS", "Submitted and indexed")).toEqual({ status: "di_google", keterangan: "Sudah di Google" });
    expect(statusGoogle(false, "FAIL", "Server error (5xx)")).toEqual({ status: "masalah", keterangan: "Server error (5xx)" });
    expect(statusGoogle(false, "NEUTRAL", "URL is unknown to Google").keterangan).toBe("Google belum tahu halaman ini");
    expect(statusGoogle(null, undefined, null)).toEqual({ status: "belum", keterangan: "Belum di Google" });
    // Keterangan yang benar-benar dikirim API untuk properti Tiska (bahasa Indonesia).
    expect(statusGoogle(true, "PASS", "Dikirim dan diindeks").keterangan).toBe("Sudah di Google");
    expect(statusGoogle(false, "NEUTRAL", "Ditemukan - saat ini tidak diindeks").keterangan).toBe("Sudah ditemukan Google, belum dimasukkan");
  });
});

describe("susunIndeks", () => {
  const g = (status: StatusGoogle["status"], keterangan = "x"): StatusGoogle => ({ status, keterangan });

  it("antrean: belum diminta & belum di Google, urut kepentingan; selesai: diminta-belum-masuk dulu", () => {
    const paths = ["/panduan/a", "/", "/layanan/katering-korporat", "/panduan/b", "/en", "/kabar"];
    const diminta = new Map([["/panduan/a", "2026-12-04T10:00:00Z"], ["/panduan/b", "2026-12-03T10:00:00Z"]]);
    const google = new Map([["/", g("di_google")], ["/panduan/b", g("di_google")], ["/kabar", g("belum", "Halaman pengalihan (wajar, tidak perlu diminta)")]]);
    const r = susunIndeks(paths, diminta, google);
    expect(r.belum.map((h) => h.path)).toEqual(["/layanan/katering-korporat", "/en"]);
    expect(r.selesai.map((h) => h.path)).toEqual(["/panduan/a", "/panduan/b", "/"]);
    expect(r.diGoogle).toBe(2);
  });

  it("halaman yang belum pernah dicek tetap masuk antrean (artikel baru)", () => {
    const r = susunIndeks(["/panduan/baru"], new Map(), new Map());
    expect(r.belum).toEqual([{ path: "/panduan/baru", diminta: undefined, google: undefined }]);
  });
});

it("awalHariWib = 00.00 WIB", () => {
  expect(awalHariWib("2026-12-04").toISOString()).toBe("2026-12-03T17:00:00.000Z");
});
