"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { denganDraf, useDraf, useIsian } from "@/components/draf-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LABEL_STATUS_RESEP } from "@/lib/resep";
import { kirimTanpaReset } from "@/lib/kirim-tanpa-reset";

import { type KeadaanResep, ubahResep } from "../actions";

const awal: KeadaanResep = {};

function FormResepIsi({
  id,
  nama,
  saranKode,
  status,
  porsi,
  catatan,
}: {
  /** Kosong = resep baru. */
  id: string;
  nama: string;
  /** Hanya resep baru: kode yang dipakai bila kolom kode dikosongkan. */
  saranKode?: string;
  status: string;
  porsi: string | null;
  catatan: string | null;
}) {
  const draf = useDraf();
  const [keadaan, kirim, sedang] = useActionState(draf.aksi(ubahResep), awal);
  const [statusResep, setStatusResep] = useIsian("status", status);
  useEffect(() => {
    if (keadaan.sukses) toast.success(keadaan.pesan);
  }, [keadaan]);
  const g = keadaan.galat ?? {};

  return (
    <form onSubmit={kirimTanpaReset(kirim)} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="id" value={id} />
      {keadaan.pesan && !keadaan.sukses ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {keadaan.pesan}
        </p>
      ) : null}

      <div className={id ? "grid gap-4" : "grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]"}>
        <div className="flex flex-col gap-1.5">
          <Label>Nama resep</Label>
          <Input name="name" defaultValue={nama} placeholder="mis. Ayam Bakar Madu" aria-invalid={Boolean(g.name)} />
          {g.name ? <p className="text-xs text-destructive">{g.name}</p> : null}
        </div>
        {id ? null : (
          <div className="flex flex-col gap-1.5">
            <Label>Kode</Label>
            <Input name="code" placeholder={saranKode} className="nomor-dokumen" aria-invalid={Boolean(g.code)} />
            {g.code ? <p className="text-xs text-destructive">{g.code}</p> : <p className="text-xs text-muted-foreground">Kosongkan = otomatis</p>}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Status resep</Label>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {Object.entries(LABEL_STATUS_RESEP).map(([v, label]) => (
            <label
              key={v}
              className="flex min-h-10 cursor-pointer items-center rounded-full border px-3.5 py-1.5 text-sm transition-colors has-[:checked]:border-foreground/35 has-[:checked]:bg-accent has-[:checked]:font-medium"
            >
              <input type="radio" name="status" value={v} checked={statusResep === v} onChange={() => setStatusResep(v)} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Standar = takaran sudah sesuai yang dimasak di dapur. Perkiraan = belum dipastikan.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Porsi per resep</Label>
        <Input
          name="portions_per_batch"
          inputMode="decimal"
          defaultValue={porsi ? Number(porsi).toLocaleString("id-ID") : ""}
          className="angka w-32 tabular-nums"
          placeholder="100"
          aria-invalid={Boolean(g.portions_per_batch)}
        />
        {g.portions_per_batch ? <p className="text-xs text-destructive">{g.portions_per_batch}</p> : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Catatan dapur</Label>
        <Textarea name="notes" rows={3} defaultValue={catatan ?? ""} placeholder="mis. dimasak di Dapur Masak, takaran cabai bisa dikurangi" />
      </div>

      <div>
        <Button type="submit" disabled={sedang} className="rounded-full px-5">
          {sedang ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          {sedang ? "Menyimpan…" : id ? "Simpan resep" : "Buat resep, lanjut isi bahan"}
        </Button>
      </div>
    </form>
  );
}

export const FormResep = denganDraf(FormResepIsi, (p) => ({ kunci: `resep:${p.id || "baru"}`, kata: "resep", ubah: Boolean(p.id) }));
