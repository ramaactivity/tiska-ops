import { AlertTriangle, Car, Plus } from "lucide-react";

import Link from "@/components/ui/intent-link";
import { KEPERLUAN, labelWaktu, mobilPadaTanggal, type Pemakaian } from "@/lib/jadwal-mobil";
import { cn } from "@/lib/utils";

type Mobil = { id: string; nama: string; pelat: string | null };

/**
 * Mobil pada satu tanggal (D-277): tiap mobil aktif "Kosong" atau dipakai ke mana (jam · acara · supir), yang
 * bentrok ditandai. Dipakai Kalender Pesanan & Event dan halaman Kendaraan (HP). `bolehJadwal` = boleh membuka
 * halaman Kendaraan: tombol Jadwalkan & jadwal manual bisa diketuk.
 */
export function MobilHari({ mobil, pakai, tanggal, bolehJadwal }: { mobil: Mobil[]; pakai: Pemakaian[]; tanggal: string; bolehJadwal: boolean }) {
  const hari = mobilPadaTanggal(mobil, pakai, tanggal);
  if (!mobil.length)
    return (
      <p className="text-sm text-muted-foreground">
        Belum ada mobil terdaftar.
        {bolehJadwal ? (
          <>
            {" "}
            <Link href="/kendaraan?tab=mobil" className="font-medium text-primary underline-offset-4 hover:underline">
              Daftarkan mobil
            </Link>
          </>
        ) : null}
      </p>
    );
  return (
    <ul className="flex flex-col divide-y">
      {hari.map((v) => (
        <li key={v.id} className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0">
          <span className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <Car className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              {/* Pelat di bawah nama: di HP status + Jadwalkan tidak memotong nama mobil. */}
              <span className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-2">
                <span className="truncate font-medium">{v.nama}</span>
                {v.pelat ? <span className="truncate font-mono text-xs text-muted-foreground">{v.pelat}</span> : null}
              </span>
            </span>
            {v.bentrok.length ? (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-perhatian-halus px-2.5 py-0.5 text-xs font-medium text-perhatian">
                <AlertTriangle className="size-3.5" aria-hidden="true" />
                Bentrok
              </span>
            ) : v.tugas.length ? (
              <span className="shrink-0 rounded-full bg-primary/[0.08] px-2.5 py-0.5 text-xs font-medium text-primary-strong">
                Terpakai{v.tugas.length > 1 ? ` ${v.tugas.length}×` : ""}
              </span>
            ) : (
              <span className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-lunas-halus px-2.5 py-0.5 text-xs font-medium text-lunas">Kosong</span>
                {bolehJadwal ? (
                  <Link
                    href={`/kendaraan?jadwal=baru&mobil=${v.id}&tanggal=${tanggal}`}
                    className="flex min-h-8 items-center gap-1 rounded-full border bg-card px-3 text-xs font-medium text-primary transition-colors hover:bg-accent pointer-coarse:min-h-10"
                    aria-label={`Jadwalkan ${v.nama}`}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Jadwalkan
                  </Link>
                ) : null}
              </span>
            )}
          </span>
          {v.tugas.map((t) => {
            const isi = (
              <>
                <span className="w-24 shrink-0 font-mono text-[13px] tabular-nums">{labelWaktu(t)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-foreground group-hover:underline group-hover:underline-offset-4">{t.judul}</span>
                  <span className="block truncate text-[13px]">
                    {[t.kloter ? `Kloter ${t.kloter}` : KEPERLUAN[t.jenis as keyof typeof KEPERLUAN], t.supir].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </>
            );
            const kelas = cn(
              "group flex items-start gap-3 rounded-lg py-1 pl-6 text-sm text-muted-foreground",
              v.bentrok.includes(t.kunci) && "text-perhatian [&_.text-foreground]:text-perhatian",
            );
            // Jadwal manual hanya bisa dibuka oleh yang boleh membuka halaman Kendaraan.
            return t.idJadwal && !bolehJadwal ? (
              <div key={t.kunci} className={kelas}>
                {isi}
              </div>
            ) : (
              <Link key={t.kunci} href={t.href} className={kelas}>
                {isi}
              </Link>
            );
          })}
        </li>
      ))}
    </ul>
  );
}
