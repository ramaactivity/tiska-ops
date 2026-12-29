"use client";

import { LoaderCircle, Plus } from "lucide-react";
import { denganDraf, KabarDraf, StatusDraf, useDraf, useIsian } from "@/components/draf-form";
import Link from "@/components/ui/intent-link";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PilihAvatar } from "@/components/pilih-avatar";
import { PilihanChip } from "@/components/pilihan-chip";
import { PilihCari } from "@/components/pilih-cari";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { type JenisKelamin, LABEL_JENIS_KELAMIN } from "@/lib/avatar";
import { BULAN } from "@/lib/hitung/ulang-tahun";
import { LABEL_PERAN, PERAN, type Peran } from "@/lib/peran";
import { kirimTanpaReset } from "@/lib/kirim-tanpa-reset";

import { type KeadaanPengguna, simpanPengguna } from "./actions";

export type Pengguna = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: string;
  avatar: string | null;
  /** "L" / "P" (D-111); null = belum diisi. */
  gender: string | null;
  /** Ulang tahun dari menu Ulang Tahun (D-109); null = belum diisi. */
  ulangTahun: { hari: number; bulan: number } | null;
  /** Ikut menerima notifikasi peran Finance (D-121). */
  notifFinance: boolean;
};

/**
 * Penjelasan singkat tiap peran, untuk dibaca saat memilihnya.
 *
 * Bertipe Record<Peran, string> dengan sengaja: menambah peran baru di
 * lib/auth.ts tanpa menuliskannya di sini akan GAGAL DIKOMPILASI. Daftarnya
 * dulu disalin apa adanya ke sini, dan salinan seperti itu diam-diam
 * tertinggal — perannya ada di kode, tetapi tidak pernah muncul di layar
 * ini, jadi tidak seorang pun bisa diberi peran itu.
 *
 * Yang tertulis hanyalah bawaannya. Yang berlaku sehari-hari adalah centang
 * di tabel hak akses di bawah daftar user.
 */
const JELAS_PERAN: Record<Peran, string> = {
  admin: "Semua halaman, plus User dan Pengaturan company.",
  sales: "Quotation, invoice, customer, product, laporan penjualan dan piutang.",
  finance: "Semua milik Sales, plus payment, margin, HPP, harga bahan, dan Angka Bisnis.",
  cost: "Laporan margin saja, untuk mengisi biaya tiap acara. Masuk langsung ke sana.",
  owner: "Sama seperti Admin: semua halaman, termasuk HPP, margin, dan pengaturan.",
  direksi: "Laporan ringkas (menyusul). Tanpa akses mengubah data.",
  bizdev: "Quotation, customer, product, dan paket. Tanpa HPP, margin, dan keuangan.",
  kepala_dapur: "Resep, menu, dan bahan — boleh mengubah resep. Tanpa harga apa pun.",
  dapur: "Resep & takaran (jadwal masak menyusul). Tanpa harga apa pun.",
  captain: "Jadwal tim & tugas lapangan (menyusul). Tanpa harga apa pun.",
  driver: "Jadwal antar (menyusul). Tanpa harga apa pun.",
  gudang: "Daftar bahan & konversi (stok, belanja, opname menyusul). Tanpa harga.",
  field: "Jadwal tugasnya sendiri (menyusul). Tanpa harga apa pun.",
};

const keadaanAwal: KeadaanPengguna = {};

