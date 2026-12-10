import { CircleCheck, CircleDashed, CircleX, ExternalLink, Globe, MessageCircle, Search, Sparkles, TrendingUp } from "lucide-react";
import type { Metadata } from "next";

import { BingkaiTabel, Halaman, KepalaHalaman, Pil, Td, Th } from "@/components/halaman";
import { KartuAngka, PapanAngka } from "@/components/kartu-angka";
import { ChipStatus } from "@/components/lencana-status";
import { awalHariWib, JATAH_HARIAN, statusGoogle, susunIndeks } from "@/lib/minta-indeks";
import { prisma } from "@/lib/prisma";
import { wajibIzin } from "@/lib/rbac";
import {
  ambilKlikWa,
  gerak,
  jenisDomain,
  kinerjaPencarian,
  kunciGsc,
  pathDariSitemap,
  PROPERTI_GSC,
  rentang28,
  ringkasPesaing,
  SITUS,
  tokenGsc,
  totalPencarian,
  type BarisPencarian,
  type KlikWa,
} from "@/lib/seo";

import { KlikWhatsApp } from "./klik-whatsapp";
import { MintaIndeks } from "./minta-indeks";

export const metadata: Metadata = { title: "SEO & GEO" };
export const dynamic = "force-dynamic";

type Atas = { p: number; domain: string; judul: string; url: string };
type DetailPeringkat = { kelompok?: string; atas?: Atas[]; sumberAi?: string[] };

const angka = (n: number) => new Intl.NumberFormat("id-ID").format(Math.round(n));
const tglPendek = (d: Date) => new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" }).format(d);
const hariLalu = (n: number) => new Date(Date.now() - n * 86_400_000);
const hariIniWib = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const selisih = (kini: number, lalu: number) => (lalu ? `${kini >= lalu ? "+" : ""}${angka(((kini - lalu) / lalu) * 100)}% dari 28 hari sebelumnya` : "28 hari sebelumnya belum ada data");

