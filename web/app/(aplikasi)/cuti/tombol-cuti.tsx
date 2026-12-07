"use client";

import { Check, LoaderCircle, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";

import { aturPotongCutiBersama, batalkanCuti, hapusLibur, hapusPenyesuaian, putuskanCuti } from "./actions";

/** Fitts: Setujui = tombol utama besar; Tolak = sekunder, minta catatan singkat (opsional) supaya pemohon tahu alasannya. */
export function TombolPutus({ id, nama }: { id: string; nama: string }) {
  const [sedang, mulai] = useTransition();
  const [catatan, setCatatan] = useState("");
  const jalankan = (setuju: boolean) =>
    mulai(async () => {
      try {
        await putuskanCuti(id, setuju, catatan);
        toast.success(setuju ? `Cuti ${nama} disetujui.` : `Cuti ${nama} tidak disetujui.`);
      } catch (e) {
        toast.error((e as Error).message);
      }
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="lg" disabled={sedang} onClick={() => jalankan(true)}>
        {sedang ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" />}
        Setujui
      </Button>
      <Popover>
        <PopoverTrigger render={<Button size="lg" variant="outline" disabled={sedang} />}>
          <X className="size-4" />
          Tolak
        </PopoverTrigger>
        <PopoverContent className="flex w-80 flex-col gap-3 p-4">
          <p className="text-sm font-medium">Alasan untuk {nama} (opsional)</p>
          <Textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={255} rows={2} placeholder="mis. Bertepatan tutup buku akhir bulan" />
          <Button variant="destructive" disabled={sedang} onClick={() => jalankan(false)}>
            Ya, tolak pengajuan
          </Button>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** Dua langkah (pola hapus di aplikasi ini): klik pertama bertanya, klik kedua menjalankan. */
function TombolDuaLangkah({ label, tanya, jalankan, sukses }: { label: string; tanya: string; jalankan: () => Promise<void>; sukses: string }) {
  const [yakin, setYakin] = useState(false);
  const [sedang, mulai] = useTransition();
  if (!yakin)
    return (
      <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setYakin(true)}>
        {label}
      </Button>
    );
  return (
    <span className="inline-flex items-center gap-1">
      <Button
        size="sm"
        variant="destructive"
        disabled={sedang}
        onClick={() =>
          mulai(async () => {
            try {
              await jalankan();
              toast.success(sukses);
            } catch (e) {
              toast.error((e as Error).message);
            }
            setYakin(false);
          })
        }
      >
        {tanya}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setYakin(false)}>
        Tidak
      </Button>
    </span>
  );
}

export const TombolBatalCuti = ({ id }: { id: string }) => <TombolDuaLangkah label="Batalkan" tanya="Ya, batalkan" jalankan={() => batalkanCuti(id)} sukses="Cuti dibatalkan. Saldo kembali." />;
export const TombolHapusPenyesuaian = ({ id }: { id: string }) => <TombolDuaLangkah label="Hapus" tanya="Ya, hapus" jalankan={() => hapusPenyesuaian(id)} sukses="Penyesuaian dihapus." />;
export const TombolHapusLibur = ({ tanggal }: { tanggal: string }) => <TombolDuaLangkah label="Hapus" tanya="Ya, hapus" jalankan={() => hapusLibur(tanggal)} sukses="Tanggal dihapus." />;

/** Cuti bersama: tiga keadaan, keputusan Mas Reza per tanggal. */
export function PilihPotong({ tanggal, nilai }: { tanggal: string; nilai: "ya" | "tidak" | "" }) {
  const [sedang, mulai] = useTransition();
  const pilihan = [
    { nilai: "ya" as const, label: "Potong jatah" },
    { nilai: "tidak" as const, label: "Tidak memotong" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Cuti bersama memotong jatah?">
      {pilihan.map((p) => (
        <button
          key={p.nilai}
          type="button"
          disabled={sedang}
          aria-pressed={nilai === p.nilai}
          onClick={() => mulai(() => aturPotongCutiBersama(tanggal, nilai === p.nilai ? "" : p.nilai))}
          className="min-h-8 rounded-full border bg-card px-3 text-xs transition-colors hover:bg-accent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:font-medium aria-pressed:text-primary-foreground disabled:opacity-60"
        >
          {p.label}
        </button>
      ))}
      {nilai === "" ? <span className="text-xs text-perhatian">Belum ditentukan</span> : null}
    </div>
  );
}
