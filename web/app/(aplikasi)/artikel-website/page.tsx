import { CalendarClock, CircleCheck, ExternalLink, Newspaper, PauseCircle } from "lucide-react";
import type { Metadata } from "next";

import { BingkaiTabel, Halaman, KeadaanKosong, KepalaHalaman, Td, Th } from "@/components/halaman";
import { KartuAngka, PapanAngka } from "@/components/kartu-angka";
import { ChipStatus } from "@/components/lencana-status";
import { SaringStatus } from "@/components/saring-status";
import { wajibIzin } from "@/lib/rbac";
import { ambilArtikelWebsite, kinerjaPencarian, kunciGsc, rentang28, SITUS, tokenGsc, type ArtikelWebsite } from "@/lib/seo";

import { TombolTahan } from "./tombol-tahan";

export const metadata: Metadata = { title: "Artikel Website" };
export const dynamic = "force-dynamic";

const tgl = (s: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${s}T00:00:00+07:00`));

const KEADAAN = {
  tayang: { label: "Tayang", nada: "lunas", ikon: CircleCheck },
  terjadwal: { label: "Terjadwal", nada: "info", ikon: CalendarClock },
  ditahan: { label: "Ditahan", nada: "perhatian", ikon: PauseCircle },
} as const;

/** Klik & tayangan Google per halaman panduan (28 hari). Null bila Search Console belum tersambung / menolak. */
async function kinerjaPerHalaman(hariIni: string) {
  const k = kunciGsc();
  if (!k) return null;
  try {
    const r = rentang28(hariIni);
    const baris = await kinerjaPencarian(await tokenGsc(k), { mulai: r.mulai, sampai: r.sampai, dimensi: "page", baris: 500 });
    return new Map(baris.map((b) => [b.kunci.replace(SITUS, ""), b]));
  } catch {
    return null; // halaman SEO & GEO yang menampilkan pesan galatnya
  }
}

export default async function HalamanArtikelWebsite({ searchParams }: { searchParams: Promise<{ keadaan?: string }> }) {
  await wajibIzin("artikel-website");
  const { keadaan = "" } = await searchParams;

  let data: { hari: string; artikel: ArtikelWebsite[] };
  try {
    data = await ambilArtikelWebsite();
  } catch (e) {
    return (
      <Halaman>
        <KepalaHalaman ikon={Newspaper} judul="Artikel Website" />
        <div className="kartu">
          <KeadaanKosong judul="Belum tersambung ke website" keterangan={(e as Error).message} />
        </div>
      </Halaman>
    );
  }
  const kinerja = await kinerjaPerHalaman(data.hari);
  const semua = [...data.artikel].sort((a, b) => (a.terbit < b.terbit ? 1 : -1));
  const hitung = (k: ArtikelWebsite["keadaan"]) => semua.filter((a) => a.keadaan === k).length;
  const berikut = semua.filter((a) => a.keadaan === "terjadwal").sort((a, b) => (a.terbit < b.terbit ? -1 : 1))[0];
  const tampil = keadaan ? semua.filter((a) => a.keadaan === keadaan) : semua;

  return (
    <Halaman>
      <KepalaHalaman
        ikon={Newspaper}
        jumlah={semua.length}
        judul="Artikel Website"
        keterangan="Panduan di tiskacatering.com/panduan tayang otomatis pada tanggalnya (00.05 WIB). Tombol Tahan = rem darurat: artikel langsung hilang dari situs sampai dilanjutkan."
        aksi={
          <a href={`${SITUS}/panduan`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium hover:bg-secondary">
            Buka /panduan <ExternalLink className="size-3.5" />
          </a>
        }
      />
      <div className="flex flex-col gap-6">
        <PapanAngka>
          <KartuAngka ikon={CalendarClock} label="Tayang berikutnya" teks nilai={berikut ? berikut.judul : "Tidak ada jadwal"} keterangan={berikut ? tgl(berikut.terbit) : "Semua artikel sudah tayang"} />
          <KartuAngka ikon={CircleCheck} label="Sudah tayang" nilai={String(hitung("tayang"))} />
          <KartuAngka ikon={CalendarClock} label="Terjadwal" nilai={String(hitung("terjadwal"))} />
          <KartuAngka ikon={PauseCircle} label="Ditahan" nilai={String(hitung("ditahan"))} nada={hitung("ditahan") ? "perhatian" : "netral"} />
        </PapanAngka>

        <SaringStatus
          parameter="keadaan"
          pilihan={[
            { nilai: "", label: "Semua", jumlah: semua.length },
            { nilai: "tayang", label: "Tayang", jumlah: hitung("tayang") },
            { nilai: "terjadwal", label: "Terjadwal", jumlah: hitung("terjadwal") },
            { nilai: "ditahan", label: "Ditahan", jumlah: hitung("ditahan") },
          ]}
        />

        <BingkaiTabel>
          <table className="w-full min-w-[820px]">
            <thead className="border-b">
              <tr>
                <Th>Tayang</Th>
                <Th>Artikel & kata kunci</Th>
                <Th>Kategori</Th>
                <Th>Keadaan</Th>
                <Th className="text-right">Klik / tampil Google</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y">
              {tampil.map((a) => {
                const k = KEADAAN[a.keadaan];
                const g = kinerja?.get(a.path);
                return (
                  <tr key={a.slug}>
                    <Td className="whitespace-nowrap font-mono text-sm">{tgl(a.terbit)}</Td>
                    <Td>
                      {a.keadaan === "tayang" ? (
                        <a href={SITUS + a.path} target="_blank" rel="noreferrer" className="font-medium hover:underline">{a.judul}</a>
                      ) : (
                        <p className="font-medium">{a.judul}</p>
                      )}
                      <p className="text-xs text-muted-foreground">{a.keyword}</p>
                    </Td>
                    <Td className="text-sm">{a.kategori}</Td>
                    <Td><ChipStatus label={k.label} nada={k.nada} ikon={k.ikon} /></Td>
                    <Td className="text-right font-mono text-sm">
                      {a.keadaan !== "tayang" ? "—" : kinerja === null ? <span className="font-sans text-muted-foreground">Belum tersambung</span> : `${g?.klik ?? 0} / ${g?.tayang ?? 0}`}
                    </Td>
                    <Td className="text-right"><TombolTahan slug={a.slug} judul={a.judul} ditahan={a.keadaan === "ditahan"} /></Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {tampil.length === 0 && <KeadaanKosong judul="Tidak ada artikel di sini" />}
        </BingkaiTabel>
      </div>
    </Halaman>
  );
}
