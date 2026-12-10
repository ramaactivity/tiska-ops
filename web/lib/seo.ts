/**
 * Pantau SEO & GEO website tiskacatering.com (D-248). Diadaptasi dari Atapura Ops (seo-pantau.ts + gsc.ts).
 *
 * Sumber data:
 *  - SerpApi (SERPAPI_KEY, gratis 250 cek/bulan): peringkat Google.co.id dari Jakarta + AI Overview (GEO).
 *  - Search Console lewat service account (GSC_SA_KEY): status indeks per halaman + kata kunci/klik/tayangan asli.
 *  - Jembatan website (WEBSITE_OPS_SECRET): daftar panduan & tombol tahan (website /api/panduan),
 *    klik tombol WhatsApp (website /api/wa-klik).
 * Modul ini murni kecuali fungsi yang menerima `ambil` (fetch) — dites lib/seo.test.ts.
 */
import { importPKCS8, SignJWT } from "jose";

export const SITUS = "https://tiskacatering.com";
export const DOMAIN_KITA = ["tiskacatering.com"] as const;
export const PROPERTI_GSC = "sc-domain:tiskacatering.com";

export type KelompokKataKunci = "Inti" | "Lokal" | "Artikel" | "Pertanyaan AI";

/**
 * Kata kunci tetap (riset 4 Des 2026: autocomplete Google + SERP). Keyword tiap panduan yang sudah tayang ditambahkan
 * otomatis dari website (kelompok "Artikel"), dibatasi BATAS_KATA_KUNCI supaya jatah SerpApi gratis cukup:
 * 30 × ±4,3 minggu ≈ 129 cek + susulan AI Overview ≤ 10/minggu, di bawah 250/bulan.
 */
export const KATA_KUNCI: { q: string; kelompok: KelompokKataKunci }[] = [
  { q: "tiska catering", kelompok: "Inti" },
  { q: "catering kantor jakarta", kelompok: "Inti" },
  { q: "catering perusahaan jakarta", kelompok: "Inti" },
  { q: "catering pernikahan jakarta", kelompok: "Inti" },
  { q: "catering pernikahan bogor", kelompok: "Inti" },
  { q: "catering premium jakarta", kelompok: "Inti" },
  { q: "catering halal jakarta", kelompok: "Inti" },
  { q: "catering bogor", kelompok: "Lokal" },
  { q: "catering kantor jakarta selatan", kelompok: "Lokal" },
  { q: "catering harian kantor jakarta", kelompok: "Lokal" },
  { q: "catering premium bogor", kelompok: "Lokal" },
  { q: "catering prasmanan jakarta", kelompok: "Lokal" },
  // Halaman wilayah Jakarta di website (4 Des 2026).
  { q: "catering jakarta pusat", kelompok: "Lokal" },
  { q: "catering jakarta timur", kelompok: "Lokal" },
  { q: "catering jakarta utara", kelompok: "Lokal" },
  { q: "catering jakarta barat", kelompok: "Lokal" },
  { q: "rekomendasi catering kantor jakarta", kelompok: "Pertanyaan AI" },
  { q: "catering pernikahan bogor yang bagus", kelompok: "Pertanyaan AI" },
  { q: "rekomendasi catering prasmanan jakarta", kelompok: "Pertanyaan AI" },
];
export const BATAS_KATA_KUNCI = 30;
export const MAKS_SUSULAN_AI = 10;

/** Gabung kata kunci tetap + keyword panduan tayang (tanpa ganda, maksimal BATAS_KATA_KUNCI). */
export function susunKataKunci(keywordArtikel: string[]) {
  const ada = new Set(KATA_KUNCI.map((k) => k.q));
  const tambahan = [...new Set(keywordArtikel.map((k) => k.trim().toLowerCase()).filter((k) => k && !ada.has(k)))].map((q) => ({
    q,
    kelompok: "Artikel" as const,
  }));
  return [...KATA_KUNCI, ...tambahan].slice(0, BATAS_KATA_KUNCI);
}

// ─── Hasil SerpApi ───────────────────────────────────────────────────────────

