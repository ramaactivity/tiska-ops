"use client";

import { Copy, ImageOff, Search } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { bukaHasil } from "@/lib/aksi";
import { type DekorLain, perArea } from "@/lib/dekor";

import { daftarDekorLain } from "./aksi-dekor";

const tanggalPendek = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * "Pakai dekor event lain" (docs/29 M4, D-281): pilih event lama — dibantu foto hasil setupnya — lalu daftar dekor &
 * temanya disalin ke form (belum tersimpan; jumlah dicek dulu, lalu Simpan dekor).
 */
export function DekorLainDialog({
  idEvent,
  buka,
  onBuka,
  adaIsi,
  kecil = false,
  onPakai,
}: {
  idEvent: string;
  buka: boolean;
  onBuka: (b: boolean) => void;
  adaIsi: boolean;
  kecil?: boolean;
  onPakai: (d: DekorLain) => void;
}) {
  const [daftar, setDaftar] = useState<DekorLain[] | null>(null);
  const [cari, setCari] = useState("");
  const [memuat, mulai] = useTransition();

  function bukaTutup(b: boolean) {
    onBuka(b);
    if (b && !daftar)
      mulai(async () => {
        try {
          setDaftar(bukaHasil(await daftarDekorLain(idEvent)));
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Daftar dekor gagal dimuat.");
          onBuka(false);
        }
      });
  }

  const kata = cari.trim().toLowerCase();
  const tampil = (daftar ?? []).filter(
    (d) => !kata || [d.pemesan, d.acara ?? "", d.tema, ...d.baris.map((b) => b.nama)].some((t) => t.toLowerCase().includes(kata)),
  );

  return (
    <>
      <Button variant="outline" size={kecil ? "sm" : "default"} className="rounded-full pointer-coarse:h-11" onClick={() => bukaTutup(true)}>
        <Copy className="size-4" /> Pakai dekor event lain
      </Button>
      <Dialog open={buka} onOpenChange={bukaTutup}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Pakai dekor event lain</DialogTitle>
            <DialogDescription>
              {adaIsi ? "Dekor event ini diganti dengan yang dipilih. " : ""}Daftar barang, jumlah, vendor, dan tema ikut disalin. Cek jumlahnya, lalu Simpan dekor.
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama klien, acara, tema, atau barang" className="pl-9" aria-label="Cari dekor" />
          </div>
          {memuat || !daftar ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Memuat dekor event lain…</p>
          ) : !tampil.length ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{daftar.length ? "Tidak ada yang cocok." : "Belum ada event lain yang punya dekor."}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {tampil.map((d) => (
                <li key={d.id} className="flex flex-col gap-3 rounded-[16px] border p-3 sm:flex-row sm:items-center">
                  {d.foto.length ? (
                    <div className="grid shrink-0 grid-cols-3 gap-1.5 sm:w-80">
                      {d.foto.map((f) => (
                        // eslint-disable-next-line @next/next/no-img-element -- foto R2 publik, sudah dikecilkan
                        <img key={f.url} src={f.url} alt={`Setup ${f.area || d.pemesan}`} className="aspect-square w-full rounded-lg bg-muted object-cover" />
                      ))}
                    </div>
                  ) : (
                    <div className="flex shrink-0 items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground sm:h-24 sm:w-80 sm:justify-center">
                      <ImageOff className="size-4" /> Belum ada foto setup
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{d.pemesan}</p>
                    {d.acara ? <p className="truncate text-sm text-muted-foreground">{d.acara}</p> : null}
                    <p className="pt-0.5 text-sm text-muted-foreground">
                      {[d.tanggal ? tanggalPendek.format(new Date(`${d.tanggal}T00:00:00Z`)) : null, d.tema ? `Tema ${d.tema}` : null].filter(Boolean).join(" · ")}
                    </p>
                    <p className="pt-1 text-sm">
                      {perArea(d.baris).map((a) => `${a.area || "Lainnya"} ${a.baris.length}`).join(" · ")}
                    </p>
                  </div>
                  <Button
                    className="shrink-0 rounded-full pointer-coarse:h-11"
                    onClick={() => {
                      onPakai(d);
                      onBuka(false);
                    }}
                  >
                    {adaIsi ? "Ganti dengan ini" : "Pakai dekor ini"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
