import { AlertTriangle, Plus } from "lucide-react";

import { MobilHari } from "@/components/mobil-hari";
import { TandaMemuat } from "@/components/tanda-memuat";
import Link from "@/components/ui/intent-link";
import { KEPERLUAN, labelWaktu, mobilPadaTanggal, type Pemakaian } from "@/lib/jadwal-mobil";
import { HARI_PENDEK, labelTanggal } from "@/lib/kalender";
import { cn } from "@/lib/utils";

import { JUDUL } from "../event/[id]/gaya";

type Mobil = { id: string; nama: string; pelat: string | null };
type Alamat = (x: Record<string, string>) => string;

const GAYA: Record<Pemakaian["jenis"], string> = {
  kloter: "bg-primary/[0.08] text-primary-strong hover:bg-primary/[0.14]",
  event: "bg-primary/[0.08] text-primary-strong hover:bg-primary/[0.14]",
  antar: "border border-dashed border-info/60 bg-card text-info hover:bg-info-halus",
  owner: "bg-secondary text-foreground hover:bg-accent",
  servis: "bg-muted text-muted-foreground hover:bg-accent",
  lainnya: "bg-secondary text-foreground hover:bg-accent",
};
const jenisPendek = (p: Pemakaian) => (p.kloter ? `Kloter ${p.kloter}` : p.jenis === "owner" ? "Owner" : KEPERLUAN[p.jenis as keyof typeof KEPERLUAN]);
const judulPenuh = (p: Pemakaian, mobil?: string) => [mobil, labelWaktu(p), jenisPendek(p), p.judul, p.supir].filter(Boolean).join(" · ");

/** Rincian satu hari (HP minggu & semua ukuran di tampilan bulan): mobil kosong / dipakai ke mana. */
export function RincianHari({ mobil, pakai, tanggal, libur, buka }: { mobil: Mobil[]; pakai: Pemakaian[]; tanggal: string; libur?: string; buka: (p: Pemakaian) => string }) {
  return (
    <>
      <h2 className={cn(JUDUL, "pb-4")}>
        {labelTanggal(tanggal)}
        {libur ? <span className="text-base font-normal text-tempo"> · {libur}</span> : null}
      </h2>
      <MobilHari mobil={mobil} pakai={pakai.map((p) => ({ ...p, href: buka(p) }))} tanggal={tanggal} bolehJadwal />
    </>
  );
}