/** Domain tanpa "www." ("https://www.detik.com/x" → "detik.com"); null bila bukan URL. */
export function domainDari(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}
export const domainKita = (d: string | null) => !!d && DOMAIN_KITA.some((k) => d === k || d.endsWith(`.${k}`));
export const domainGoogle = (d: string | null) => !!d && /(^|\.)google\.[a-z.]+$/.test(d);

/** Domain asli satu hasil organik (link pengalihan Google dibuka lewat displayed_link; video → youtube.com). */
export function domainAsli(o: { link?: string; displayed_link?: string; source?: string }): string | null {
  const d = domainDari(o.link);
  if (d && !domainGoogle(d)) return d;
  const tampil = o.displayed_link?.trim().split(/\s/)[0];
  const t = tampil ? domainDari(/^https?:\/\//.test(tampil) ? tampil : `https://${tampil}`) : null;
  if (t && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(t) && !domainGoogle(t)) return t;
  return /^youtube/i.test(o.source ?? "") ? "youtube.com" : null;
}

/** Marketplace, media sosial & direktori diberi label supaya pesaing katering tidak tenggelam. */
const BUKAN_PESAING = [
  "tokopedia.com", "shopee.co.id", "gofood.co.id", "grab.com", "bukalapak.com", "lazada.co.id", "blibli.com",
  "youtube.com", "facebook.com", "instagram.com", "tiktok.com", "bridestory.com", "weddingku.com", "weddingmarket.com",
  "tripadvisor.com", "tripadvisor.co.id", "restaurantguru.com", "linkedin.com",
];
export const jenisDomain = (d: string) => (BUKAN_PESAING.some((m) => d === m || d.endsWith(`.${m}`)) ? "platform" : "situs");

export type HasilPeringkat = {
  position: number | null;
  foundUrl: string | null;
  aiOverview: boolean;
  aiCited: boolean | null;
  tokenAi: string | null;
  atas: { p: number; domain: string; judul: string; url: string }[];
  sumberAi: string[];
};

type OrganikSerp = { position?: number; link?: string; title?: string; displayed_link?: string; source?: string };
type AiSerp = { references?: { link?: string }[]; page_token?: string; error?: string } | undefined;

export function ringkasSerp(j: { organic_results?: OrganikSerp[]; ai_overview?: AiSerp }): HasilPeringkat {
  const organik = (j.organic_results ?? []).filter((o) => o.link).map((o) => ({ ...o, domain: domainAsli(o) }));
  const kita = organik.find((o) => domainKita(o.domain));
  const ai = j.ai_overview;
  const sumberAi = sumberDariAi(ai);
  return {
    position: kita?.position ?? null,
    foundUrl: kita?.link ?? null,
    aiOverview: !!ai && !ai.error,
    aiCited: ai && !ai.error && !ai.page_token ? sumberAi.some(domainKita) : null,
    tokenAi: ai?.page_token ?? null,
    atas: organik.slice(0, 10).map((o, i) => ({ p: o.position ?? i + 1, domain: o.domain ?? "", judul: o.title ?? "", url: o.link! })),
    sumberAi,
  };
}

export function sumberDariAi(ai: AiSerp): string[] {
  return [...new Set((ai?.references ?? []).map((r) => domainDari(r.link)).filter((d): d is string => !!d && !domainGoogle(d)))];
}

/** Pesaing yang paling sering muncul di 10 teratas (situs kita tidak dihitung). */
export function ringkasPesaing(daftar: { atas: { p: number; domain: string }[]; sumberAi: string[] }[]) {
  const peta = new Map<string, { domain: string; muncul: number; terbaik: number; dikutipAi: number }>();
  const ambil = (d: string) => peta.get(d) ?? { domain: d, muncul: 0, terbaik: 99, dikutipAi: 0 };
  for (const k of daftar) {
    for (const d of new Set(k.atas.map((a) => a.domain))) {
      if (!d || domainKita(d) || domainGoogle(d)) continue;
      const p = Math.min(...k.atas.filter((a) => a.domain === d).map((a) => a.p));
      const x = ambil(d);
      peta.set(d, { ...x, muncul: x.muncul + 1, terbaik: Math.min(x.terbaik, p) });
    }
    for (const d of k.sumberAi) {
      if (domainKita(d) || domainGoogle(d)) continue;
      const x = ambil(d);
      peta.set(d, { ...x, dikutipAi: x.dikutipAi + 1 });
    }
  }
  return [...peta.values()].sort((a, b) => b.muncul - a.muncul || b.dikutipAi - a.dikutipAi || a.terbaik - b.terbaik);
}

/** "naik 3" / "turun 2" / "baru masuk" / "keluar 10 besar" / null (tetap / tak ada data). */
export function gerak(sekarang: number | null, sebelum: number | null | undefined): string | null {
  if (sebelum === undefined) return null;
  if (sekarang && !sebelum) return "baru masuk";
  if (!sekarang && sebelum) return "keluar 10 besar";
  if (!sekarang || !sebelum || sekarang === sebelum) return null;
  return sekarang < sebelum ? `naik ${sebelum - sekarang}` : `turun ${sekarang - sebelum}`;
}

// ─── Search Console (service account) ─────────────────────────────────────────

type KunciSa = { client_email: string; private_key: string };

/** GSC_SA_KEY: isi file JSON apa adanya, atau base64 satu baris. Null bila belum diisi. */
export function kunciGsc(isi = process.env.GSC_SA_KEY): KunciSa | null {
  if (!isi?.trim()) return null;
  const teks = isi.trim().startsWith("{") ? isi : Buffer.from(isi, "base64").toString("utf8");
  const k = JSON.parse(teks) as KunciSa;
  if (!k.client_email || !k.private_key) throw new Error("GSC_SA_KEY bukan kunci service account");
  return k;
}

export async function tokenGsc(k: KunciSa, ambil: typeof fetch = fetch): Promise<string> {
  const kini = Math.floor(Date.now() / 1000);
  const jwt = await new SignJWT({ scope: "https://www.googleapis.com/auth/webmasters.readonly" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(k.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(kini)
    .setExpirationTime(kini + 3600)
    .sign(await importPKCS8(k.private_key, "RS256"));
  const r = await ambil("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const j = (await r.json()) as { access_token?: string; error_description?: string; error?: string };
  if (!r.ok || !j.access_token) throw new Error(`token Google gagal: ${j.error_description ?? j.error ?? r.status}`);
  return j.access_token;
}

export type HasilInspeksi = { verdict: string; coverageState: string | null; lastCrawlTime: string | null };

export async function inspeksiUrl(token: string, url: string, ambil: typeof fetch = fetch): Promise<HasilInspeksi> {
  const r = await ambil("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ inspectionUrl: url, siteUrl: PROPERTI_GSC, languageCode: "id" }),
  });
  const j = (await r.json()) as {
    inspectionResult?: { indexStatusResult?: { verdict?: string; coverageState?: string; lastCrawlTime?: string } };
    error?: { message?: string };
  };
  if (!r.ok) throw new Error(`inspeksi ${url} gagal: ${j.error?.message ?? r.status}`);
  const s = j.inspectionResult?.indexStatusResult ?? {};
  return { verdict: s.verdict ?? "VERDICT_UNSPECIFIED", coverageState: s.coverageState ?? null, lastCrawlTime: s.lastCrawlTime ?? null };
}

export type BarisPencarian = { kunci: string; klik: number; tayang: number; posisi: number };

/** Search Analytics: klik, tayangan, posisi rata-rata per dimensi (query/page) pada rentang tanggal. */
export async function kinerjaPencarian(
  token: string,
  opsi: { mulai: string; sampai: string; dimensi: "query" | "page"; baris?: number },
  ambil: typeof fetch = fetch,
): Promise<BarisPencarian[]> {
  const r = await ambil(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(PROPERTI_GSC)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ startDate: opsi.mulai, endDate: opsi.sampai, dimensions: [opsi.dimensi], rowLimit: opsi.baris ?? 25 }),
    },
  );
  const j = (await r.json()) as {
    rows?: { keys: string[]; clicks: number; impressions: number; position: number }[];
    error?: { message?: string };
  };
  if (!r.ok) throw new Error(`Search Console menolak: ${j.error?.message ?? r.status}`);
  return (j.rows ?? []).map((b) => ({ kunci: b.keys[0], klik: b.clicks, tayang: b.impressions, posisi: b.position }));
}

/** Total klik/tayangan/posisi untuk satu rentang (tanpa dimensi). */
export async function totalPencarian(token: string, mulai: string, sampai: string, ambil: typeof fetch = fetch) {
  const r = await ambil(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(PROPERTI_GSC)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ startDate: mulai, endDate: sampai }),
    },
  );
  const j = (await r.json()) as { rows?: { clicks: number; impressions: number; position: number }[]; error?: { message?: string } };
  if (!r.ok) throw new Error(`Search Console menolak: ${j.error?.message ?? r.status}`);
  const b = j.rows?.[0];
  return { klik: b?.clicks ?? 0, tayang: b?.impressions ?? 0, posisi: b?.position ?? null };
}

