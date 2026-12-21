"use client";

import { ChevronDown, Repeat } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { TeksWa } from "@/components/pratinjau-wa";
import { PilihTanggal } from "@/components/pilih-tanggal";
import { SalinTeks } from "@/components/salin-teks";
import { Button } from "@/components/ui/button";
import Link from "@/components/ui/intent-link";
import { tanggalGrup } from "@/lib/pesan-grup";
import { cn } from "@/lib/utils";

export type BarisRiwayat = {
  id: string;
  jam: string;
  pengirim: string;
  nama: string;
  emoji: string;
  order: { id: string; label: string } | null;
  grup: string | null;
  cara: string;
  po: boolean;
  isi: string;
};

const kemarin = (t: string) => new Date(Date.parse(`${t}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

export function DaftarRiwayat({ tanggal, hariIni, baris }: { tanggal: string; hariIni: string; baris: BarisRiwayat[] }) {
  const router = useRouter();
  const [buka, setBuka] = useState<string | null>(null);
  const ke = (t: string) => router.push(`/pesan-grup/riwayat?tgl=${t}`, { scroll: false });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {[
          ["Hari ini", hariIni],
          ["Kemarin", kemarin(hariIni)],
        ].map(([label, t]) => (
          <Button key={t} type="button" size="sm" variant={t === tanggal ? "default" : "outline"} className="rounded-full pointer-coarse:h-11" onClick={() => ke(t)}>
            {label}
          </Button>
        ))}
        <PilihTanggal value={tanggal} onChange={(v) => v && ke(v)} bisaHapus={false} className="w-[11.5rem]" />
        <p className="text-sm text-muted-foreground">
          {tanggalGrup(tanggal)} · {baris.length ? `${baris.length} pesan` : "belum ada pesan"}
        </p>
      </div>

      {baris.length ? (
        <ul className="flex flex-col gap-3">
          {baris.map((b) => {
            const terbuka = buka === b.id;
            return (
              <li key={b.id} className="rounded-2xl border bg-card p-4 shadow-sm">
                <button type="button" className="flex w-full items-start gap-3 text-left" onClick={() => setBuka(terbuka ? null : b.id)} aria-expanded={terbuka}>
                  <span className="w-12 shrink-0 pt-0.5 font-medium tabular-nums">{b.jam}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {b.emoji} {b.nama}
                    </span>
                    <span className="block text-sm text-muted-foreground">{[b.pengirim, b.cara, b.grup, b.po ? "+ gambar PO" : null].filter(Boolean).join(" · ")}</span>
                  </span>
                  <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", terbuka && "rotate-180")} />
                </button>
                {terbuka ? (
                  <div className="mt-3 max-h-[60vh] overflow-auto rounded-xl bg-muted/50 p-3">
                    <TeksWa teks={b.isi} />
                  </div>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-2 sm:pl-15">
                  {b.order ? (
                    <Link href={`/event/${b.order.id}`} className="mr-auto min-w-0 text-sm text-primary underline-offset-4 hover:underline">
                      Order: {b.order.label}
                    </Link>
                  ) : (
                    <span className="mr-auto" />
                  )}
                  <SalinTeks teks={b.isi} className="pointer-coarse:h-11" />
                  <Button size="sm" className="rounded-full pointer-coarse:h-11" render={<Link href={`/pesan-grup?ulang=${b.id}`} />}>
                    <Repeat className="size-4" /> Pakai lagi
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
          Belum ada pesan yang disalin atau dikirim dari Pesan Grup di tanggal ini.
        </div>
      )}
    </div>
  );
}
