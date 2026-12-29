"use client";

import { CalendarPlus, LoaderCircle, TriangleAlert } from "lucide-react";
import { useActionState, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { denganDraf, KabarDraf, useDraf, useIsian } from "@/components/draf-form";
import { PilihCari } from "@/components/pilih-cari";
import { PilihanChip } from "@/components/pilihan-chip";
import { PilihTanggal } from "@/components/pilih-tanggal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  angkaHari,
  type Aturan,
  hariCuti,
  IZIN_KHUSUS,
  type IzinKhusus,
  JELAS_JENIS,
  JENIS_CUTI,
  type JenisCuti,
  LABEL_JENIS,
  labelHariKerja,
  labelRentang,
  type Libur,
  peringatanCuti,
  type SaldoCuti,
} from "@/lib/hitung/cuti";
import { kirimTanpaReset } from "@/lib/kirim-tanpa-reset";
import { cn } from "@/lib/utils";

import { ajukanCuti, type HasilCuti } from "./actions";

export type PesertaForm = {
  id: string;
  nama: string;
  hariKerja: number[];
  berhak: string | null;
  /** Saldo per tahun (tahun ini & tahun depan) untuk pratinjau. */
  saldo: Record<number, SaldoCuti>;
};
export type CutiLain = { userId: string; nama: string; mulai: string; selesai: string };

/**
 * Ajukan / catat cuti (D-259). Hick: satu jenis terpilih bawaan (Cuti Tahunan), keperluan izin khusus hanya muncul
 * bila dipilih. Peak-End: ringkasan di kanan menjawab "terpotong berapa, sisa jadi berapa" sebelum dikirim.
 */
