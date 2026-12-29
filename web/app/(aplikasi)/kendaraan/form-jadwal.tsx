"use client";

import { AlertTriangle, LoaderCircle, Trash2, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { denganDraf, KabarDraf, useDraf, useIsian } from "@/components/draf-form";
import { DialogHapus } from "@/components/dialog-hapus";
import { PilihCari } from "@/components/pilih-cari";
import { PilihRentangJam } from "@/components/pilih-jam";
import { PilihOrang } from "@/components/pilih-orang";
import { PilihTanggal } from "@/components/pilih-tanggal";
import { PilihanChip } from "@/components/pilihan-chip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { bukaHasil } from "@/lib/aksi";
import type { Orang } from "@/lib/buku-orang";
import { KEPERLUAN, type Keperluan } from "@/lib/jadwal-mobil";

import { hapusJadwal, type IsiJadwal, simpanJadwal } from "./actions";

// Peringatan bentrok muncul di bawah isian: gulir ke sana supaya tidak luput (tombol berubah jadi "Tetap simpan").
// Fungsi di level modul = ref stabil, jadi hanya jalan saat peringatan pertama kali muncul, bukan tiap ketik.
function gulirKe(el: HTMLElement | null) {
  el?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

export type AwalJadwal = IsiJadwal & { supirLabel: string };
export type OpsiEvent = { id: string; label: string; sub: string; tanggal: string | null };

const PILIHAN_KEPERLUAN = Object.entries(KEPERLUAN).map(([nilai, label]) => ({ nilai, label }));
const CONTOH: Record<Keperluan, string> = {
  event: "mis. bawa peralatan buffet",
  antar: "mis. antar nasi box ke Cibubur",
  owner: "mis. ke Jakarta, rapat dengan klien",
  servis: "mis. Bengkel Auto2000, ganti oli",
  lainnya: "mis. belanja bahan ke Pasar Bogor",
};

/**
 * Jadwalkan mobil (D-277). Dibuka lewat alamat (?jadwal=baru|<id>) — dari papan Kendaraan maupun dari kartu Mobil
 * di Kalender Pesanan & Event — supaya satu tautan langsung membuka isian yang sudah terisi mobil & tanggalnya.
 */
function FormJadwalIsi({
  awal,
  mobil,
  event,
  orang,
}: {
  awal: AwalJadwal | null;
  mobil: { id: string; nama: string; pelat: string | null }[];
  event: OpsiEvent[];
  orang: Orang[];
}) {
  const router = useRouter();
  const jalur = usePathname();
  const params = useSearchParams();
  const [f, setF] = useIsian<AwalJadwal | null>("f", awal);
  const [bentrok, setBentrok] = useState<string[]>([]);
  const [hapus, setHapus] = useState(false);
  const [menunggu, mulai] = useTransition();
  const draf = useDraf();
  const pilihanEvent = useMemo(() => event.map((e) => ({ id: e.id, label: e.label, sub: e.sub })), [event]);

  const tutup = () => {
    const baru = new URLSearchParams(params.toString());
    for (const k of ["jadwal", "mobil", "tanggal"]) baru.delete(k);
    router.replace(baru.size ? `${jalur}?${baru}` : jalur, { scroll: false });
  };
  if (!f) return null;
  const ubah = (x: Partial<AwalJadwal>) => {
    setF({ ...f, ...x });
    setBentrok([]);
  };
  const butuhEvent = f.keperluan === "event" || f.keperluan === "antar";
  const evt = event.find((e) => e.id === f.eventId);

  const simpan = (paksa: boolean) =>
    mulai(async () => {
      try {
        const h = bukaHasil(await simpanJadwal(f, paksa));
        if (!h.tersimpan) return setBentrok(h.bentrok);
        draf.selesai();
        toast.success(f.id ? "Jadwal mobil diperbarui." : "Mobil dijadwalkan.");
        tutup();
      } catch (e) {
        toast.error(draf.tangkap(e, "Gagal menyimpan jadwal."));
      }
    });

  return (
    <>
      <Dialog open onOpenChange={(b) => !b && !menunggu && tutup()}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{f.id ? "Ubah jadwal mobil" : "Jadwalkan mobil"}</DialogTitle>
            <DialogDescription>Mobil yang dipakai muncul di papan Kendaraan dan Kalender Pesanan & Event.</DialogDescription>
          </DialogHeader>
          <KabarDraf />
          <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
              Mobil
              <PilihanChip
                besar
                label="Mobil"
                pilihan={mobil.map((m) => ({ nilai: m.id, label: m.nama }))}
                nilai={f.mobil}
                onPilih={(n) => ubah({ mobil: n })}
              />
            </div>
            <div className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
              Untuk apa
              <PilihanChip
                besar
                label="Keperluan"
                pilihan={PILIHAN_KEPERLUAN}
                nilai={f.keperluan}
                onPilih={(n) => ubah({ keperluan: n as Keperluan })}
              />
            </div>
            {butuhEvent ? (
              <div className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
                <span>
                  Pesanan{" "}
                  {f.keperluan === "antar" ? <span className="font-normal text-muted-foreground">(boleh dikosongkan)</span> : null}
                </span>
                {evt ? (
                  <span className="flex min-h-10 items-center justify-between gap-3 rounded-[10px] border bg-card px-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate">{evt.label}</span>
                      <span className="block truncate text-[13px] font-normal text-muted-foreground">{evt.sub}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => ubah({ eventId: null })}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent"
                      aria-label="Ganti pesanan"
                    >
                      <X className="size-4" />
                    </button>
                  </span>
                ) : (
                  <PilihCari
                    subBawah
                    placeholder="Ketik nama customer…"
                    pilihan={pilihanEvent}
                    onPilih={(p) => {
                      const e = event.find((x) => x.id === p.id);
                      ubah({ eventId: p.id, tanggal: f.tanggal || e?.tanggal || "" });
                    }}
                  />
                )}
              </div>
            ) : null}
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
              {butuhEvent ? (
                <span>
                  Keterangan <span className="font-normal text-muted-foreground">(boleh dikosongkan)</span>
                </span>
              ) : f.keperluan === "servis" ? (
                "Bengkel / keperluan"
              ) : (
                "Keperluan"
              )}
              <Input value={f.judul} onChange={(e) => ubah({ judul: e.target.value })} maxLength={150} placeholder={CONTOH[f.keperluan]} />
            </label>
            <div className="flex flex-col gap-2 text-sm font-medium">
              Tanggal
              <PilihTanggal value={f.tanggal} onChange={(t) => ubah({ tanggal: t })} bisaHapus={false} aria-label="Tanggal pakai" />
            </div>
            <div className="flex flex-col gap-2 text-sm font-medium">
              <span>
                Sampai tanggal <span className="font-normal text-muted-foreground">(kalau lebih dari sehari)</span>
              </span>
              <PilihTanggal value={f.sampai ?? ""} onChange={(t) => ubah({ sampai: t || null })} placeholder="Sehari saja" aria-label="Sampai tanggal" />
            </div>
            <div className="flex flex-col gap-2 text-sm font-medium">
              <span>
                Jam <span className="font-normal text-muted-foreground">(kosong = seharian)</span>
              </span>
              <PilihRentangJam value={f.jam} onChange={(j) => ubah({ jam: j })} aria-label="Jam pakai" />
            </div>
            <div className="flex flex-col gap-2 text-sm font-medium">
              Yang bawa
              {f.supirLabel ? (
                <span className="flex min-h-10 items-center justify-between gap-3 rounded-[10px] border bg-card py-1 pr-1 pl-3">
                  <span className="truncate">{f.supirLabel}</span>
                  <button
                    type="button"
                    onClick={() => ubah({ supirUserId: null, supirNama: "", supirLabel: "" })}
                    className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent"
                    aria-label="Ganti yang bawa"
                  >
                    <X className="size-4" />
                  </button>
                </span>
              ) : (
                <PilihOrang
                  orang={orang}
                  placeholder="Ketik nama driver / owner…"
                  onPilih={(o) => ubah({ supirUserId: o.userId, supirNama: o.userId ? "" : o.nama, supirLabel: o.nama })}
                />
              )}
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-2">
              Catatan
              <Textarea value={f.catatan} onChange={(e) => ubah({ catatan: e.target.value })} maxLength={500} rows={2} placeholder="mis. bensin diisi penuh sebelum berangkat" />
            </label>
          </div>
          {bentrok.length ? (
            <div
              role="alert"
              ref={gulirKe}
              className="flex gap-3 rounded-[14px] bg-perhatian-halus p-4 text-sm text-perhatian"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <p className="font-semibold">Mobil ini sudah dipakai di waktu itu:</p>
                <ul className="flex flex-col gap-0.5">
                  {bentrok.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
                <p>Ganti mobil atau jamnya, atau tetap simpan kalau memang sudah diatur.</p>
              </div>
            </div>
          ) : null}
          <DialogFooter className="sm:justify-between">
            {f.id ? (
              <Button type="button" variant="ghost" className="rounded-full text-destructive hover:text-destructive" onClick={() => setHapus(true)}>
                <Trash2 className="size-4" />
                Hapus jadwal
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="ghost" className="rounded-full" onClick={tutup} disabled={menunggu}>
                Batal
              </Button>
              <Button type="button" className="rounded-full" onClick={() => simpan(bentrok.length > 0)} disabled={menunggu}>
                {menunggu ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
                {bentrok.length ? "Tetap simpan" : f.id ? "Simpan perubahan" : "Jadwalkan"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {f.id ? (
        <DialogHapus
          terbuka={hapus}
          onTerbukaChange={setHapus}
          judul="Hapus jadwal mobil ini?"
          labelTombol="Hapus jadwal"
          onHapus={async () => {
            bukaHasil(await hapusJadwal(f.id!));
            toast.success("Jadwal mobil dihapus.");
            setHapus(false);
            tutup();
          }}
        >
          <p className="text-sm text-muted-foreground">Kloter di tab Tim & kirim tidak ikut terhapus.</p>
        </DialogHapus>
      ) : null}
    </>
  );
}

export const FormJadwal = denganDraf(FormJadwalIsi, (p) => ({
  // Alamat membuka jadwal lain → kunci lain → isian dipasang ulang.
  kunci: `mobil:${p.awal?.id ?? `baru:${p.awal?.mobil ?? ""}:${p.awal?.tanggal ?? ""}`}`,
  kata: "jadwal mobil",
  ubah: Boolean(p.awal?.id),
  sendiri: true,
  mati: !p.awal,
}));
