"use client";

import { ArrowRight, Check, CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import Link from "@/components/ui/intent-link";
import type { Progres } from "@/lib/hitung/progres-event";
import { cn } from "@/lib/utils";

/** Cara menyelesaikan satu langkah: satu kalimat + (bila ada) tombol ke tempat mengerjakannya. */
export type Panduan = {
  cara: string;
  /** Kalimat saat langkah sudah beres (default: "Sudah beres."). */
  beres?: string;
  tombol?: { label: string; href: string };
  /** Langkah yang biasanya terisi sendiri dari HP tim, tapi boleh ditandai manual. */
  tandai?: { label: string; jalankan: () => Promise<void> };
};

/**
 * Garis langkah di detail event (D-171). Ketuk langkah mana pun untuk melihat cara mengerjakannya; langkah
 * berikutnya terbuka sendiri dengan tombol menuju tempat mengerjakannya (Hick: satu ajakan yang jelas).
 */
export function LangkahProgres({ progres, panduan }: { progres: Progres; panduan: Record<string, Panduan> }) {
  const { langkah, peringatan } = progres;
  const berikutnya = langkah.find((l) => !l.selesai);
  const [pilih, setPilih] = useState(berikutnya?.kunci ?? langkah.at(-1)?.kunci ?? "");
  const [menunggu, mulai] = useTransition();
  if (!langkah.length) return null;
  const sudah = langkah.filter((l) => l.selesai).length;
  const aktif = langkah.find((l) => l.kunci === pilih) ?? langkah[0];
  const no = langkah.indexOf(aktif) + 1;
  const p = panduan[aktif.kunci];
  const iniBerikutnya = aktif.kunci === berikutnya?.kunci;
  return (
    <section className="rounded-[20px] border bg-card px-5 py-6 shadow-[0_1px_2px_rgb(31_42_92/0.04),0_8px_24px_-12px_rgb(31_42_92/0.10)] sm:px-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="text-[1.0625rem] text-foreground">
          {berikutnya ? (
            <>
              Langkah berikutnya: <span className="font-semibold text-primary-strong">{berikutnya.label}</span>
            </>
          ) : (
            <span className="font-semibold text-lunas">Semua langkah beres</span>
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          <span className="font-mono tabular-nums">{sudah}</span> dari <span className="font-mono tabular-nums">{langkah.length}</span> selesai
        </p>
      </div>
      <div className="mt-6">
        {/* HP: 3 per baris tanpa garis penghubung; layar lebar: satu garis langkah. Tiap langkah bisa diketuk. */}
        <ol className="grid grid-cols-3 gap-y-4 sm:flex">
          {langkah.map((l, i) => {
            const ini = l.kunci === berikutnya?.kunci;
            const dipilih = l.kunci === aktif.kunci;
            const akhir = i === langkah.length - 1;
            return (
              <li key={l.kunci} className="relative flex min-w-0 flex-col items-center sm:flex-1">
                {akhir ? null : (
                  <span aria-hidden="true" className={cn("absolute top-6 left-1/2 hidden h-0.5 w-full sm:block", l.selesai && langkah[i + 1].selesai ? "bg-primary" : "bg-border")} />
                )}
                <button
                  type="button"
                  aria-pressed={dipilih}
                  onClick={() => setPilih(l.kunci)}
                  className={cn(
                    "relative flex min-h-11 w-full flex-col items-center rounded-2xl px-1 pt-2 pb-2.5 text-center transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    dipilih ? "bg-primary/[0.06]" : "hover:bg-muted/60",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-8 place-items-center rounded-full font-mono text-xs font-semibold tabular-nums transition-colors duration-700",
                      l.selesai ? "bg-primary text-primary-foreground" : ini ? "bg-card text-primary ring-2 ring-primary ring-offset-4 ring-offset-card" : "border bg-card text-subtle-foreground",
                    )}
                  >
                    {l.selesai ? <Check className="size-4" strokeWidth={2.5} aria-label="selesai" /> : i + 1}
                  </span>
                  <span className={cn("mt-3 px-1 text-sm leading-snug", l.selesai ? "text-foreground" : ini ? "font-semibold text-primary-strong" : "text-muted-foreground")}>{l.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Panduan langkah yang dipilih: apa yang dikerjakan, lalu satu tombol ke tempatnya. */}
      {p ? (
        <div className={cn("mt-5 flex flex-col gap-3 rounded-2xl px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5", aktif.selesai ? "bg-lunas-halus" : "bg-primary/[0.05]")}>
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold text-primary-strong">
              {aktif.selesai ? <CircleCheck className="size-4 text-lunas" aria-hidden="true" /> : null}
              {`Langkah ${no} · ${aktif.label}`}
              <span className="font-normal text-muted-foreground">{aktif.selesai ? "· beres" : iniBerikutnya ? "· kerjakan sekarang" : "· belum"}</span>
            </p>
            <p className="mt-1 text-[0.9375rem] text-foreground/85">{aktif.selesai ? (p.beres ?? "Sudah beres.") : p.cara}</p>
          </div>
          {!aktif.selesai || p.tombol ? (
            <div className="flex shrink-0 flex-wrap gap-2">
              {!aktif.selesai && p.tandai ? (
                <Button
                  variant="outline"
                  className="rounded-full bg-card"
                  disabled={menunggu}
                  onClick={() =>
                    mulai(async () => {
                      try {
                        await p.tandai!.jalankan();
                        toast.success(`${aktif.label}: ditandai beres`);
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Gagal.");
                      }
                    })
                  }
                >
                  {menunggu ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" />}
                  {p.tandai.label}
                </Button>
              ) : null}
              {p.tombol ? (
                <Button variant={aktif.selesai ? "outline" : "default"} className={cn("rounded-full", aktif.selesai && "bg-card")} render={<Link href={p.tombol.href} scroll={false} />}>
                  {p.tombol.label}
                  <ArrowRight className="size-4" />
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {peringatan.length ? (
        <ul className="mt-5 flex flex-col gap-1.5 border-t pt-4 text-[0.9375rem] text-perhatian">
          {peringatan.map((x) => (
            <li key={x} className="flex items-center gap-2">
              <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
              {x}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