/** Rentang 28 hari terakhir yang datanya sudah lengkap (Search Console tertinggal ±3 hari) + 28 hari sebelumnya. */
export function rentang28(hariIni: string) {
  const geser = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const sampai = geser(hariIni, -3);
  const mulai = geser(sampai, -27);
  return { mulai, sampai, mulaiLalu: geser(mulai, -28), sampaiLalu: geser(mulai, -1) };
}

export type StatusIndeks = "di_google" | "belum" | "masalah";
export const statusDariVerdict = (v: string): StatusIndeks => (v === "PASS" ? "di_google" : v === "FAIL" ? "masalah" : "belum");

/** Urutan prioritas minta indeks: beranda → korporat & Jakarta → layanan → area → panduan → sisanya → /en. */
export function nilaiHalaman(path: string): number {
  if (path === "/") return 100;
  if (/^\/(layanan\/katering-korporat|area\/jakarta)$/.test(path)) return 95;
  if (path.startsWith("/layanan")) return 90;
  if (path.startsWith("/area")) return 85;
  if (path.startsWith("/panduan/")) return 80;
  if (/^\/(tentang|menu|panduan|kabar)/.test(path)) return 70;
  if (path.startsWith("/en")) return 30;
  return 50;
}

/** Path halaman dari sitemap.xml website (satu berkas, bukan indeks). */
export function pathDariSitemap(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/^https?:\/\/[^/]+/, "") || "/");
}

