import { Send } from "lucide-react";

import { SalinTeks } from "@/components/salin-teks";
import { Button } from "@/components/ui/button";
import { ringkasChecklist, type SumberDekor } from "@/lib/dekor";

import { JUDUL, KARTU } from "./gaya";

export type BarisMuat = {
  id: string;
  nama: string;
  qty: number;
  satuan: string;
  sumber: SumberDekor;
  dibawa: number | null;
  dimuat: string | null;
  pulang: string | null;
  rusak: number;
  hilang: number;
  foto: string[];
};

const angka = (n: number) => String(n).replace(".", ",");

/** Kartu kantor (docs/29 M3, D-280): link checklist untuk kapten + hasil muat & pulang per barang, dengan foto rusak/hilang. */
export function MuatEvent({ acara, tautan, baris }: { acara: string; tautan: string; baris: BarisMuat[] }) {
  const r = ringkasChecklist(baris.map((b) => ({ sumber: b.sumber, dibawa: b.dibawa, pulang: Boolean(b.pulang), rusak: b.rusak, hilang: b.hilang })));
  const pesan = `✅ Checklist muat & pulang ${acara}: ${tautan}`;
  const terisi = baris.filter((b) => b.dimuat || b.pulang);
  return (
    <section className={KARTU}>
      <h2 className={JUDUL}>Checklist muat &amp; pulang</h2>
      <p className="pt-1 text-sm text-muted-foreground">
        Kapten mencentang barang yang dibawa dan yang kembali dari HP, tanpa login. Link ini juga ikut di pesan Loading tim.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[14px] bg-muted/50 p-3">
        <p className="min-w-0 flex-1 truncate text-sm">{tautan}</p>
        <SalinTeks teks={tautan} label="Salin link" pesan="Link tersalin — tempel di grup WA tim." />
        <Button size="sm" className="rounded-full pointer-coarse:h-11" render={<a href={`https://wa.me/?text=${encodeURIComponent(pesan)}`} target="_blank" rel="noreferrer" />}>
          <Send className="size-4" /> Kirim ke WA
        </Button>
      </div>
      <p className="pt-4 text-sm tabular-nums">
        Dimuat <b>{r.dimuat}</b> dari {r.total} · dicek pulang <b>{r.dicekPulang}</b> dari {r.perluPulang}
        {r.rusak ? <span className="text-perhatian"> · {angka(r.rusak)} rusak</span> : null}
        {r.hilang ? <span className="text-perhatian"> · {angka(r.hilang)} hilang</span> : null}
      </p>
      {terisi.length ? (
        <ul className="mt-3 flex flex-col divide-y rounded-[14px] border">
          {terisi.map((b) => (
            <li key={b.id} className="flex flex-col gap-1 p-3 text-sm">
              <p>
                <span className="font-medium">{b.nama}</span>
                <span className="text-muted-foreground tabular-nums">
                  {" "}
                  · dibawa {b.dibawa === null ? "—" : `${angka(b.dibawa)}/${angka(b.qty)}`} {b.satuan}
                </span>
              </p>
              {b.dimuat ? <p className="text-muted-foreground">Muat: {b.dimuat}</p> : null}
              {b.pulang ? (
                <p className={b.rusak || b.hilang ? "text-perhatian" : "text-muted-foreground"}>
                  Pulang: {b.rusak || b.hilang ? [b.rusak ? `${angka(b.rusak)} rusak` : "", b.hilang ? `${angka(b.hilang)} hilang` : ""].filter(Boolean).join(", ") : "kembali semua"} · {b.pulang}
                </p>
              ) : null}
              {b.foto.length ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {b.foto.map((u) => (
                    <a key={u} href={u} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- foto R2 publik, tanpa optimasi Next */}
                      <img src={u} alt={`Foto ${b.nama}`} className="size-16 rounded-lg border object-cover" />
                    </a>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