function DialogCutiIsi({
  peserta,
  libur,
  aturan,
  lain,
  hariIni,
  untuk,
  pengelola,
  label = "Ajukan cuti",
  varian = "default",
}: {
  peserta: PesertaForm[];
  libur: Libur[];
  aturan: Aturan;
  lain: CutiLain[];
  hariIni: string;
  /** Orang yang sudah pasti (Cuti saya / profil); kosong = pilih orangnya (pengelola). */
  untuk?: string;
  /** Dicatat penyetuju atas nama orang lain = langsung disetujui. */
  pengelola: boolean;
  label?: string;
  varian?: "default" | "outline";
}) {
  const draf = useDraf();
  const [buka, setBuka] = useState(draf.dilanjutkan);
  const [keadaan, kirim, sedang] = useActionState<HasilCuti, FormData>(draf.aksi(ajukanCuti), {});
  const [orang, setOrang] = useIsian("orang", untuk ?? "");
  const [jenis, setJenis] = useIsian<JenisCuti>("jenis", "tahunan");
  const [izin, setIzin] = useIsian<IzinKhusus | "">("izin", "");
  const [mulai, setMulai] = useIsian("mulai", "");
  const [selesai, setSelesai] = useIsian("selesai", "");
  const [setengah, setSetengah] = useIsian("setengah", false);

  // Hasil baru dibandingkan saat render (bukan di effect) supaya tidak menggambar dua kali.
  const [hasilTerakhir, setHasilTerakhir] = useState(keadaan);
  if (keadaan !== hasilTerakhir) {
    setHasilTerakhir(keadaan);
    if (keadaan.sukses) {
      setBuka(false);
      setMulai("");
      setSelesai("");
      setSetengah(false);
    }
  }
  useEffect(() => {
    if (keadaan.sukses) toast.success(keadaan.pesan);
  }, [keadaan]);

  const p = peserta.find((x) => x.id === orang);
  const satuHari = Boolean(mulai) && (!selesai || selesai === mulai);
  const akhir = selesai || mulai;
  const hari = useMemo(() => (p && mulai ? hariCuti(mulai, akhir, p.hariKerja, libur, setengah && satuHari) : null), [p, mulai, akhir, libur, setengah, satuHari]);
  const saldo = p && mulai ? (p.saldo[Number(mulai.slice(0, 4))] ?? null) : null;
  const beririsan = mulai ? lain.filter((l) => l.userId !== orang && l.mulai <= akhir && l.selesai >= mulai) : [];
  const peringatan =
    p && hari && mulai
      ? peringatanCuti({ jenis, izin: izin || null, mulai, hari, saldo, berhak: p.berhak, lain: beririsan, hariIni, hariKerja: p.hariKerja, libur, aturan })
      : [];
  const atasNamaLain = pengelola && orang !== "" && untuk === undefined;
  const opsiOrang = peserta.map((x) => ({ id: x.id, label: x.nama, sub: labelHariKerja(x.hariKerja) }));

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <DialogTrigger
        render={
          <Button variant={varian}>
            <CalendarPlus className="size-4" />
            {label}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-[880px]">
        <DialogHeader>
          <DialogTitle>{untuk === undefined && pengelola ? "Catat cuti" : "Ajukan cuti"}</DialogTitle>
          <DialogDescription>
            {untuk === undefined && pengelola
              ? "Cuti yang Anda catat untuk orang lain langsung disetujui, dan orangnya dikabari lewat HP."
              : "Pengajuan dikirim ke penyetuju. Hanya Cuti Tahunan yang memotong jatah."}
          </DialogDescription>
        </DialogHeader>
        <KabarDraf />

        <form onSubmit={kirimTanpaReset(kirim)} className="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px]" noValidate>
          <div className="flex min-w-0 flex-col gap-5">
            {keadaan.pesan && !keadaan.sukses ? (
              <p role="alert" className="rounded-[10px] border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {keadaan.pesan}
              </p>
            ) : null}

            {untuk === undefined ? (
              <div className="flex flex-col gap-2">
                <Label htmlFor="cuti-orang">Karyawan</Label>
                <PilihCari id="cuti-orang" semuaSaatKosong nilai={opsiOrang.find((o) => o.id === orang)} pilihan={opsiOrang} onPilih={(o) => setOrang(o.id)} placeholder="Pilih karyawan" />
              </div>
            ) : null}
            <input type="hidden" name="user_id" value={untuk === undefined ? orang : ""} />

            <div className="flex flex-col gap-2">
              <Label>Jenis</Label>
              <PilihanChip label="Jenis cuti" nama="jenis" nilai={jenis} onPilih={(v) => setJenis(v as JenisCuti)} pilihan={JENIS_CUTI.map((j) => ({ nilai: j, label: LABEL_JENIS[j] }))} />
              <p className="text-sm text-muted-foreground">{JELAS_JENIS[jenis]}</p>
              {keadaan.galat?.jenis ? <p className="text-xs text-destructive">{keadaan.galat.jenis}</p> : null}
            </div>

            {jenis === "izin_khusus" ? (
              <div className="flex flex-col gap-2">
                <Label>Keperluan</Label>
                <PilihanChip
                  label="Keperluan izin khusus"
                  nama="izin"
                  nilai={izin}
                  onPilih={(v) => setIzin(v as IzinKhusus)}
                  pilihan={IZIN_KHUSUS.map((i) => ({ nilai: i.nilai, label: `${i.label} · ${i.hari} hari` }))}
                  kecil
                />
                {keadaan.galat?.izin ? <p className="text-xs text-destructive">{keadaan.galat.izin}</p> : null}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="cuti-mulai">Mulai</Label>
                <PilihTanggal
                  id="cuti-mulai"
                  name="mulai"
                  value={mulai}
                  onChange={(t) => {
                    setMulai(t);
                    if (!selesai || selesai < t) setSelesai(t);
                  }}
                  aria-invalid={Boolean(keadaan.galat?.mulai)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="cuti-selesai">Sampai</Label>
                <PilihTanggal id="cuti-selesai" name="selesai" value={selesai} onChange={setSelesai} aria-invalid={Boolean(keadaan.galat?.selesai)} />
              </div>
              {keadaan.galat?.mulai || keadaan.galat?.selesai ? <p className="text-xs text-destructive sm:col-span-2">{keadaan.galat.mulai ?? keadaan.galat.selesai}</p> : null}
            </div>

            {satuHari ? (
              <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[0.9375rem]">
                <Checkbox checked={setengah} onCheckedChange={(v) => setSetengah(v === true)} />
                Setengah hari
              </label>
            ) : null}
            <input type="hidden" name="setengah" value={setengah && satuHari ? "ya" : ""} />

            <div className="flex flex-col gap-2">
              <Label htmlFor="cuti-alasan">
                Keterangan <span className="font-normal text-muted-foreground">(opsional)</span>
              </Label>
              <Textarea id="cuti-alasan" name="alasan" maxLength={255} rows={2} placeholder="mis. Acara keluarga di Solo" />
            </div>
          </div>

          <aside className="flex flex-col gap-4 rounded-[14px] bg-muted/50 p-4 md:self-start">
            {hari ? (
              <>
                <div>
                  <p className="text-sm text-muted-foreground">{jenis === "tahunan" ? "Memotong jatah" : "Tidak masuk"}</p>
                  <p className="font-mono text-[1.75rem] font-bold leading-tight text-primary-strong">{angkaHari(hari.jumlah)}</p>
                  <p className="text-sm text-muted-foreground">{labelRentang(mulai, akhir)}</p>
                </div>
                {jenis === "tahunan" && saldo ? (
                  <dl className="grid grid-cols-2 gap-2 border-t border-border pt-3 text-sm">
                    <div>
                      <dt className="text-muted-foreground">Sisa sekarang</dt>
                      <dd className="font-mono text-base font-semibold">{angkaHari(saldo.sisa)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Sesudah ini</dt>
                      <dd className={cn("font-mono text-base font-semibold", saldo.sisa - hari.jumlah < 0 && "text-tempo")}>{angkaHari(Math.round((saldo.sisa - hari.jumlah) * 10) / 10)}</dd>
                    </div>
                  </dl>
                ) : null}
                {peringatan.length ? (
                  <ul className="flex flex-col gap-2 border-t border-border pt-3">
                    {peringatan.map((w) => (
                      <li key={w.kode} className="flex gap-2 text-sm text-foreground">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-perhatian" strokeWidth={1.75} aria-hidden="true" />
                        <span>{w.pesan}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {p ? `Hari kerja ${labelHariKerja(p.hariKerja)}. Pilih tanggal untuk melihat berapa hari yang terpotong.` : "Pilih karyawan dan tanggalnya."}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={sedang || !p || !mulai}>
              {sedang ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
              {atasNamaLain ? "Catat & setujui" : "Kirim pengajuan"}
            </Button>
          </aside>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const DialogCuti = denganDraf(DialogCutiIsi, (p) => ({ kunci: `cuti:${p.untuk ?? "semua"}`, kata: "pengajuan cuti", sendiri: true }));
