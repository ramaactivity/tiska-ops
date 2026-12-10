"use client";

import { FileSpreadsheet } from "lucide-react";
import { useState } from "react";

import { PilihanChip } from "@/components/pilihan-chip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const DASAR = [
  { nilai: "", label: "Tanggal invoice" },
  { nilai: "acara", label: "Tanggal acara" },
] as const;

const LINTAS = [
  { nilai: "", label: "Dibagi per bulan acara" },
  { nilai: "utuh", label: "Utuh per invoice" },
] as const;

/**
 * Tombol Excel membuka pengaturan dulu (Rama, 10 Des 2026): dasar periode (ikut saringan halaman, bisa diganti
 * khusus unduhan ini) dan cara menulis invoice yang acaranya lintas bulan di lembar keadaan.
 */
export function UnduhExcel({ saring }: { saring: Record<string, string> }) {
  const [buka, setBuka] = useState(false);
  const [dasar, setDasar] = useState(saring.dasar ?? "");
  const [lintas, setLintas] = useState("");

  const kueri = new URLSearchParams(
    Object.entries({ ...saring, dasar, lintas }).filter(([, v]) => v),
  ).toString();

  return (
    <>
      <Button variant="outline" onClick={() => setBuka(true)}>
        <FileSpreadsheet className="size-4" />
        Excel
      </Button>
      <Dialog open={buka} onOpenChange={setBuka}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Unduh Excel</DialogTitle>
            <DialogDescription>Atur dulu isi laporannya.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5 text-sm font-medium">
              Periode menurut
              <PilihanChip pilihan={DASAR} nilai={dasar} onPilih={setDasar} label="Periode menurut" />
              <span className="text-xs font-normal text-muted-foreground">
                Tanggal invoice untuk penagihan & target sales. Tanggal acara untuk pengakuan penjualan & PBJT.
              </span>
            </div>
            <div className="flex flex-col gap-1.5 text-sm font-medium">
              Invoice yang acaranya lintas bulan
              <PilihanChip pilihan={LINTAS} nilai={lintas} onPilih={setLintas} label="Invoice lintas bulan" />
              <span className="text-xs font-normal text-muted-foreground">
                Untuk lembar Penjualan, Uang muka, Diterima di muka, dan Proyeksi. Dibagi: satu baris per bulan acara, nilainya
                sama dengan kartu laporan.
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-full" onClick={() => setBuka(false)}>
              Batal
            </Button>
            <Button className="rounded-full" render={<a href={`/laporan/penjualan/excel?${kueri}`} />} onClick={() => setBuka(false)}>
              <FileSpreadsheet className="size-4" />
              Unduh
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
