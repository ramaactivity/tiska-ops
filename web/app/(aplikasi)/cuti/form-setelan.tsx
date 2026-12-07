"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PilihCari } from "@/components/pilih-cari";
import { PilihanChip } from "@/components/pilihan-chip";
import { PilihTanggal } from "@/components/pilih-tanggal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type Aturan } from "@/lib/hitung/cuti";
import { BULAN } from "@/lib/hitung/ulang-tahun";
import { kirimTanpaReset } from "@/lib/kirim-tanpa-reset";

import { type HasilCuti, simpanAturan, simpanLibur, simpanPenyesuaian } from "./actions";

function useHasil(keadaan: HasilCuti, sesudah?: () => void) {
  useEffect(() => {
    if (keadaan.sukses) {
      toast.success(keadaan.pesan);
      sesudah?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keadaan]);
}

const Galat = ({ teks }: { teks?: string }) => (teks ? <p className="text-xs text-destructive">{teks}</p> : null);

/** Aturan cuti — bawaan dari usulan dokumen 26 bagian 6, Mas Reza yang menetapkan. */
export function FormAturan({ aturan }: { aturan: Aturan }) {
  const [keadaan, kirim, sedang] = useActionState<HasilCuti, FormData>(simpanAturan, {});
  useHasil(keadaan);
  const [bulan, setBulan] = useState(String(Number(aturan.bawaSampai.slice(0, 2))));
  const opsiBulan = BULAN.map((b, i) => ({ id: String(i + 1), label: b }));
  return (
    <form onSubmit={kirimTanpaReset(kirim)} className="flex flex-col gap-5">
      {keadaan.pesan && !keadaan.sukses ? <p className="text-sm text-destructive">{keadaan.pesan}</p> : null}
      <div className="grid gap-5 @2xl:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="jatah">Jatah cuti tahunan</Label>
          <div className="flex items-center gap-2">
            <Input id="jatah" name="jatah" inputMode="decimal" defaultValue={String(aturan.jatahBawaan)} className="w-24 font-mono" />
            <span className="text-sm text-muted-foreground">hari kerja per tahun</span>
          </div>
          <p className="text-xs text-muted-foreground">Minimal 12 menurut undang-undang. Jatah pribadi (mis. freelance) diatur di profil karyawan.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="minimal">Minimal mengajukan</Label>
          <div className="flex items-center gap-2">
            <Input id="minimal" name="minimal" inputMode="numeric" defaultValue={String(aturan.minimalPengajuan)} className="w-24 font-mono" />
            <span className="text-sm text-muted-foreground">hari kerja sebelumnya</span>
          </div>
          <p className="text-xs text-muted-foreground">Hanya peringatan untuk penyetuju, tidak menolak pengajuan.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="bawa_maks">Sisa yang boleh dibawa ke tahun berikutnya</Label>
          <div className="flex items-center gap-2">
            <Input id="bawa_maks" name="bawa_maks" inputMode="decimal" defaultValue={String(aturan.bawaMaks)} className="w-24 font-mono" />
            <span className="text-sm text-muted-foreground">hari paling banyak (0 = hangus semua)</span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="bawa_tanggal">Sisa bawaan hangus sesudah</Label>
          <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2">
            <Input id="bawa_tanggal" name="bawa_tanggal" inputMode="numeric" maxLength={2} defaultValue={String(Number(aturan.bawaSampai.slice(3)))} className="font-mono" aria-label="Tanggal" />
            <input type="hidden" name="bawa_bulan" value={bulan} />
            <PilihCari semuaSaatKosong nilai={opsiBulan.find((o) => o.id === bulan)} pilihan={opsiBulan} onPilih={(o) => setBulan(o.id)} placeholder="Bulan" />
          </div>
        </div>
      </div>
      <div>
        <Button type="submit" disabled={sedang}>
          {sedang ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          Simpan aturan
        </Button>
      </div>
    </form>
  );
}

export function FormLibur() {
  const [keadaan, kirim, sedang] = useActionState<HasilCuti, FormData>(simpanLibur, {});
  const [jenis, setJenis] = useState("libur");
  const [kunci, setKunci] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  useHasil(keadaan, () => {
    form.current?.reset();
    setKunci((k) => k + 1);
  });
  return (
    <form ref={form} onSubmit={kirimTanpaReset(kirim)} className="grid items-end gap-3 @3xl:grid-cols-[12rem_minmax(0,1fr)_auto_auto]">
      <div className="flex flex-col gap-2">
        <Label htmlFor="libur-tanggal">Tanggal</Label>
        <PilihTanggal key={kunci} id="libur-tanggal" name="tanggal" />
        <Galat teks={keadaan.galat?.tanggal} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="libur-nama">Nama</Label>
        <Input id="libur-nama" name="nama" placeholder="mis. Hari Raya Nyepi" />
        <Galat teks={keadaan.galat?.nama} />
      </div>
      <div className="flex flex-col gap-2">
        <Label>Jenis</Label>
        <PilihanChip label="Jenis tanggal" nama="jenis" nilai={jenis} onPilih={setJenis} pilihan={[{ nilai: "libur", label: "Tanggal merah" }, { nilai: "cuti_bersama", label: "Cuti bersama" }]} />
      </div>
      <Button type="submit" variant="outline" disabled={sedang}>
        Tambah
      </Button>
    </form>
  );
}

/** Penyesuaian saldo (kolom "Cuti terpakai" di Excel Mas Reza): cuti sebelum aplikasi, koreksi. Alasan wajib. */
export function FormPenyesuaian({ userId, tahun }: { userId: string; tahun: number }) {
  const [keadaan, kirim, sedang] = useActionState<HasilCuti, FormData>(simpanPenyesuaian, {});
  const [arah, setArah] = useState("kurang");
  const form = useRef<HTMLFormElement>(null);
  useHasil(keadaan, () => form.current?.reset());
  return (
    <form ref={form} onSubmit={kirimTanpaReset(kirim)} className="flex flex-col gap-4">
      <input type="hidden" name="user_id" value={userId} />
      <div className="grid gap-4 @2xl:grid-cols-[auto_8rem_7rem]">
        <div className="flex flex-col gap-2">
          <Label>Arah</Label>
          <PilihanChip label="Arah penyesuaian" nama="arah" nilai={arah} onPilih={setArah} pilihan={[{ nilai: "kurang", label: "Kurangi sisa" }, { nilai: "tambah", label: "Tambah sisa" }]} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="adj-hari">Jumlah hari</Label>
          <Input id="adj-hari" name="hari" inputMode="decimal" placeholder="mis. 5" className="font-mono" />
          <Galat teks={keadaan.galat?.hari} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="adj-tahun">Tahun</Label>
          <Input id="adj-tahun" name="tahun" inputMode="numeric" defaultValue={String(tahun)} className="font-mono" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="adj-alasan">Alasan</Label>
        <Input id="adj-alasan" name="alasan" placeholder='mis. "Cuti terpakai Jan–Nov 2026 sebelum pakai aplikasi"' />
        <Galat teks={keadaan.galat?.alasan} />
      </div>
      <div>
        <Button type="submit" variant="outline" disabled={sedang}>
          Simpan penyesuaian
        </Button>
      </div>
    </form>
  );
}
