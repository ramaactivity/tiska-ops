"use client";

import { LoaderCircle } from "lucide-react";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { denganDraf, useDraf, useIsian } from "@/components/draf-form";
import { BagianForm } from "@/components/halaman";
import { PilihanChip } from "@/components/pilihan-chip";
import { PilihTanggal } from "@/components/pilih-tanggal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { IsianUlangTahun } from "@/app/(aplikasi)/pengguna/dialog-pengguna";
import { NAMA_HARI, usulJatahSebanding } from "@/lib/hitung/cuti";
import { STATUS_KERJA } from "@/lib/karyawan";
import { kirimTanpaReset } from "@/lib/kirim-tanpa-reset";
import { cn } from "@/lib/utils";

import { type HasilProfil, simpanProfil } from "../actions";

export type NilaiProfil = {
  userId: string;
  nickname: string;
  nik: string;
  ktp: string;
  jabatan: string;
  statusKerja: "tetap" | "freelance";
  tanggalMasuk: string;
  hariKerja: number[];
  ikutCuti: boolean;
  jatah: string;
  hp: string;
  alamat: string;
  daruratNama: string;
  daruratHubungan: string;
  daruratHp: string;
  bank: string;
  rekening: string;
  atasNama: string;
  catatan: string;
  lahir: { hari: number; bulan: number } | null;
  tahunLahir: number | null;
};

/**
 * Data diri karyawan (D-259). Miller: empat kelompok (Identitas · Pekerjaan & cuti · Kontak · Rekening).
 * Postel: isian dirapikan di server (NIK huruf besar, HP 0812-3456-7890), salah fakta ditolak dengan pesan jelas.
 * Fitts: satu tombol Simpan menempel di bawah layar, selalu terjangkau.
 */
