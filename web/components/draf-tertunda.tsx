"use client";

import { FileClock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { aturPenunjuk, daftarDraf, hapusDraf, simpanDraf, waktuDraf, type Draf } from "@/lib/draf-lokal";
import { cn } from "@/lib/utils";

const MAKS = 3;

/**
 * Isian yang belum sempat disimpan (D-287): di atas daftar Quotation/Invoice dan di form barunya. Tidak tampil bila kosong.
 * `kecuali` = draft yang sedang dikerjakan di form ini; `hanyaAlamat` = halaman Ubah hanya menawarkan draft dokumen itu.
 */
export function DrafTertunda<T>({
  pemakai,
  jenis,
  kata,
  kecuali,
  hanyaAlamat,
  onLanjutkan,
  className,
}: {
  pemakai: string;
  jenis: string;
  kata: string;
  kecuali?: string;
  hanyaAlamat?: string;
  /** true = sudah ditangani form ini (alamatnya sama); selain itu pindah ke alamat draft-nya. */
  onLanjutkan?: (d: Draf<T>) => boolean;
  className?: string;
}) {
  const router = useRouter();
  const [daftar, setDaftar] = useState<Draf<T>[]>([]);
  const muat = () => setDaftar(daftarDraf<T>(pemakai, jenis));
  useEffect(() => {
    // Penyimpanan browser (sistem luar) — baru ada setelah halaman tampil di browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDaftar(daftarDraf<T>(pemakai, jenis));
  }, [pemakai, jenis, kecuali]);

  const tampil = daftar.filter((d) => d.id !== kecuali && (!hanyaAlamat || d.alamat === hanyaAlamat));
  if (!tampil.length) return null;
  return (
    <section aria-label="Belum disimpan" className={cn("rounded-[14px] border border-perhatian-garis bg-perhatian-halus p-4", className)}>
      <h2 className="flex items-center gap-2 text-[0.9375rem] font-semibold text-perhatian">
        <FileClock className="size-4 shrink-0" aria-hidden="true" />
        {tampil.length} {kata} belum disimpan
      </h2>
      <ul className="mt-2 flex flex-col gap-2">
        {tampil.slice(0, MAKS).map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1 basis-56">
              <p className="truncate text-[0.9375rem] font-medium">{d.judul}</p>
              <p className="text-sm text-muted-foreground">
                {d.ringkas} · {waktuDraf(d.waktu)}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                className="h-11 sm:h-10"
                onClick={() => {
                  if (onLanjutkan?.(d)) return;
                  aturPenunjuk(d.alamat, d.id);
                  router.push(d.alamat);
                }}
              >
                Lanjutkan
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-11 sm:h-10"
                onClick={() => {
                  hapusDraf(pemakai, d.id);
                  muat();
                  toast("Draft dihapus.", {
                    action: {
                      label: "Batalkan",
                      onClick: () => {
                        simpanDraf(pemakai, d);
                        muat();
                      },
                    },
                  });
                }}
              >
                Hapus
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
