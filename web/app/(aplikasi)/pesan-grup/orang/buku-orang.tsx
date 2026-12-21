"use client";

import { LoaderCircle, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { PilihanChip } from "@/components/pilihan-chip";
import { SaringStatus } from "@/components/saring-status";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { bukaHasil } from "@/lib/aksi";
import { PERAN_TUGAS } from "@/lib/hitung/penugasan";

import { hapusOrang, simpanOrang } from "../actions";

export type BarisOrang = {
  /** "c:<id>" orang tanpa akun, "u:<id>" staf ber-akun. */
  id: string;
  nama: string;
  namaAkun: string | null;
  peranAkun: string | null;
  hp: string;
  peran: string;
  catatan: string;
  /** Staf: sudah punya nama panggilan grup. Orang tanpa akun: selalu true. */
  panggilan: boolean;
};

const PERAN = [{ nilai: "", label: "Belum tentu" }, ...Object.entries(PERAN_TUGAS).map(([nilai, label]) => ({ nilai, label }))];
const KOSONG: BarisOrang = { id: "", nama: "", namaAkun: null, peranAkun: null, hp: "", peran: "", catatan: "", panggilan: false };

export function BukuOrang({ baris }: { baris: BarisOrang[] }) {
  const [tab, setTab] = useState("luar");
  const [cari, setCari] = useState("");
  const [ubah, setUbah] = useState<BarisOrang | null>(null);
  const [menunggu, mulai] = useTransition();

  const luar = baris.filter((b) => b.id.startsWith("c:"));
  const staf = baris.filter((b) => b.id.startsWith("u:"));
  const kata = cari.trim().toLowerCase();
  const tampil = (tab === "luar" ? luar : staf).filter((b) => !kata || [b.nama, b.namaAkun, b.catatan, b.hp].some((x) => x?.toLowerCase().includes(kata)));

  function jalan(kerja: () => Promise<unknown>, pesan: string) {
    mulai(async () => {
      try {
        await kerja();
        toast.success(pesan);
        setUbah(null);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Gagal. Coba lagi.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SaringStatus
          nilai={tab}
          onPilih={setTab}
          pilihan={[
            { nilai: "luar", label: "Tanpa akun (DW, freelance, vendor)", jumlah: luar.length },
            { nilai: "staf", label: "Staf ber-akun", jumlah: staf.length },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama…" aria-label="Cari nama" className="w-56 pl-9" />
          </div>
          <Button className="rounded-full" onClick={() => setUbah(KOSONG)}>
            <Plus className="size-4" /> Tambah orang
          </Button>
        </div>
      </div>

      <section className="kartu p-2">
        {tampil.length ? (
          <ul className="divide-y">
            {tampil.map((b) => (
              <li key={b.id} className="flex items-center gap-3 px-3 py-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden>
                  {b.nama.replace(/^(pak|bu|ibu|mas|mbak|mba|kang|teh)\s+/i, "").charAt(0).toUpperCase()}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium">{b.nama}</span>
                  <span className="truncate text-sm text-muted-foreground">
                    {[b.namaAkun && b.namaAkun !== b.nama ? `akun: ${b.namaAkun}` : null, b.peranAkun, b.peran ? PERAN_TUGAS[b.peran as keyof typeof PERAN_TUGAS] : null, b.hp, b.catatan].filter(Boolean).join(" · ") ||
                      "Belum ada keterangan"}
                  </span>
                </span>
                <Button variant="outline" size="sm" className="rounded-full" onClick={() => setUbah(b)}>
                  <Pencil className="size-4" /> Ubah
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-12 text-center text-sm text-muted-foreground">
            {kata ? "Tidak ada nama yang cocok." : tab === "luar" ? "Belum ada orang tanpa akun. Tambahkan DW, freelance, atau driver luar yang sering dipakai." : "Belum ada staf aktif."}
          </p>
        )}
      </section>

      <Dialog open={Boolean(ubah)} onOpenChange={(b) => !b && !menunggu && setUbah(null)}>
        {ubah ? (
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>{ubah.id ? `Ubah ${ubah.nama}` : "Tambah orang"}</DialogTitle>
              <DialogDescription>
                {ubah.namaAkun ? `Akun: ${ubah.namaAkun} (${ubah.peranAkun}). Nama di bawah dipakai di pesan grup & brief tim.` : "Orang tanpa akun aplikasi: DW, freelance, driver luar, vendor."}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
                Nama di grup
                <Input value={ubah.nama} onChange={(e) => setUbah({ ...ubah, nama: e.target.value })} maxLength={100} placeholder="mis. Pak Agil" autoFocus />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Nomor HP (opsional)
                <Input value={ubah.hp} onChange={(e) => setUbah({ ...ubah, hp: e.target.value.replace(/[^\d+\s-]/g, "") })} inputMode="tel" maxLength={30} placeholder="08…" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Catatan (opsional)
                <Input value={ubah.catatan} onChange={(e) => setUbah({ ...ubah, catatan: e.target.value })} maxLength={120} placeholder="mis. DW masak, Cibinong" />
              </label>
              <div className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
                Peran yang biasa dipegang
                <PilihanChip kecil label="Peran yang biasa dipegang" nilai={ubah.peran} onPilih={(v) => setUbah({ ...ubah, peran: v })} pilihan={PERAN} />
              </div>
            </div>
            <DialogFooter className="sm:justify-between">
              {ubah.id && ubah.panggilan ? (
                <Button
                  variant="ghost"
                  className="rounded-full text-destructive"
                  disabled={menunggu}
                  onClick={() =>
                    jalan(
                      async () => bukaHasil(await hapusOrang(ubah.id)),
                      ubah.namaAkun ? `${ubah.namaAkun} kembali memakai nama akun.` : `${ubah.nama} dihapus dari Buku Orang.`,
                    )
                  }
                >
                  <Trash2 className="size-4" /> {ubah.namaAkun ? "Pakai nama akun" : "Hapus dari Buku Orang"}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button variant="ghost" className="rounded-full" disabled={menunggu} onClick={() => setUbah(null)}>
                  Batal
                </Button>
                <Button
                  className="rounded-full"
                  disabled={menunggu || ubah.nama.trim().length < 2}
                  onClick={() => jalan(async () => bukaHasil(await simpanOrang({ id: ubah.id, nama: ubah.nama, hp: ubah.hp, peran: ubah.peran, catatan: ubah.catatan })), `${ubah.nama.trim()} disimpan.`)}
                >
                  {menunggu ? <LoaderCircle className="size-4 animate-spin" /> : null}
                  Simpan
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  );
}
