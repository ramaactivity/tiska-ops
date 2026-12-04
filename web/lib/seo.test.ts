import { describe, expect, it } from "vitest";

import { domainAsli, gerak, nilaiHalaman, pathDariSitemap, rentang28, ringkasPesaing, ringkasSerp, susunKataKunci, KATA_KUNCI, BATAS_KATA_KUNCI } from "./seo";

describe("ringkasSerp", () => {
  it("menemukan posisi Tiska, membuka link pengalihan Google, dan membaca kutipan AI Overview", () => {
    const h = ringkasSerp({
      organic_results: [
        { position: 1, link: "https://www.google.co.id/goto?url=x", displayed_link: "https://www.jagarasa.com › catering", title: "A" },
        { position: 2, link: "https://tiskacatering.com/layanan/katering-korporat", title: "Tiska" },
      ],
      ai_overview: { references: [{ link: "https://tiskacatering.com/panduan/x" }, { link: "https://popbela.com/y" }] },
    });
    expect(h.position).toBe(2);
    expect(h.atas[0].domain).toBe("jagarasa.com");
    expect(h.aiOverview).toBe(true);
    expect(h.aiCited).toBe(true);
    expect(h.sumberAi).toEqual(["tiskacatering.com", "popbela.com"]);
  });

  it("AI Overview yang butuh susulan → aiCited belum diketahui", () => {
    const h = ringkasSerp({ organic_results: [], ai_overview: { page_token: "abc" } });
    expect(h.aiCited).toBeNull();
    expect(h.tokenAi).toBe("abc");
  });
});

describe("pembantu", () => {
  it("domain video → youtube.com", () => {
    expect(domainAsli({ link: "https://www.google.com/x", displayed_link: "434 rb penayangan", source: "YouTube · Tiska" })).toBe("youtube.com");
  });
  it("pesaing diurutkan menurut kemunculan, situs kita tidak dihitung", () => {
    const p = ringkasPesaing([
      { atas: [{ p: 1, domain: "a.com" }, { p: 2, domain: "tiskacatering.com" }], sumberAi: ["b.com"] },
      { atas: [{ p: 3, domain: "a.com" }], sumberAi: [] },
    ]);
    expect(p.map((x) => x.domain)).toEqual(["a.com", "b.com"]);
    expect(p[0]).toMatchObject({ muncul: 2, terbaik: 1 });
  });
  it("gerak peringkat", () => {
    expect(gerak(3, 7)).toBe("naik 4");
    expect(gerak(null, 4)).toBe("keluar 10 besar");
    expect(gerak(5, null)).toBe("baru masuk");
    expect(gerak(5, undefined)).toBeNull();
  });
  it("kata kunci artikel ditambahkan tanpa ganda dan dibatasi", () => {
    const k = susunKataKunci(["Catering Bogor", ...Array.from({ length: 40 }, (_, i) => `kw ${i}`)]);
    expect(k.length).toBe(BATAS_KATA_KUNCI);
    expect(k.filter((x) => x.q === "catering bogor").length).toBe(1);
    expect(k[KATA_KUNCI.length]).toEqual({ q: "kw 0", kelompok: "Artikel" });
  });
  it("rentang 28 hari menyisakan jeda data Search Console", () => {
    expect(rentang28("2026-12-04")).toEqual({ mulai: "2026-11-04", sampai: "2026-12-01", mulaiLalu: "2026-10-07", sampaiLalu: "2026-11-03" });
  });
  it("sitemap → path, prioritas halaman", () => {
    expect(pathDariSitemap("<loc>https://tiskacatering.com</loc><loc>https://tiskacatering.com/area/jakarta</loc>")).toEqual(["/", "/area/jakarta"]);
    expect(nilaiHalaman("/area/jakarta")).toBeGreaterThan(nilaiHalaman("/area/bogor"));
    expect(nilaiHalaman("/en/areas/jakarta")).toBeLessThan(nilaiHalaman("/panduan/x"));
  });
});