function FormProfilIsi({ nilai, jatahBawaan }: { nilai: NilaiProfil; jatahBawaan: number }) {
  const draf = useDraf();
  const [keadaan, kirim, sedang] = useActionState<HasilProfil, FormData>(draf.aksi(simpanProfil), {});
  const [status, setStatus] = useIsian("status", nilai.statusKerja);
  const [hari, setHari] = useIsian("hari", nilai.hariKerja);
  const [ikutCuti, setIkutCuti] = useIsian("ikutCuti", nilai.ikutCuti);
  const g = keadaan.galat ?? {};

  useEffect(() => {
    if (keadaan.sukses) toast.success(keadaan.pesan);
    else if (keadaan.pesan) toast.error(keadaan.pesan);
  }, [keadaan]);

  const usul = usulJatahSebanding(jatahBawaan, hari);
  const ubahHari = (n: number) => setHari((h) => (h.includes(n) ? h.filter((x) => x !== n) : [...h, n].sort()));

  return (
    <form onSubmit={kirimTanpaReset(kirim)} className="flex flex-col gap-5 @container" noValidate>
      <input type="hidden" name="user_id" value={nilai.userId} />

      <BagianForm judul="Identitas" keterangan="Nama lengkap, jenis kelamin, dan foto diatur di akun user.">
        <div className="grid gap-5 @3xl:grid-cols-2">
          <Bidang id="nickname" label="Nama panggilan" bantu="Dipakai di kalender & notifikasi, mis. Mbak Rakhma." galat={g.nickname}>
            <Input id="nickname" name="nickname" defaultValue={nilai.nickname} placeholder="mis. Pak Nung" />
          </Bidang>
          <Bidang id="nik" label="NIK karyawan" bantu="Nomor induk karyawan, mis. TC001." galat={g.nik}>
            <Input id="nik" name="nik" defaultValue={nilai.nik} placeholder="mis. TC001" className="font-mono uppercase" autoComplete="off" />
          </Bidang>
          <Bidang id="ktp_no" label="No. KTP" bantu="16 angka. Spasi boleh, dirapikan otomatis." galat={g.ktp_no}>
            <Input id="ktp_no" name="ktp_no" defaultValue={nilai.ktp} inputMode="numeric" placeholder="3201 0123 4567 8901" className="font-mono" autoComplete="off" />
          </Bidang>
          <IsianUlangTahun awal={nilai.lahir} tahunAwal={nilai.tahunLahir} denganTahun label="Tanggal lahir" galat={g.ulang_tahun} />
        </div>
      </BagianForm>

      <BagianForm judul="Pekerjaan & cuti" keterangan="Tanggal masuk menentukan kapan berhak cuti tahunan (genap 12 bulan). Hari kerja menentukan hari yang terpotong saat cuti.">
        <div className="grid gap-5 @3xl:grid-cols-2">
          <Bidang id="job_title" label="Jabatan" galat={g.job_title}>
            <Input id="job_title" name="job_title" defaultValue={nilai.jabatan} placeholder="mis. Finance & Accounting" />
          </Bidang>
          <div className="flex flex-col gap-2">
            <Label>Status kerja</Label>
            <PilihanChip label="Status kerja" nama="status_kerja" nilai={status} onPilih={(v) => setStatus(v as "tetap" | "freelance")} pilihan={STATUS_KERJA} />
            <p className="text-xs text-muted-foreground">Sama dengan status di Honor & DW (dipakai tarif honor event).</p>
          </div>
          <Bidang id="join_date" label="Tanggal masuk kerja" galat={g.join_date}>
            <PilihTanggal id="join_date" name="join_date" defaultValue={nilai.tanggalMasuk} />
          </Bidang>
          <div className="flex flex-col gap-2">
            <Label>Hari kerja</Label>
            <input type="hidden" name="work_days" value={hari.join("")} />
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Hari kerja">
              {NAMA_HARI.map((h, i) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={hari.includes(i + 1)}
                  onClick={() => ubahHari(i + 1)}
                  className={cn("min-h-9 min-w-12 rounded-full border px-3 text-sm transition-colors", hari.includes(i + 1) ? "border-primary bg-primary font-medium text-primary-foreground" : "bg-card hover:bg-accent")}
                >
                  {h.slice(0, 3)}
                </button>
              ))}
            </div>
            {g.work_days ? <p className="text-xs text-destructive">{g.work_days}</p> : null}
          </div>
        </div>
        <div className="flex flex-col gap-4 rounded-[14px] bg-muted/50 p-4">
          <label className="flex w-fit cursor-pointer items-start gap-3">
            <Checkbox checked={ikutCuti} onCheckedChange={(v) => setIkutCuti(v === true)} className="mt-0.5" />
            <span>
              <span className="block font-medium">Ikut jatah cuti tahunan</span>
              <span className="block text-sm text-muted-foreground">Saat ini untuk karyawan kantor. Saldonya tampil di menu Cuti dan Cuti saya.</span>
            </span>
          </label>
          <input type="hidden" name="leave_enabled" value={ikutCuti ? "ya" : ""} />
          {ikutCuti ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="leave_entitlement">Jatah per tahun</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input id="leave_entitlement" name="leave_entitlement" defaultValue={nilai.jatah} inputMode="decimal" placeholder={String(jatahBawaan)} className="w-24 font-mono" />
                <span className="text-sm text-muted-foreground">hari · kosong = jatah bawaan {jatahBawaan} hari</span>
              </div>
              {usul !== null ? (
                <p className="text-sm text-info">
                  Usulan untuk {hari.length} hari kerja per minggu: <b className="font-mono">{usul} hari</b> (sebanding dengan {jatahBawaan} hari untuk 5 hari kerja).
                </p>
              ) : null}
              {g.leave_entitlement ? <p className="text-xs text-destructive">{g.leave_entitlement}</p> : null}
            </div>
          ) : (
            <input type="hidden" name="leave_entitlement" value={nilai.jatah} />
          )}
        </div>
      </BagianForm>

      <BagianForm judul="Kontak" keterangan="Kontak darurat dihubungi kalau terjadi sesuatu saat bekerja.">
        <div className="grid gap-5 @3xl:grid-cols-2">
          <Bidang id="phone" label="No. HP / WhatsApp" galat={g.phone}>
            <Input id="phone" name="phone" defaultValue={nilai.hp} inputMode="tel" placeholder="0812-3456-7890" className="font-mono" />
          </Bidang>
          <Bidang id="address" label="Alamat" galat={g.address}>
            <Input id="address" name="address" defaultValue={nilai.alamat} placeholder="Jalan, kelurahan, kota" />
          </Bidang>
          <Bidang id="emergency_name" label="Kontak darurat" galat={g.emergency_name}>
            <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2">
              <Input id="emergency_name" name="emergency_name" defaultValue={nilai.daruratNama} placeholder="Nama" />
              <Input name="emergency_relation" defaultValue={nilai.daruratHubungan} placeholder="Hubungan" aria-label="Hubungan kontak darurat" />
            </div>
          </Bidang>
          <Bidang id="emergency_phone" label="No. HP kontak darurat" galat={g.emergency_phone}>
            <Input id="emergency_phone" name="emergency_phone" defaultValue={nilai.daruratHp} inputMode="tel" placeholder="0812-3456-7890" className="font-mono" />
          </Bidang>
        </div>
      </BagianForm>

      <BagianForm judul="Rekening" keterangan="Untuk transfer gaji dan honor. Hanya terlihat oleh yang membuka menu Tim.">
        <div className="grid gap-5 @3xl:grid-cols-3">
          <Bidang id="bank_name" label="Bank" galat={g.bank_name}>
            <Input id="bank_name" name="bank_name" defaultValue={nilai.bank} placeholder="mis. BCA" />
          </Bidang>
          <Bidang id="bank_account" label="No. rekening" galat={g.bank_account}>
            <Input id="bank_account" name="bank_account" defaultValue={nilai.rekening} inputMode="numeric" className="font-mono" autoComplete="off" />
          </Bidang>
          <Bidang id="bank_holder" label="Atas nama" galat={g.bank_holder}>
            <Input id="bank_holder" name="bank_holder" defaultValue={nilai.atasNama} />
          </Bidang>
        </div>
        <Bidang id="notes" label="Catatan" galat={g.notes}>
          <Textarea id="notes" name="notes" defaultValue={nilai.catatan} rows={2} maxLength={255} placeholder="opsional" />
        </Bidang>
      </BagianForm>

      <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-3 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-[14px] sm:border sm:px-5">
        {keadaan.pesan && !keadaan.sukses ? <p className="mr-auto text-sm text-destructive">{keadaan.pesan}</p> : null}
        <Button type="submit" size="lg" disabled={sedang}>
          {sedang ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          Simpan data karyawan
        </Button>
      </div>
    </form>
  );
}

function Bidang({ id, label, bantu, galat, children }: { id: string; label: string; bantu?: string; galat?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {galat ? <p className="text-xs text-destructive">{galat}</p> : bantu ? <p className="text-xs text-muted-foreground">{bantu}</p> : null}
    </div>
  );
}

export const FormProfil = denganDraf(FormProfilIsi, (p) => ({ kunci: `profil:${p.nilai.userId}`, kata: "data karyawan", ubah: true }));