// ─── Jembatan website (panduan) ───────────────────────────────────────────────

export type ArtikelWebsite = {
  slug: string;
  path: string;
  judul: string;
  kategori: string;
  keyword: string;
  terbit: string;
  diperbarui: string | null;
  keadaan: "tayang" | "terjadwal" | "ditahan";
};

export async function ambilArtikelWebsite(ambil: typeof fetch = fetch): Promise<{ hari: string; artikel: ArtikelWebsite[] }> {
  const rahasia = process.env.WEBSITE_OPS_SECRET;
  if (!rahasia) throw new Error("WEBSITE_OPS_SECRET belum diisi");
  const r = await ambil(`${SITUS}/api/panduan`, { headers: { "x-ops-secret": rahasia }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`website menjawab ${r.status}`);
  return (await r.json()) as { hari: string; artikel: ArtikelWebsite[] };
}

export type KlikWa = {
  hari: number;
  kini: number;
  lalu: number;
  perHari: { tanggal: string; klik: number }[];
  halaman: { kunci: string; klik: number }[];
  tombol: { kunci: string; klik: number }[];
};

/** Klik tombol WhatsApp di website, `hari` hari terakhir + periode sebelumnya (hari dihitung WIB). */
export async function ambilKlikWa(hari = 28, ambil: typeof fetch = fetch): Promise<KlikWa> {
  const rahasia = process.env.WEBSITE_OPS_SECRET;
  if (!rahasia) throw new Error("WEBSITE_OPS_SECRET belum diisi");
  const r = await ambil(`${SITUS}/api/wa-klik?hari=${hari}`, { headers: { "x-ops-secret": rahasia }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`website menjawab ${r.status}`);
  return (await r.json()) as KlikWa;
}
