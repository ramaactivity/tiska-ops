"use client";

import { Camera, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { DialogHapus } from "@/components/dialog-hapus";
import { type HasilAksi, bukaHasil } from "@/lib/aksi";
import { kecilkanGambar } from "@/lib/foto";
import { cn } from "@/lib/utils";

export type FotoSetup = { id: string; area: string; url: string; oleh: string | null };

/**
 * Foto hasil setup per area dekor (docs/29 M4, D-281). Dipakai di link checklist kapten (besar, tanpa mengetik) dan di
 * tab Dekor event. Tiap foto langsung tersimpan; aksi server dari pemanggil (token atau sesi login).
 */
export function GaleriFotoSetup({
  area,
  foto,
  bolehUbah,
  besar = false,
  belumSiap,
  minta,
  simpan,
  hapus,
}: {
  /** Area dekor event, urut seperti di dekor. Kosong = satu kelompok "Foto setup". */
  area: string[];
  foto: FotoSetup[];
  bolehUbah: boolean;
  besar?: boolean;
  /** Pesan bila belum boleh mengunggah (mis. nama pengisi belum dipilih). */
  belumSiap?: string | null;
  minta: (ukuran: number) => Promise<HasilAksi<{ url: string; kunci: string }>>;
  simpan: (kunci: string, area: string) => Promise<HasilAksi<string>>;
  hapus: (id: string) => Promise<HasilAksi<void>>;
}) {
  const router = useRouter();
  const masukan = useRef<HTMLInputElement>(null);
  const [tujuan, setTujuan] = useState("");
  const [kirim, setKirim] = useState<{ area: string; ke: number; dari: number } | null>(null);
  const [buang, setBuang] = useState<FotoSetup | null>(null);

  const kelompok = [...new Set([...area, ...foto.map((f) => f.area)])];
  if (!kelompok.length) kelompok.push("");
  const label = (a: string) => a || (kelompok.length > 1 ? "Lainnya" : "Foto setup");

  function pilih(a: string) {
    if (belumSiap) return void toast.error(belumSiap);
    setTujuan(a);
    masukan.current?.click();
  }

  async function unggah(berkas: FileList | null) {
    const daftar = Array.from(berkas ?? []).filter((f) => f.type.startsWith("image/"));
    if (!daftar.length) return;
    let jadi = 0;
    try {
      for (const [i, f] of daftar.entries()) {
        setKirim({ area: tujuan, ke: i + 1, dari: daftar.length });
        const { blob } = await kecilkanGambar(f, 1600, 0.8);
        const t = bukaHasil(await minta(blob.size));
        const r = await fetch(t.url, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: blob });
        if (!r.ok) throw new Error("Foto gagal terkirim. Cek sinyal lalu coba lagi.");
        bukaHasil(await simpan(t.kunci, tujuan));
        jadi++;
      }
      toast.success(jadi > 1 ? `${jadi} foto setup tersimpan.` : "Foto setup tersimpan.");
    } catch (e) {
      toast.error(`${jadi ? `${jadi} foto tersimpan. ` : ""}${e instanceof Error ? e.message : "Foto gagal terkirim."}`);
    } finally {
      setKirim(null);
      if (masukan.current) masukan.current.value = "";
      router.refresh();
    }
  }

  return (
    <div className={cn("grid gap-5", !besar && "sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8")}>
      <input ref={masukan} type="file" accept="image/*" multiple hidden onChange={(e) => void unggah(e.target.files)} />
      {kelompok.map((a) => {
        const isi = foto.filter((f) => f.area === a);
        const sedang = kirim?.area === a;
        return (
          <div key={a || "-"} className="flex flex-col gap-2">
            <h3 className={cn("font-semibold", besar ? "text-base" : "text-sm")}>
              {label(a)}
              {isi.length ? <span className="font-normal text-muted-foreground"> · {isi.length} foto</span> : null}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {isi.map((f) => (
                <div key={f.id} className="group relative">
                  <a href={f.url} target="_blank" rel="noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element -- foto R2 publik, sudah dikecilkan */}
                    <img src={f.url} alt={`Setup ${label(a)}`} title={f.oleh ? `Difoto ${f.oleh}` : undefined} className="aspect-square w-full rounded-xl border bg-muted object-cover" />
                  </a>
                  {bolehUbah ? (
                    <button
                      aria-label="Hapus foto"
                      onClick={() => setBuang(f)}
                      className="absolute -top-2 -right-2 flex size-8 items-center justify-center rounded-full border bg-card shadow-sm transition-opacity pointer-coarse:size-10 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
                    >
                      <X className="size-4" />
                    </button>
                  ) : null}
                </div>
              ))}
              {bolehUbah ? (
                <button
                  onClick={() => pilih(a)}
                  disabled={Boolean(kirim)}
                  className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-60"
                >
                  <Camera className={besar ? "size-7" : "size-5"} />
                  {sedang ? `Mengirim ${kirim.ke}/${kirim.dari}…` : "Foto"}
                </button>
              ) : null}
            </div>
            {!bolehUbah && !isi.length ? <p className="text-sm text-muted-foreground">Belum ada foto.</p> : null}
          </div>
        );
      })}
      <DialogHapus
        terbuka={Boolean(buang)}
        onTerbukaChange={(b) => !b && setBuang(null)}
        judul="Hapus foto setup ini?"
        labelTombol="Hapus foto"
        onHapus={async () => {
          if (!buang) return;
          bukaHasil(await hapus(buang.id));
          toast.success("Foto dihapus.");
          setBuang(null);
          router.refresh();
        }}
      >
        Foto ini tidak bisa dipakai lagi sebagai contoh dekor.
      </DialogHapus>
    </div>
  );
}
