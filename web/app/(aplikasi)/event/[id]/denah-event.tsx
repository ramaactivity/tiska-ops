"use client";

import { FileText, ImagePlus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { DialogHapus } from "@/components/dialog-hapus";
import { Button } from "@/components/ui/button";
import { bukaHasil } from "@/lib/aksi";

import { hapusDenah, mintaUnggahDenah, simpanDenah } from "./aksi-dekor";
import { JUDUL, KARTU } from "./gaya";

type Denah = { id: string; nama: string; tipe: string; url: string };

/** Denah / floor plan event (docs/29 M1): gambar atau PDF, langsung ke R2. Semua yang membuka event bisa melihat. */
export function DenahEvent({ idEvent, bolehUbah, denah }: { idEvent: string; bolehUbah: boolean; denah: Denah[] }) {
  const router = useRouter();
  const masukan = useRef<HTMLInputElement>(null);
  const [sedang, setSedang] = useState(false);
  const [hapus, setHapus] = useState<Denah | null>(null);

  async function unggah(berkas: FileList | null) {
    if (!berkas?.length) return;
    setSedang(true);
    try {
      for (const f of Array.from(berkas)) {
        const t = bukaHasil(await mintaUnggahDenah(idEvent, f.type, f.size));
        const r = await fetch(t.url, { method: "PUT", headers: { "content-type": f.type }, body: f });
        if (!r.ok) throw new Error(`Unggah ${f.name} gagal (${r.status}).`);
        bukaHasil(await simpanDenah(idEvent, { kunci: t.kunci, nama: f.name, tipe: f.type }));
      }
      toast.success(berkas.length > 1 ? `${berkas.length} denah terunggah.` : "Denah terunggah.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Denah gagal diunggah.");
    } finally {
      setSedang(false);
      if (masukan.current) masukan.current.value = "";
    }
  }

  return (
    <section className={KARTU}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={JUDUL}>Denah / floor plan</h2>
          <p className="pt-1 text-sm text-muted-foreground">Foto atau PDF tata letak venue: posisi buffet, stall, VIP, panggung. Tim bisa membukanya dari HP.</p>
        </div>
        {bolehUbah ? (
          <>
            <input ref={masukan} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple hidden onChange={(e) => void unggah(e.target.files)} />
            <Button variant="outline" className="rounded-full pointer-coarse:h-11" disabled={sedang} onClick={() => masukan.current?.click()}>
              <ImagePlus className="size-4" /> {sedang ? "Mengunggah…" : "Unggah denah"}
            </Button>
          </>
        ) : null}
      </div>
      {denah.length ? (
        <ul className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          {denah.map((d) => (
            <li key={d.id} className="group relative overflow-hidden rounded-[16px] border bg-muted/30">
              <a href={d.url} target="_blank" rel="noreferrer" className="block">
                {d.tipe.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element -- berkas R2 publik, ukuran bebas
                  <img src={d.url} alt={d.nama} className="aspect-[4/3] w-full bg-card object-contain" />
                ) : (
                  <span className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-card text-muted-foreground">
                    <FileText className="size-10" /> PDF
                  </span>
                )}
                <span className="block truncate px-3 py-2 text-sm">{d.nama}</span>
              </a>
              {bolehUbah ? (
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label={`Hapus ${d.nama}`}
                  className="absolute top-2 right-2 size-9 rounded-full bg-card/90 pointer-coarse:size-11"
                  onClick={() => setHapus(d)}
                >
                  <Trash2 className="size-4" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="pt-4 text-sm text-muted-foreground">Belum ada denah.</p>
      )}
      <DialogHapus
        terbuka={Boolean(hapus)}
        onTerbukaChange={(b) => !b && setHapus(null)}
        judul={`Hapus denah ${hapus?.nama ?? ""}?`}
        onHapus={async () => {
          if (!hapus) return;
          bukaHasil(await hapusDenah(idEvent, hapus.id));
          toast.success("Denah dihapus.");
          setHapus(null);
          router.refresh();
        }}
      >
        Berkasnya ikut terhapus dan tidak bisa dikembalikan.
      </DialogHapus>
    </section>
  );
}