function DialogPenggunaIsi({
  pengguna,
  terbuka: terbukaLuar,
  onTerbukaChange,
}: {
  pengguna?: Pengguna;
  terbuka?: boolean;
  onTerbukaChange?: (nilai: boolean) => void;
}) {
  const draf = useDraf();
  const [terbukaDalam, setTerbukaDalam] = useState(draf.dilanjutkan);
  const [keadaan, kirim, sedangKirim] = useActionState(draf.aksi(simpanPengguna), keadaanAwal);
  const sedangUbah = Boolean(pengguna);
  const [peran, setPeran] = useIsian<string>("role", pengguna?.role ?? "sales");
  const [notif, setNotif] = useIsian("notif_finance", pengguna?.notifFinance ?? false);
  // Jenis kelamin menyaring pilihan avatar di bawahnya secara langsung (D-111).
  const [jk, setJk] = useIsian<JenisKelamin | "">("jk", pengguna?.gender === "L" || pengguna?.gender === "P" ? pengguna.gender : "");

  const dikendalikan = terbukaLuar !== undefined;
  const terbuka = dikendalikan ? terbukaLuar : terbukaDalam;
  const setTerbuka = dikendalikan ? (onTerbukaChange ?? (() => {})) : setTerbukaDalam;

  useEffect(() => {
    if (keadaan.sukses) {
      toast.success(keadaan.pesan);
      setTerbuka(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keadaan]);

  return (
    <Dialog open={terbuka} onOpenChange={setTerbuka}>
      {dikendalikan ? null : (
        <DialogTrigger
          render={
            <Button size="sm">
              <Plus className="size-4" />
              Tambah user
            </Button>
          }
        />
      )}

      {/* 13 peran membuat isinya lebih tinggi dari layar: harus bisa digulir,
          kalau tidak tombol Simpan tidak terjangkau. */}
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{sedangUbah ? "Ubah user" : "User baru"}</DialogTitle>
          <DialogDescription>
            {sedangUbah
              ? "Kosongkan kata sandi kalau tidak ingin menggantinya."
              : "Akun langsung aktif dan bisa dipakai masuk."}
          </DialogDescription>
          {pengguna ? (
            <Link href={`/tim/${pengguna.id}`} className="w-fit text-sm text-primary underline underline-offset-4">
              Data karyawan lengkap: NIK, tanggal masuk, kontak, rekening, cuti →
            </Link>
          ) : null}
        </DialogHeader>
        <KabarDraf />

        <form onSubmit={kirimTanpaReset(kirim)} className="flex flex-col gap-4" noValidate>
          {pengguna ? <input type="hidden" name="id" value={pengguna.id} /> : null}

          {keadaan.pesan && !keadaan.sukses ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {keadaan.pesan}
            </p>
          ) : null}

          <Bidang label="Nama lengkap" nama="name" galat={keadaan.galat?.name} wajib>
            <Input
              id="name"
              name="name"
              defaultValue={pengguna?.name ?? ""}
              autoFocus
              placeholder="Budi Santoso"
            />
          </Bidang>

          <div className="grid gap-4 sm:grid-cols-2">
            <Bidang
              label="Nama user"
              nama="username"
              galat={keadaan.galat?.username}
              keterangan="Dipakai untuk masuk."
              wajib
            >
              <Input
                id="username"
                name="username"
                defaultValue={pengguna?.username ?? ""}
                autoCapitalize="none"
                spellCheck={false}
                placeholder="budi"
                className="font-mono"
              />
            </Bidang>

            <Bidang
              label={sedangUbah ? "Sandi baru" : "Kata sandi atau PIN"}
              nama="password"
              galat={keadaan.galat?.password}
              keterangan="Minimal 6 karakter. Boleh berupa PIN angka."
              wajib={!sedangUbah}
            >
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder={sedangUbah ? "Biarkan kosong untuk tetap" : "mis. 246810"}
              />
            </Bidang>
          </div>

          <Bidang
            label="Email"
            nama="email"
            galat={keadaan.galat?.email}
            keterangan="Boleh dikosongkan — tidak dipakai untuk masuk."
          >
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="off"
              defaultValue={pengguna?.email ?? ""}
              placeholder="opsional"
            />
          </Bidang>

          <div className="flex flex-col gap-2">
            <Label>Jenis kelamin</Label>
            <PilihanChip
              label="Jenis kelamin"
              nama="gender"
              nilai={jk}
              onPilih={(v) => setJk(v as JenisKelamin)}
              pilihan={(Object.keys(LABEL_JENIS_KELAMIN) as JenisKelamin[]).map((k) => ({ nilai: k, label: LABEL_JENIS_KELAMIN[k] }))}
            />
            <p className="text-xs text-muted-foreground">Pilihan avatar hanya menampilkan wajah yang sesuai.</p>
          </div>

          <IsianUlangTahun awal={pengguna?.ulangTahun ?? null} galat={keadaan.galat?.ulang_tahun} />

          {pengguna ? (
            <div className="flex flex-col gap-2">
              <Label>Avatar</Label>
              <PilihAvatar key={jk} username={pengguna.username} defaultValue={pengguna.avatar} jenisKelamin={jk || null} />
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <Label>
              Peran<span className="text-muted-foreground"> *</span>
            </Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {PERAN.map((p) => (
                <label
                  key={p}
                  className="flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 transition-colors has-[:checked]:border-foreground/35 has-[:checked]:bg-accent"
                >
                  <input
                    type="radio"
                    name="role"
                    value={p}
                    checked={peran === p}
                    onChange={() => setPeran(p)}
                    className="mt-1 accent-foreground"
                  />
                  <span>
                    <span className="block text-sm font-medium">{LABEL_PERAN[p]}</span>
                    <span className="block text-xs text-muted-foreground">{JELAS_PERAN[p]}</span>
                  </span>
                </label>
              ))}
            </div>
            {keadaan.galat?.role ? (
              <p className="text-xs text-destructive">{keadaan.galat.role}</p>
            ) : null}
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5">
            <Checkbox name="notif_finance" value="ya" checked={notif} onCheckedChange={(v) => setNotif(v === true)} className="mt-0.5" />
            <span>
              <span className="block text-sm font-medium">Terima notifikasi Finance</span>
              <span className="block text-xs text-muted-foreground">
                Untuk akun yang merangkap pekerjaan Finance tanpa berperan Finance: PR diajukan, absen tim, opname, hutang jatuh tempo, refund, program Ikut Menu Pesta, bukti transfer.
              </span>
            </span>
          </label>

          <StatusDraf />
          <DialogFooter className="mt-1">
            <Button type="button" variant="ghost" onClick={() => setTerbuka(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={sedangKirim}>
              {sedangKirim ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  Menyimpan…
                </>
              ) : (
                "Simpan"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Tanggal + bulan ulang tahun (D-109); profil karyawan (D-259) menambah tahun lahir opsional.
 * Satu komponen untuk form User & profil — keduanya menulis ke daftar Ulang Tahun.
 */
export function IsianUlangTahun({
  awal,
  galat,
  tahunAwal,
  denganTahun = false,
  label = "Ulang tahun",
}: {
  awal: { hari: number; bulan: number } | null;
  galat?: string;
  tahunAwal?: number | null;
  denganTahun?: boolean;
  label?: string;
}) {
  const [bulan, setBulan] = useIsian("ulang_bulan", awal ? String(awal.bulan) : "");
  const opsi = BULAN.map((b, i) => ({ id: String(i + 1), label: b }));
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="ulang_hari">{label}</Label>
      <div className={denganTahun ? "grid grid-cols-[4.5rem_minmax(0,1fr)_5.5rem] gap-2" : "grid grid-cols-[5rem_minmax(0,1fr)] gap-2"}>
        <Input id="ulang_hari" name="ulang_hari" inputMode="numeric" maxLength={2} defaultValue={awal ? String(awal.hari) : ""} placeholder="Tgl" aria-label="Tanggal lahir" />
        <input type="hidden" name="ulang_bulan" value={bulan} />
        <PilihCari semuaSaatKosong nilai={opsi.find((o) => o.id === bulan)} pilihan={[{ id: "", label: "— kosongkan —" }, ...opsi]} onPilih={(o) => setBulan(o.id)} placeholder="Bulan" />
        {denganTahun ? <Input name="ulang_tahun_lahir" inputMode="numeric" maxLength={4} defaultValue={tahunAwal ? String(tahunAwal) : ""} placeholder="Tahun" aria-label="Tahun lahir" className="font-mono" /> : null}
      </div>
      {galat ? (
        <p className="text-xs text-destructive">{galat}</p>
      ) : (
        <p className="text-xs text-muted-foreground">{denganTahun ? "Tahun boleh dikosongkan. Dipakai pengingat di menu Ulang Tahun." : "Untuk pengingat ulang tahun di menu Ulang Tahun. Boleh dikosongkan."}</p>
      )}
    </div>
  );
}

function Bidang({
  label,
  nama,
  galat,
  wajib,
  keterangan,
  children,
}: {
  label: string;
  nama: string;
  galat?: string;
  wajib?: boolean;
  keterangan?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={nama}>
        {label}
        {wajib ? <span className="text-muted-foreground"> *</span> : null}
      </Label>
      {children}
      {galat ? (
        <p className="text-xs text-destructive">{galat}</p>
      ) : keterangan ? (
        <p className="text-xs text-muted-foreground">{keterangan}</p>
      ) : null}
    </div>
  );
}

export const DialogPengguna = denganDraf(DialogPenggunaIsi, (p) => ({ kunci: `user:${p.pengguna?.id ?? "baru"}`, kata: "user", ubah: Boolean(p.pengguna), sendiri: true }));
