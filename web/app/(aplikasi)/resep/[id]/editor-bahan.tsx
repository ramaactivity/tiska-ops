"use client";

import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useActionState, useEffect, useMemo } from "react";
import { toast } from "sonner";

import { denganDraf, useDraf, useIsian } from "@/components/draf-form";
import { Button } from "@/components/ui/button";
import { PilihCari } from "@/components/pilih-cari";
import { Input } from "@/components/ui/input";
import { kirimTanpaReset } from "@/lib/kirim-tanpa-reset";

import { type KeadaanResep, simpanBahanResep } from "../actions";

/** Pilihan bahan untuk editor — TANPA harga (editor dipakai Kepala Dapur). */
export type PilihanBahan = { id: string; code: string; name: string; unit: string | null; pengganti: boolean };
type Baris = { kunci: number; bahanId: string; qty: string };

const awal: KeadaanResep = {};

function EditorBahanIsi({
  resepId,
  baris: barisAwal,
  pilihan,
}: {
  resepId: string;
  baris: { bahanId: string; qty: string }[];
  pilihan: PilihanBahan[];
}) {
  const draf = useDraf();
  const [baris, setBaris] = useIsian<Baris[]>("baris", barisAwal.map((b, i) => ({ kunci: i, ...b })));
  const [keadaan, kirim, sedang] = useActionState(draf.aksi(simpanBahanResep), awal);
  const peta = useMemo(() => new Map(pilihan.map((p) => [p.id, p])), [pilihan]);
  // Bahan pengganti hasil impor tidak ditawarkan — yang dipilih selalu bahan asli.
  const pilihanCari = useMemo(
    () => pilihan.filter((p) => !p.pengganti).map((p) => ({ id: p.id, label: p.name, sub: `${p.code}${p.unit ? ` · ${p.unit}` : ""}` })),
    [pilihan],
  );

  useEffect(() => {
    if (keadaan.sukses) toast.success(keadaan.pesan);
  }, [keadaan]);

  const ubah = (kunci: number, isi: Partial<Baris>) =>
    setBaris((s) => s.map((b) => (b.kunci === kunci ? { ...b, ...isi } : b)));

  return (
    <form onSubmit={kirimTanpaReset(kirim)} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="id" value={resepId} />
      <input type="hidden" name="baris" value={JSON.stringify(baris.map(({ bahanId, qty }) => ({ bahanId, qty })))} />
      {keadaan.pesan && !keadaan.sukses ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {keadaan.pesan}
        </p>
      ) : null}

      <ol className="flex flex-col gap-2">
        {baris.map((b, i) => {
          const p = peta.get(b.bahanId);
          return (
            <li key={b.kunci} className="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 sm:flex-nowrap">
              <span className="w-6 shrink-0 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
              <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                <PilihCari
                  nilai={p ? { id: p.id, label: p.name, sub: p.code } : undefined}
                  pilihan={pilihanCari}
                  onPilih={(x) => ubah(b.kunci, { bahanId: x.id })}
                  placeholder="Ketik nama atau kode bahan…"
                />
                {p?.pengganti ? (
                  <span className="mt-0.5 block text-xs text-perhatian">
                    Bahan pengganti — ganti dengan bahan dari daftar
                  </span>
                ) : null}
              </div>
              <Input
                value={b.qty}
                onChange={(e) => ubah(b.kunci, { qty: e.target.value })}
                inputMode="decimal"
                aria-label={`Takaran baris ${i + 1}`}
                className="angka w-24 text-right tabular-nums"
                placeholder="0"
              />
              <span className="w-16 shrink-0 truncate text-xs text-muted-foreground">{p?.unit ?? ""}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Hapus baris ${i + 1}`}
                onClick={() => setBaris((s) => s.filter((x) => x.kunci !== b.kunci))}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-full"
          onClick={() => setBaris((s) => [...s, { kunci: Math.max(0, ...s.map((b) => b.kunci)) + 1, bahanId: "", qty: "" }])}
        >
          <Plus className="size-4" /> Tambah bahan
        </Button>
        <Button type="submit" disabled={sedang} className="rounded-full px-5">
          {sedang ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          {sedang ? "Menyimpan…" : "Simpan isi resep"}
        </Button>
      </div>
    </form>
  );
}

export const EditorBahan = denganDraf(EditorBahanIsi, (p) => ({ kunci: `resep-isi:${p.resepId}`, kata: "isi resep", ubah: true }));
