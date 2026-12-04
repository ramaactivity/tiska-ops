"use client";

import { Check, ChevronRight, CircleAlert, CircleCheck, CircleDashed, Copy, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { ChipStatus } from "@/components/lencana-status";
import { Button } from "@/components/ui/button";
import type { HalamanIndeks } from "@/lib/minta-indeks";
import { cn } from "@/lib/utils";

import { aksiBatalTandaiIndeks, aksiTandaiIndeks } from "./aksi";

type Props = {
  belum: HalamanIndeks[];
  selesai: HalamanIndeks[];
  diGoogle: number;
  total: number;
  dicek: string | null;
  terpakai: number;
  jatah: number;
  hariIni: string;
  situs: string;
  properti: string;
  galat: string | null;
};

/**
 * Minta Google mampir (D-249): giliran hari ini = halaman terpenting yang belum diminta & belum di Google, sebanyak sisa
 * jatah. Alur: Buka di Search Console → Minta pengindeksan → Tandai di sini.
 */
export function MintaIndeks({ belum, selesai, diGoogle, total, dicek, terpakai, jatah, hariIni, situs, properti, galat }: Props) {
  const sisa = Math.max(0, jatah - terpakai);
  const giliran = belum.slice(0, sisa);
  const antrean = belum.slice(sisa);
  const masihMenunggu = selesai.filter((h) => h.diminta && h.google?.status !== "di_google").length;

  return (
    <section className="kartu px-5 py-5 sm:px-7 sm:py-6">
      <h2 className="text-lg font-semibold text-primary-strong">Minta Google mampir</h2>
      <p className="mt-0.5 text-[0.9375rem] text-pretty text-muted-foreground">
        Klik <span className="font-medium text-foreground">Buka</span>, lalu di Search Console klik &ldquo;Minta pengindeksan&rdquo;. Setelah itu klik{" "}
        <span className="font-medium text-foreground">Tandai</span> di sini supaya tercatat dan tidak diminta dua kali.
      </p>

      {galat ? (
        <p className="mt-4 rounded-xl border border-dashed px-4 py-3 text-[0.9375rem] text-muted-foreground">Daftar halaman gagal dimuat dari sitemap website ({galat}). Muat ulang halaman sebentar lagi.</p>
      ) : (
        <>
          <div className="mt-4 rounded-xl border px-4 py-3">
            <p className="flex items-baseline justify-between gap-3 text-[0.9375rem] text-muted-foreground">
              <span>Jatah hari ini</span>
              <span className="font-semibold text-foreground tabular-nums">
                {Math.min(terpakai, jatah)} <span className="font-normal text-muted-foreground">dari {jatah} terpakai</span>
              </span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuemin={0} aria-valuemax={jatah} aria-valuenow={Math.min(terpakai, jatah)}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.min(100, (terpakai / jatah) * 100)}%` }} />
            </div>
            <p className="mt-2 text-sm text-pretty text-muted-foreground">
              {dicek ? `${diGoogle} dari ${total} halaman sudah ada di Google · dicek ${dicek}` : "Status di Google dicek otomatis tiap pagi 06.30."}
              {masihMenunggu > 0 && ` · ${masihMenunggu} sudah diminta, menunggu Google`}
            </p>
          </div>

          {giliran.length ? (
            <ul className="mt-3 divide-y rounded-xl border">
              {giliran.map((h) => <BarisBelum key={h.path} h={h} situs={situs} properti={properti} />)}
            </ul>
          ) : (
            <p className="mt-3 text-[0.9375rem] text-pretty text-muted-foreground">
              {belum.length ? "Jatah hari ini sudah habis. Giliran berikutnya muncul lagi besok setelah tengah malam." : "Semua halaman sudah diminta atau sudah ada di Google. Artikel baru otomatis muncul di sini."}
            </p>
          )}

          {antrean.length > 0 && (
            <Lipat judul="Antrean berikutnya" jumlah={antrean.length}>
              {antrean.map((h) => <BarisBelum key={h.path} h={h} situs={situs} properti={properti} />)}
            </Lipat>
          )}
          {selesai.length > 0 && (
            <Lipat judul="Sudah diminta atau sudah di Google" jumlah={selesai.length}>
              {selesai.map((h) => (
                <li key={h.path} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm">{h.path === "/" ? "/ (beranda)" : h.path}</span>
                    <span className="block text-xs text-muted-foreground">{h.diminta ? teksDiminta(h.diminta, hariIni) : "Masuk Google tanpa diminta"}</span>
                  </span>
                  <StatusGoogle h={h} />
                </li>
              ))}
            </Lipat>
          )}
        </>
      )}
    </section>
  );
}

const fmtHari = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));
const fmtTanggal = (iso: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(new Date(iso));

/** "Diminta hari ini" / "Diminta kemarin" / "Diminta 2 Des". */
function teksDiminta(iso: string, hariIni: string) {
  const hari = fmtHari(iso);
  const kemarin = fmtHari(new Date(new Date(`${hariIni}T12:00:00+07:00`).getTime() - 86_400_000).toISOString());
  return `Diminta ${hari === hariIni ? "hari ini" : hari === kemarin ? "kemarin" : fmtTanggal(iso)}`;
}

function StatusGoogle({ h }: { h: HalamanIndeks }) {
  if (!h.google) return <ChipStatus label="Belum dicek" nada="netral" ikon={CircleDashed} />;
  const g = h.google;
  return (
    <span title={g.keterangan}>
      {g.status === "di_google" ? <ChipStatus label="Di Google" nada="lunas" ikon={CircleCheck} />
        : g.status === "masalah" ? <ChipStatus label="Ada masalah" nada="tempo" ikon={CircleAlert} />
        : <ChipStatus label="Belum di Google" nada="perhatian" ikon={CircleDashed} />}
    </span>
  );
}

function Lipat({ judul, jumlah, children }: { judul: string; jumlah: number; children: React.ReactNode }) {
  return (
    <details className="group mt-3 overflow-hidden rounded-xl border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-medium hover:bg-secondary/60 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-90" aria-hidden />
        <span className="flex-1">{judul}</span>
        <span className="text-sm font-normal text-muted-foreground tabular-nums">{jumlah}</span>
      </summary>
      <ul className="divide-y border-t">{children}</ul>
    </details>
  );
}

function BarisBelum({ h, situs, properti }: { h: HalamanIndeks; situs: string; properti: string }) {
  const router = useRouter();
  const [sibuk, mulai] = useTransition();
  const url = situs + (h.path === "/" ? "/" : h.path);
  const inspeksi = `https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(properti)}&id=${encodeURIComponent(url)}`;

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Alamat tersalin — tempel di kotak periksa URL Search Console.");
    } catch {
      toast.error(`Browser menolak menyalin. Ketik manual: ${url}`);
    }
  };
  const tandai = () =>
    mulai(async () => {
      const r = await aksiTandaiIndeks(h.path);
      if (!r.ok) return void toast.error(r.pesan);
      router.refresh();
      toast.success(`${h.path} ditandai sudah diminta.`, {
        action: {
          label: "Batalkan",
          onClick: () => void aksiBatalTandaiIndeks(r.id).then((b) => (b.ok ? (router.refresh(), toast("Tanda dibatalkan.")) : toast.error("Tidak bisa dibatalkan. Muat ulang halaman."))),
        },
      });
    });

  return (
    <li className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3", sibuk && "opacity-60")}>
      <span className="min-w-0 flex-1 basis-56">
        <span className="block truncate font-mono text-sm">{h.path === "/" ? "/ (beranda)" : h.path}</span>
        <span className="block text-xs text-muted-foreground">{h.google?.keterangan ?? "Belum dicek — halaman baru"}</span>
      </span>
      <span className="flex gap-2">
        <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={salin} aria-label={`Salin alamat ${h.path}`}>
          <Copy className="size-4" />
          Salin
        </Button>
        <a href={inspeksi} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-full border px-3 text-sm font-medium hover:bg-secondary">
          Buka <ExternalLink className="size-3.5" />
        </a>
        <Button type="button" size="sm" className="rounded-full" onClick={tandai} disabled={sibuk} aria-label={`Tandai ${h.path} sudah diminta`}>
          <Check className="size-4" />
          Tandai
        </Button>
      </span>
    </li>
  );
}