/** Papan seminggu: baris = mobil, kolom = hari (layar lebar); HP = deretan hari + rincian hari terpilih. */
export function PapanMinggu({
  tujuh,
  mobil,
  pakai,
  pilih,
  hariIni,
  merah,
  alamat,
  buka,
}: {
  tujuh: string[];
  mobil: Mobil[];
  pakai: Pemakaian[];
  pilih: string;
  hariIni: string;
  merah: Map<string, string>;
  alamat: Alamat;
  buka: (p: Pemakaian) => string;
}) {
  const perHari = tujuh.map((t) => mobilPadaTanggal(mobil, pakai, t));
  return (
    <>
      <div className="md:hidden">
        <div className="grid grid-cols-7 gap-1 border-t px-2 py-3">
          {tujuh.map((t, i) => {
            const dipakai = perHari[i].some((m) => m.tugas.length);
            return (
              <Link
                key={t}
                href={alamat({ hari: t })}
                scroll={false}
                aria-current={t === pilih ? "date" : undefined}
                className={cn("relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-xs transition-colors", t === pilih ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/60")}
              >
                {HARI_PENDEK[i]}
                <span className={cn("font-mono text-base tabular-nums", t !== pilih && (merah.has(t) ? "text-tempo" : "text-foreground"))}>{Number(t.slice(8))}</span>
                <span className={cn("size-1.5 rounded-full", dipakai ? (t === pilih ? "bg-primary-foreground" : "bg-primary") : "bg-transparent")} aria-hidden="true" />
              <TandaMemuat />
</Link>
            );
          })}
        </div>
        <div className="border-t px-4 py-5">
          <RincianHari mobil={mobil} pakai={pakai} tanggal={pilih} libur={merah.get(pilih)} buka={buka} />
        </div>
      </div>

      <div className="hidden md:block">
        <div className="grid grid-cols-[9.5rem_repeat(7,minmax(0,1fr))] border-t">
          <span className="border-b bg-muted/30" />
          {tujuh.map((t, i) => (
            <span key={t} className="flex items-baseline gap-1.5 border-b border-l bg-muted/30 px-2 py-2 text-xs font-medium text-muted-foreground" title={merah.get(t)}>
              {HARI_PENDEK[i]}
              <span className={cn("font-mono text-sm tabular-nums", t === hariIni ? "font-semibold text-primary" : merah.has(t) ? "text-tempo" : "text-foreground")}>{Number(t.slice(8))}</span>
            </span>
          ))}
          {mobil.map((m, r) => (
            <div key={m.id} className="contents">
              <div className="flex flex-col justify-center border-b px-4 py-3">
                <span className="truncate font-medium">{m.nama}</span>
                {m.pelat ? <span className="truncate font-mono text-xs text-muted-foreground">{m.pelat}</span> : null}
              </div>
              {tujuh.map((t, i) => {
                const sel = perHari[i][r];
                return (
                  <div key={t} className={cn("group relative flex min-h-24 flex-col gap-1 border-b border-l p-1.5", t === hariIni && "bg-primary/[0.03]")}>
                    {sel.tugas.map((p) => (
                      <Link
                        key={p.kunci}
                        href={buka(p)}
                        scroll={false}
                        title={judulPenuh(p)}
                        className={cn("relative block rounded-md px-1.5 py-1 text-xs transition-colors", GAYA[p.jenis], sel.bentrok.includes(p.kunci) && "ring-1 ring-perhatian")}
                      >
                        <span className="flex items-center gap-1 font-mono text-[11px] tabular-nums opacity-80">
                          {sel.bentrok.includes(p.kunci) ? <AlertTriangle className="size-3 shrink-0 text-perhatian" aria-label="Bentrok" /> : null}
                          <span className="truncate">
                            {labelWaktu(p)} · {jenisPendek(p)}
                          </span>
                        </span>
                        <span className="line-clamp-2 font-medium">{p.judul}</span>
                        <TandaMemuat />
                      </Link>
                    ))}
                    <Link
                      href={alamat({ hari: t, jadwal: "baru", mobil: m.id, tanggal: t })}
                      scroll={false}
                      className="mt-auto flex items-center justify-center gap-1 rounded-md py-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-accent focus-visible:opacity-100 pointer-coarse:opacity-100"
                      aria-label={`Jadwalkan ${m.nama}, ${labelTanggal(t)}`}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      Jadwalkan
                    </Link>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className="px-6 py-4 text-[13px] text-muted-foreground">
          Ketuk jadwal untuk mengubahnya; kloter dibuka di tab Tim & kirim event-nya. Arahkan ke kotak kosong untuk menjadwalkan.
        </p>
      </div>
    </>
  );
}

/** Kalender sebulan: tiap hari berisi mobil yang dipakai (nama mobil · jam · keperluan); ketuk hari → rincian. */
export function KalenderBulan({
  grid,
  mobil,
  pakai,
  pilih,
  hariIni,
  merah,
  alamat,
  buka,
}: {
  grid: { tanggal: string; hari: number; diBulanIni: boolean }[];
  mobil: Mobil[];
  pakai: Pemakaian[];
  pilih: string;
  hariIni: string;
  merah: Map<string, string>;
  alamat: Alamat;
  buka: (p: Pemakaian) => string;
}) {
  const nama = new Map(mobil.map((m) => [m.id, m.nama]));
  return (
    <>
      <div className="grid grid-cols-7 border-y bg-muted/30">
        {HARI_PENDEK.map((h) => (
          <span key={h} className="px-2 py-2 text-center text-xs font-medium text-muted-foreground md:text-left">
            {h}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {grid.map((g) => {
          const hari = mobilPadaTanggal(mobil, pakai, g.tanggal);
          const isi = hari.flatMap((m) => m.tugas.map((p) => ({ p, bentrok: m.bentrok.includes(p.kunci) })));
          isi.sort((a, b) => labelWaktu(a.p).localeCompare(labelWaktu(b.p)));
          const libur = merah.get(g.tanggal);
          const dipilih = g.tanggal === pilih;
          return (
            <div
              key={g.tanggal}
              className={cn(
                "group relative flex min-h-16 flex-col border-r border-b border-border-row p-1.5 [&:nth-child(7n)]:border-r-0 md:min-h-[120px] md:p-2",
                !g.diBulanIni && "bg-muted/30",
                dipilih && "bg-primary/[0.05]",
              )}
            >
              <Link
                href={alamat({ hari: g.tanggal })}
                scroll={false}
                aria-label={`${labelTanggal(g.tanggal)}: ${isi.length ? `${isi.length} pemakaian mobil` : "semua mobil kosong"}${libur ? `, ${libur}` : ""}`}
                aria-current={dipilih ? "date" : undefined}
                className="absolute inset-0 outline-none transition-colors hover:bg-primary/[0.05] focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset"
              >
                <TandaMemuat />
              </Link>
              <span
                className={cn(
                  "pointer-events-none relative grid size-7 place-items-center rounded-full font-mono text-sm tabular-nums",
                  g.tanggal === hariIni ? "bg-primary font-semibold text-primary-foreground" : dipilih ? "font-semibold text-primary-strong ring-2 ring-primary" : "transition-shadow group-hover:ring-1 group-hover:ring-primary/40",
                  !g.diBulanIni && g.tanggal !== hariIni && "text-subtle-foreground",
                  libur && g.tanggal !== hariIni && "text-tempo",
                )}
              >
                {g.hari}
              </span>
              {libur && g.diBulanIni ? <p className="pointer-events-none relative mt-0.5 hidden truncate text-xs text-tempo md:block">{libur}</p> : null}
              {isi.length ? (
                <span className="pointer-events-none relative mt-auto flex justify-center gap-0.5 pt-1 md:hidden" aria-hidden="true">
                  {isi.slice(0, 4).map(({ p, bentrok }) => (
                    <span key={p.kunci} className={cn("size-1.5 rounded-full", bentrok ? "bg-perhatian" : "bg-primary")} />
                  ))}
                </span>
              ) : null}
              <ul className="relative mt-1 hidden flex-col gap-1 md:flex">
                {isi.slice(0, 3).map(({ p, bentrok }) => (
                  <li key={p.kunci}>
                    <Link
                      href={buka(p)}
                      scroll={false}
                      title={judulPenuh(p, nama.get(p.idMobil))}
                      className={cn("relative flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-xs transition-colors", GAYA[p.jenis], bentrok && "ring-1 ring-perhatian")}
                    >
                      {bentrok ? <AlertTriangle className="size-3 shrink-0 text-perhatian" aria-label="Bentrok" /> : null}
                      <span className="truncate">
                        <span className="font-semibold">{nama.get(p.idMobil)}</span> <span className="font-mono tabular-nums">{p.dari === p.sampai ? labelWaktu(p).replace("Seharian", "") : ""}</span> {p.judul}
                      </span>
                    <TandaMemuat />
</Link>
                  </li>
                ))}
                {isi.length > 3 ? <li className="pointer-events-none px-1.5 text-xs text-muted-foreground">+{isi.length - 3} lagi</li> : null}
              </ul>
            </div>
          );
        })}
      </div>
    </>
  );
}
