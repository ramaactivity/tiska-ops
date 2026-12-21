"use client";

import { LoaderCircle, Truck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { PilihJam } from "@/components/pilih-jam";
import { PilihOrang } from "@/components/pilih-orang";
import { PilihanChip } from "@/components/pilihan-chip";
import { SalinTeks } from "@/components/salin-teks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Orang } from "@/lib/buku-orang";

import { tugaskanDriver } from "../event/actions";

const LABEL = "flex flex-col gap-2 text-sm font-medium";

/**
 * Tugaskan driver dari Pengiriman (docs/25 #6): driver (akun atau nama), jam berangkat dari Julang, kendaraan, pesan
 * khusus → kloter & penugasan event; pesan WA "🚚 Delivery order …" format Mbak Ari siap disalin.
 */
export function TugaskanDriver({
  idEvent,
  idQuotation,
  idInvoice,
  jamAwal,
  sekarang,
  teksWa,
  orang,
  kendaraan,
  utama = true,
}: {
  idEvent?: string;
  /** Order yang belum punya jadwal kirim: jadwalnya dibuat sekalian. */
  idQuotation?: string;
  /** Sama, untuk invoice retail tanpa quotation (D-257). */
  idInvoice?: string;
  jamAwal: string;
  /** Driver yang sudah ditugaskan (untuk tombol Ubah). */
  sekarang: { userId: string | null; nama: string; kendaraanId: string | null; pesan: string } | null;
  teksWa: string | null;
  /** Buku Orang (staf + orang tanpa akun), driver di atas. */
  orang: Orang[];
  kendaraan: { nilai: string; label: string }[];
  /** false = tombol biasa (mis. pengiriman yang sudah lewat: masih bisa dicatat, bukan pekerjaan utama). */
  utama?: boolean;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [menunggu, mulai] = useTransition();
  // Satu kotak nama (Buku Orang atau ketik nama baru), bukan "pilih akun" + "tulis nama" berdampingan.
  const [driver, setDriver] = useState<{ userId: string | null; nama: string } | null>(sekarang?.nama ? { userId: sekarang.userId, nama: sekarang.nama } : null);
  const [mobil, setMobil] = useState(sekarang?.kendaraanId ?? "");
  const [jam, setJam] = useState(jamAwal);
  const [pesan, setPesan] = useState(sekarang?.pesan ?? "");

  const simpan = () =>
    mulai(async () => {
      try {
        await tugaskanDriver({ idEvent, idQuotation, idInvoice, userId: driver?.userId ?? null, nama: driver?.userId ? "" : (driver?.nama ?? ""), kendaraanId: mobil || null, jam, pesan });
        toast.success("Driver ditugaskan. Pesan WA siap disalin.");
        setBuka(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Gagal menugaskan driver.");
      }
    });

  if (!buka)
    return (
      <div className="flex flex-wrap items-center gap-2">
        {teksWa ? <SalinTeks teks={teksWa} label="Salin ke WA" pesan="Pesan delivery tersalin. Tempel di grup WA tim." /> : null}
        <Button size="sm" variant={teksWa ? "ghost" : utama ? "default" : "outline"} className="rounded-full" onClick={() => setBuka(true)}>
          <Truck className="size-4" /> {teksWa ? "Ubah driver" : "Tugaskan driver"}
        </Button>
      </div>
    );

  return (
    <div className="flex w-full flex-col gap-4 rounded-2xl bg-muted/40 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={LABEL}>
          Driver
          {driver ? (
            <span className="flex min-h-10 items-center justify-between gap-3 rounded-[10px] border bg-card py-1 pr-1 pl-3">
              <span className="truncate">{driver.nama}</span>
              <button
                type="button"
                onClick={() => setDriver(null)}
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent"
                aria-label="Ganti driver"
              >
                <X className="size-4" />
              </button>
            </span>
          ) : (
            <PilihOrang orang={orang} placeholder="Ketik nama driver…" onPilih={(o) => setDriver({ userId: o.userId, nama: o.nama })} />
          )}
        </div>
        <div className={LABEL}>
          Berangkat dari Julang
          <PilihJam value={jam} onChange={setJam} placeholder="Pilih jam" aria-label="Jam berangkat dari Julang" bisaHapus={false} />
        </div>
      </div>
      {kendaraan.length ? (
        <div className={LABEL}>
          <span>
            Mobil <span className="font-normal text-muted-foreground">(ketuk lagi untuk batal)</span>
          </span>
          <PilihanChip label="Mobil" nilai={mobil} onPilih={(v) => setMobil(mobil === v ? "" : v)} pilihan={kendaraan} />
        </div>
      ) : null}
      <label className={LABEL}>
        <span>
          Pesan khusus <span className="font-normal text-muted-foreground">(boleh dikosongkan)</span>
        </span>
        <Input value={pesan} onChange={(e) => setPesan(e.target.value)} placeholder="mis. minuman less sugar" maxLength={255} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button className="rounded-full" disabled={menunggu || !driver || !jam} onClick={simpan}>
          {menunggu ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Truck className="size-4" aria-hidden="true" />}
          {sekarang ? "Simpan perubahan" : "Tugaskan"}
        </Button>
        <Button variant="ghost" className="rounded-full" disabled={menunggu} onClick={() => setBuka(false)}>
          Batal
        </Button>
      </div>
    </div>
  );
}
