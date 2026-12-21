"use client";

import { Car, LoaderCircle, Pencil } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PilihanChip } from "@/components/pilihan-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { type KeadaanKendaraan, simpanKendaraan } from "./actions";

type Kendaraan = { id: string; name: string; plate: string; capacity_note: string; active: boolean };

const LABEL = "flex flex-col gap-2 text-sm font-medium";

export function FormKendaraan({ k, onSelesai }: { k?: Kendaraan; onSelesai?: () => void }) {
  const [keadaan, kirim, sedang] = useActionState<KeadaanKendaraan, FormData>(simpanKendaraan, {});
  const [aktif, setAktif] = useState(k ? (k.active ? "on" : "off") : "on");
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!keadaan.sukses) return;
    toast.success(keadaan.pesan);
    if (k) onSelesai?.();
    else form.current?.reset();
  }, [keadaan, k, onSelesai]);
  return (
    <form ref={form} action={kirim} className="flex flex-col gap-4">
      {k ? <input type="hidden" name="id" value={k.id} /> : null}
      {keadaan.pesan && !keadaan.sukses ? <p role="alert" className="text-sm text-destructive">{keadaan.pesan}</p> : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={LABEL}>
          Nama mobil
          <Input name="name" defaultValue={k?.name} placeholder="mis. Luxio" autoFocus={!!k} />
        </label>
        <label className={LABEL}>
          Plat nomor
          <Input name="plate" defaultValue={k?.plate} placeholder="mis. B 1234 XYZ" className="font-mono" />
        </label>
        <label className={LABEL}>
          <span>
            Muatan <span className="font-normal text-muted-foreground">(boleh dikosongkan)</span>
          </span>
          <Input name="capacity_note" defaultValue={k?.capacity_note} placeholder="mis. 300 box" />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PilihanChip kecil label="Status kendaraan" nama="active" nilai={aktif} onPilih={setAktif} pilihan={[{ nilai: "on", label: "Dipakai" }, { nilai: "off", label: "Tidak dipakai" }]} />
        <div className="flex gap-2">
          {k ? (
            <Button type="button" variant="ghost" className="rounded-full" onClick={onSelesai}>
              Batal
            </Button>
          ) : null}
          <Button type="submit" disabled={sedang} className="rounded-full">
            {sedang ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            {k ? "Simpan perubahan" : "Tambah mobil"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Satu mobil di daftar: ringkas dulu, form baru muncul saat "Ubah" ditekan. */
export function BarisKendaraan({ k }: { k: Kendaraan }) {
  const [ubah, setUbah] = useState(false);
  if (ubah) return <FormKendaraan k={k} onSelesai={() => setUbah(false)} />;
  return (
    <div className="flex items-center gap-3">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-full", k.active ? "bg-primary/[0.08] text-primary" : "bg-muted text-muted-foreground")}>
        <Car className="size-5" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate font-medium", !k.active && "text-muted-foreground")}>{k.name}</span>
        <span className="truncate text-sm text-muted-foreground">
          {k.plate ? <span className="font-mono">{k.plate}</span> : "Plat belum diisi"}
          {k.capacity_note ? ` · muat ${k.capacity_note}` : null}
        </span>
      </div>
      {!k.active ? <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Tidak dipakai</span> : null}
      <Button type="button" variant="outline" className="shrink-0 rounded-full" onClick={() => setUbah(true)} aria-label={`Ubah ${k.name}`}>
        <Pencil className="size-4" aria-hidden="true" />
        Ubah
      </Button>
    </div>
  );
}