/** Semua path publik dari sitemap website — artikel baru otomatis ikut. Galat dilaporkan, tidak ditelan jadi daftar kosong. */
async function daftarHalaman(): Promise<{ paths: string[]; galat: null } | { paths: []; galat: string }> {
  try {
    const r = await fetch(`${SITUS}/sitemap.xml`, { next: { revalidate: 600 }, signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const paths = [...new Set(pathDariSitemap(await r.text()))];
    if (!paths.length) throw new Error("sitemap kosong");
    return { paths, galat: null };
  } catch (e) {
    return { paths: [], galat: (e as Error).message };
  }
}

/** Klik tombol WhatsApp di website. Galat ditampilkan, tidak ditelan jadi angka nol. */
async function dataKlikWa(): Promise<{ status: "ok"; data: KlikWa } | { status: "galat"; pesan: string }> {
  try {
    return { status: "ok", data: await ambilKlikWa(28) };
  } catch (e) {
    return { status: "galat", pesan: (e as Error).message };
  }
}

/** Data Search Console langsung (bukan dari tabel) — selalu segar, tanpa jatah harian yang berarti. */
async function dataPencarian() {
  const kunci = kunciGsc();
  if (!kunci) return { status: "belum" as const };
  try {
    const token = await tokenGsc(kunci);
    const r = rentang28(hariIniWib());
    const [kini, lalu, kueri, halaman] = await Promise.all([
      totalPencarian(token, r.mulai, r.sampai),
      totalPencarian(token, r.mulaiLalu, r.sampaiLalu),
      kinerjaPencarian(token, { mulai: r.mulai, sampai: r.sampai, dimensi: "query", baris: 25 }),
      kinerjaPencarian(token, { mulai: r.mulai, sampai: r.sampai, dimensi: "page", baris: 10 }),
    ]);
    return { status: "ok" as const, kini, lalu, kueri, halaman, rentang: r };
  } catch (e) {
    return { status: "galat" as const, pesan: (e as Error).message };
  }
}

export default async function HalamanSeoGeo() {
  await wajibIzin("seo-geo");

  const seminggu = hariLalu(8);
  const hari = hariIniWib();
  const [teknisMentah, putaranPeringkat, putaranIndeks, cari, sitemap, permintaan, wa] = await Promise.all([
    prisma.seo_checks.findMany({ where: { kind: "teknis", checked_at: { gte: seminggu } }, orderBy: { checked_at: "desc" } }),
    prisma.seo_checks.findMany({ where: { kind: "peringkat" }, distinct: ["checked_at"], orderBy: { checked_at: "desc" }, take: 2, select: { checked_at: true } }),
    prisma.seo_checks.findFirst({ where: { kind: "indeks" }, orderBy: { checked_at: "desc" }, select: { checked_at: true } }),
    dataPencarian(),
    daftarHalaman(),
    prisma.website_index_requests.findMany({ orderBy: { requested_at: "desc" }, select: { path: true, requested_at: true } }),
    dataKlikWa(),
  ]);
  // Tiap butir teknis: hasil terbarunya (butir "Pantau peringkat" hanya ditulis pada hari cek peringkat).
  const teknisMap = new Map(teknisMentah.toReversed().map((t) => [t.query, t]));
  const teknisUrut = [...teknisMap.values()];

  const [kini, lalu] = putaranPeringkat;
  const [peringkat, peringkatLalu, indeks] = await Promise.all([
    kini ? prisma.seo_checks.findMany({ where: { kind: "peringkat", checked_at: kini.checked_at }, orderBy: { id: "asc" } }) : [],
    lalu ? prisma.seo_checks.findMany({ where: { kind: "peringkat", checked_at: lalu.checked_at }, select: { query: true, position: true } }) : [],
    putaranIndeks ? prisma.seo_checks.findMany({ where: { kind: "indeks", checked_at: putaranIndeks.checked_at } }) : [],
  ]);
  const posisiLalu = new Map(peringkatLalu.map((p) => [p.query, p.position]));
  const detail = (d: unknown) => (d ?? {}) as DetailPeringkat;
  const di10 = peringkat.filter((p) => p.position).length;
  const adaAi = peringkat.filter((p) => p.ai_overview).length;
  const dikutip = peringkat.filter((p) => p.ai_cited).length;
  const pesaing = ringkasPesaing(peringkat.map((p) => ({ atas: detail(p.detail).atas ?? [], sumberAi: detail(p.detail).sumberAi ?? [] }))).slice(0, 8);

  // Minta indeks (D-249): permintaan terbaru per halaman + status Google dari putaran cek terakhir.
  const diminta = new Map<string, string>();
  for (const p of permintaan) if (!diminta.has(p.path)) diminta.set(p.path, p.requested_at.toISOString());
  const google = new Map(indeks.map((i) => [i.query, statusGoogle(i.ok, (i.detail as { verdict?: string } | null)?.verdict, i.note)]));
  const susun = susunIndeks(sitemap.paths, diminta, google);
  const terpakaiHariIni = permintaan.filter((p) => p.requested_at >= awalHariWib(hari)).length;
  const penahan = teknisUrut.filter((t) => t.ok === false && ["Website bisa dibuka", "Boleh diindeks Google"].includes(t.query));

  return (
    <Halaman>
      <KepalaHalaman
        ikon={TrendingUp}
        judul="SEO & GEO"
        keterangan="Seberapa mudah tiskacatering.com ditemukan di Google dan dikutip jawaban AI. Cek teknis & indeks tiap pagi 06.30, peringkat kata kunci tiap Senin."
        aksi={
          <a href="https://search.google.com/search-console?resource_id=sc-domain%3Atiskacatering.com" target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium hover:bg-secondary">
            Search Console <ExternalLink className="size-3.5" />
          </a>
        }
      />

      <div className="flex flex-col gap-6">
        {penahan.length > 0 && (
          <section className="rounded-2xl border border-tempo/30 bg-tempo-halus px-5 py-4">
            <p className="font-semibold text-tempo">{penahan.length === 1 ? "Satu hal" : "Dua hal"} menahan peringkat</p>
            <ul className="mt-1 text-[0.9375rem] text-foreground">
              {penahan.map((p) => <li key={p.query}>{p.query}: {p.note}</li>)}
            </ul>
          </section>
        )}

        <PapanAngka>
          <KartuAngka
            ikon={Search}
            label="Klik dari Google · 28 hari"
            nilai={cari.status === "ok" ? angka(cari.kini.klik) : "—"}
            keterangan={cari.status === "ok" ? selisih(cari.kini.klik, cari.lalu.klik) : cari.status === "belum" ? "Search Console belum tersambung" : "Search Console menolak, lihat bawah"}
          />
          <KartuAngka
            ikon={Globe}
            label="Tampil di hasil Google · 28 hari"
            nilai={cari.status === "ok" ? angka(cari.kini.tayang) : "—"}
            keterangan={cari.status === "ok" ? selisih(cari.kini.tayang, cari.lalu.tayang) : undefined}
          />
          <KartuAngka
            ikon={TrendingUp}
            label="Di 10 besar Google"
            nilai={kini ? `${di10} dari ${peringkat.length}` : "—"}
            keterangan={kini ? `kata kunci · dicek ${tglPendek(kini.checked_at)}` : "Pantau peringkat belum berjalan"}
          />
          <KartuAngka
            ikon={Sparkles}
            label="Dikutip jawaban AI Google"
            nilai={kini ? `${dikutip} dari ${adaAi}` : "—"}
            keterangan={kini ? "kata kunci yang memunculkan AI Overview" : undefined}
            nada={kini && adaAi && dikutip ? "info" : "netral"}
          />
        </PapanAngka>

        {/* ── Search Console: yang benar-benar dicari orang ── */}
        <section className="kartu px-5 py-5 sm:px-7 sm:py-6">
          <h2 className="text-lg font-semibold text-primary-strong">Yang diketik orang sampai menemukan Tiska</h2>
          <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">
            Data asli Search Console{cari.status === "ok" ? ` (${cari.rentang.mulai} s.d. ${cari.rentang.sampai}; Google tertinggal ±3 hari)` : ""}. Posisi = rata-rata urutan Tiska di hasil pencarian.
          </p>
          {cari.status === "belum" && <PerluSambung judul="Search Console belum tersambung" isi="Isi GSC_SA_KEY (kunci service account) dan tambahkan email service account-nya sebagai pengguna di Search Console. Langkahnya ada di HANDOVER." />}
          {cari.status === "galat" && <PerluSambung judul="Search Console menolak permintaan" isi={cari.pesan} />}
          {cari.status === "ok" && (
            <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <TabelPencarian judul="Kata kunci" baris={cari.kueri} />
              <TabelPencarian judul="Halaman" baris={cari.halaman.map((b) => ({ ...b, kunci: b.kunci.replace(SITUS, "") || "/" }))} />
            </div>
          )}
        </section>

        {/* ── Klik tombol WhatsApp di website ── */}
        <section className="kartu px-5 py-5 sm:px-7 sm:py-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-primary-strong"><MessageCircle className="size-5" /> Klik tombol WhatsApp di website</h2>
          <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">
            Berapa kali pengunjung tiskacatering.com membuka chat WhatsApp Tiska, 28 hari terakhir. Satu orang bisa mengeklik lebih dari sekali, dan tidak semua yang membuka chat jadi mengirim pesan.
          </p>
          {wa.status === "galat" && <PerluSambung judul="Belum bisa membaca website" isi={wa.pesan} />}
          {wa.status === "ok" && <KlikWhatsApp data={wa.data} hari={hari} keterangan={selisih(wa.data.kini, wa.data.lalu)} />}
        </section>

        {/* ── Peringkat per kata kunci ── */}
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-semibold text-primary-strong">Peringkat per kata kunci</h2>
            <p className="text-[0.9375rem] text-muted-foreground">Google.co.id dari lokasi Jakarta, 10 besar. Kata kunci tiap panduan yang sudah tayang ikut dipantau otomatis.</p>
          </div>
          {peringkat.length === 0 ? (
            <PerluSambung judul="Belum ada hasil peringkat" isi={teknisMap.get("Pantau peringkat Google")?.note ?? "Isi SERPAPI_KEY (gratis 250 cek/bulan di serpapi.com). Cek pertama jalan Senin pagi berikutnya."} />
          ) : (
            <BingkaiTabel>
              <table className="w-full min-w-[760px]">
                <thead className="border-b">
                  <tr><Th>Kata kunci</Th><Th>Posisi Tiska</Th><Th>Tiga teratas</Th><Th>Jawaban AI Google</Th></tr>
                </thead>
                <tbody className="divide-y">
                  {peringkat.map((p) => {
                    const d = detail(p.detail);
                    const g = gerak(p.position, posisiLalu.has(p.query) ? posisiLalu.get(p.query) : undefined);
                    return (
                      <tr key={p.id}>
                        <Td>
                          <p className="font-medium">{p.query}</p>
                          <p className="text-xs text-muted-foreground">{d.kelompok}</p>
                        </Td>
                        <Td>
                          {p.position ? (
                            <a href={p.found_url ?? "#"} target="_blank" rel="noreferrer" className="font-mono font-semibold hover:underline">#{p.position}</a>
                          ) : (
                            <span className="text-muted-foreground">{p.note ?? "Belum di 10 besar"}</span>
                          )}
                          {g && <span className={`ml-2 text-xs ${g.startsWith("naik") || g === "baru masuk" ? "text-lunas" : "text-tempo"}`}>{g}</span>}
                        </Td>
                        <Td className="text-sm text-muted-foreground">{(d.atas ?? []).slice(0, 3).map((a) => a.domain).join(" · ") || "—"}</Td>
                        <Td>
                          {!p.ai_overview ? <span className="text-sm text-muted-foreground">Tidak ada</span>
                            : p.ai_cited ? <ChipStatus label="Tiska dikutip" nada="lunas" ikon={CircleCheck} />
                            : p.ai_cited === false ? <ChipStatus label="Ada, Tiska belum dikutip" nada="perhatian" ikon={CircleDashed} />
                            : <ChipStatus label="Ada" nada="netral" />}
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </BingkaiTabel>
          )}
        </section>

        {pesaing.length > 0 && (
          <section className="kartu px-5 py-5 sm:px-7 sm:py-6">
            <h2 className="text-lg font-semibold text-primary-strong">Pesaing yang paling sering muncul</h2>
            <ul className="mt-3 grid gap-x-8 gap-y-2.5 md:grid-cols-2">
              {pesaing.map((x) => (
                <li key={x.domain} className="flex flex-wrap items-center gap-2 text-[0.9375rem]">
                  <span className="font-medium">{x.domain}</span>
                  {jenisDomain(x.domain) === "platform" && <Pil>Platform</Pil>}
                  <span className="text-muted-foreground">
                    muncul di {x.muncul} kata kunci{x.terbaik < 99 ? `, terbaik #${x.terbaik}` : ""}{x.dikutipAi ? ` · dikutip AI ${x.dikutipAi}×` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ── Indeks ── */}
        <MintaIndeks
          belum={susun.belum}
          selesai={susun.selesai}
          diGoogle={susun.diGoogle}
          total={sitemap.paths.length}
          dicek={putaranIndeks ? tglPendek(putaranIndeks.checked_at) : null}
          terpakai={terpakaiHariIni}
          jatah={JATAH_HARIAN}
          hariIni={hari}
          situs={SITUS}
          properti={PROPERTI_GSC}
          galat={sitemap.galat}
        />

        {/* ── Teknis ── */}
        <section className="kartu px-5 py-5 sm:px-7 sm:py-6">
          <h2 className="text-lg font-semibold text-primary-strong">Kesehatan teknis situs</h2>
          {teknisUrut.length === 0 ? (
            <p className="mt-2 text-[0.9375rem] text-muted-foreground">Belum ada cek. Cek pertama jalan besok 06.30 WIB.</p>
          ) : (
            <ul className="mt-3 divide-y">
              {teknisUrut.map((t) => (
                <li key={t.query} className="flex items-start gap-3 py-3">
                  {t.ok === true ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-lunas" /> : t.ok === false ? <CircleX className="mt-0.5 size-5 shrink-0 text-tempo" /> : <CircleDashed className="mt-0.5 size-5 shrink-0 text-muted-foreground" />}
                  <div>
                    <p className="font-medium">{t.query}</p>
                    <p className="text-sm text-muted-foreground">{t.note} <span className="whitespace-nowrap">· {tglPendek(t.checked_at)}</span></p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Halaman>
  );
}

function PerluSambung({ judul, isi }: { judul: string; isi: string }) {
  return (
    <div className="mt-3 rounded-xl border border-dashed px-4 py-3">
      <p className="font-medium">{judul}</p>
      <p className="text-sm text-muted-foreground">{isi}</p>
    </div>
  );
}

function TabelPencarian({ judul, baris }: { judul: string; baris: BarisPencarian[] }) {
  if (!baris.length) return <p className="text-[0.9375rem] text-muted-foreground">Belum ada data {judul.toLowerCase()} pada rentang ini.</p>;
  return (
    <BingkaiTabel>
      <table className="w-full">
        <thead className="border-b">
          <tr><Th>{judul}</Th><Th className="text-right">Klik</Th><Th className="text-right">Tampil</Th><Th className="text-right">Posisi</Th></tr>
        </thead>
        <tbody className="divide-y">
          {baris.map((b) => (
            <tr key={b.kunci}>
              <Td className="max-w-[320px] truncate text-sm">{b.kunci}</Td>
              <Td className="text-right font-mono text-sm">{angka(b.klik)}</Td>
              <Td className="text-right font-mono text-sm">{angka(b.tayang)}</Td>
              <Td className="text-right font-mono text-sm">{b.posisi.toFixed(1).replace(".", ",")}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    </BingkaiTabel>
  );
}
