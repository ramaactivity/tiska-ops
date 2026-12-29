"use client";

import { Building2, Landmark, LoaderCircle, Plus, School, User, Users } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

import { denganDraf, KabarDraf, StatusDraf, useDraf, useIsian } from "@/components/draf-form";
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
import { type OpsiCari, PilihCari } from "@/components/pilih-cari";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { angkaHp } from "@/lib/hitung/penagihan";
import { customerMirip, JENIS_KLIEN, type JenisKlien, tebakJenisKlien } from "@/lib/hitung/rekanan";
import { cn } from "@/lib/utils";
import { kirimTanpaReset } from "@/lib/kirim-tanpa-reset";

import { type KeadaanPelanggan, simpanPelanggan } from "./actions";

export type Pelanggan = {
  id: string;
  customer_code: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  npwp: string | null;
  pic_name: string | null;
  is_test?: boolean;
  client_type?: string | null;
  rekanan?: OpsiCari | null;
};

/** Ikon tiap jenis klien — kartu pilihan, bukan deretan chip yang turun ke baris kedua (Rama, 18 Nov 2026). */
const IKON_JENIS: Record<JenisKlien, typeof User> = {
  perorangan: User,
  kelompok: Users,
  perusahaan: Building2,
  organisasi: School,
  instansi: Landmark,
};

const keadaanAwal: KeadaanPelanggan = {};

function DialogPelangganIsi({
  pelanggan,
  terbuka: terbukaLuar,
  onTerbukaChange,
  opsiRekanan,
  pembanding = [],
  namaAwal,
  onTersimpan,
}: {
  /** Dibuka dari builder lewat "Tambah customer baru: …" — nama yang tadi diketik (audit C1). */
  namaAwal?: string;
  onTersimpan?: (baru: NonNullable<KeadaanPelanggan["baru"]>) => void;
  pelanggan?: Pelanggan;
  /** Customer aktif lain — peringatan nama kembar saat menambah customer baru (D-201). */
  pembanding?: { id: string; nama: string; kode: string; hp?: string | null }[];
  /** Rekanan aktif untuk "Dibawa oleh rekanan" (D-132). */
  opsiRekanan: OpsiCari[];
  /** Diisi kalau dialog dibuka dari menu aksi baris, bukan dari tombolnya sendiri. */
  terbuka?: boolean;
  onTerbukaChange?: (nilai: boolean) => void;
}) {
  const draf = useDraf();
  const [terbukaDalam, setTerbukaDalam] = useState(draf.dilanjutkan);
  const [keadaan, kirim, sedangKirim] = useActionState(draf.aksi(simpanPelanggan), keadaanAwal);
  const sedangUbah = Boolean(pelanggan);
  const [nama, setNama] = useIsian("nama", pelanggan?.name ?? namaAwal ?? "");
  // Kosong = belum dipilih sendiri → mengikuti tebakan dari nama.
  const [jenis, setJenis] = useIsian("jenis", pelanggan?.client_type ?? "");
  const [rekanan, setRekanan] = useIsian<OpsiCari | null>("rekanan", pelanggan?.rekanan ?? null);
  const kembar = pelanggan ? [] : customerMirip(nama, pembanding);
  const [npwp, setNpwp] = useIsian("npwp", pelanggan?.npwp ?? "");
  // Isian dikendalikan: React 19 mengosongkan isian tak terkendali setiap aksi
  // form selesai — termasuk saat ditolak, sehingga ketikan hilang (audit C3).
  const [pic, setPic] = useIsian("pic", pelanggan?.pic_name ?? "");
  const [telepon, setTelepon] = useIsian("telepon", pelanggan?.phone ?? "");
  const [email, setEmail] = useIsian("email", pelanggan?.email ?? "");
  const [alamat, setAlamat] = useIsian("alamat", pelanggan?.address ?? "");
  const [uji, setUji] = useIsian("uji", pelanggan?.is_test ?? false);
  // Nomor yang sama sudah dipakai customer lain → kemungkinan customer kembar (audit C2).
  const nomorKembar = (() => {
    const milikku = telepon.split(/[/,;]|\batau\b/i).map(angkaHp).filter((a) => a.length >= 9);
    if (!milikku.length) return [];
    return pembanding.filter(
      (p) => p.id !== pelanggan?.id && (p.hp ?? "").split(/[/,;]|\batau\b/i).some((x) => milikku.includes(angkaHp(x))),
    );
  })();
  const jenisTerpakai = (jenis || tebakJenisKlien(nama)) as JenisKlien;

  const dikendalikan = terbukaLuar !== undefined;
  const terbuka = dikendalikan ? terbukaLuar : terbukaDalam;
  const setTerbuka = dikendalikan ? (onTerbukaChange ?? (() => {})) : setTerbukaDalam;

  useEffect(() => {
    if (keadaan.sukses) {
      toast.success(keadaan.pesan);
      if (keadaan.baru) onTersimpan?.(keadaan.baru);
      setTerbuka(false);
    }
    // setTerbuka stabil di kedua mode; tidak perlu ikut sebagai kebergantungan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keadaan]);

  return (
    <Dialog open={terbuka} onOpenChange={setTerbuka}>
      {dikendalikan ? null : (
        <DialogTrigger
          render={
            <Button size="sm">
              <Plus className="size-4" />
              Tambah customer
            </Button>
          }
        />
      )}

      {/* Lebar & pendek (Rama, 18 Nov): isian berdampingan dua kolom supaya popup tidak setinggi layar; selalu ada
          jarak atas-bawah (maks. tinggi layar − 6rem, isi bisa digulir). HP tetap lembar bawah satu kolom. */}
      <DialogContent className="sm:max-w-3xl lg:max-w-[880px]">
        <DialogHeader>
          <DialogTitle>{sedangUbah ? "Ubah customer" : "Customer baru"}</DialogTitle>
          <DialogDescription>
            {sedangUbah
              ? `Kode ${pelanggan!.customer_code} tidak bisa diubah.`
              : "Kode customer dibuat otomatis setelah disimpan."}
          </DialogDescription>
        </DialogHeader>
        <KabarDraf />

        <form onSubmit={kirimTanpaReset(kirim)} className="flex flex-col gap-4" noValidate>
          {pelanggan ? <input type="hidden" name="id" value={pelanggan.id} /> : null}

          {keadaan.pesan && !keadaan.sukses ? (
            <p role="alert" className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {keadaan.pesan}
            </p>
          ) : null}

          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <Bidang label="Nama customer" nama="name" galat={keadaan.galat?.name} wajib>
              <Input
                id="name"
                name="name"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                autoFocus
                placeholder="PT Contoh Sejahtera"
                aria-invalid={Boolean(keadaan.galat?.name)}
              />
              {kembar.length ? (
                <p className="rounded-[10px] border border-perhatian-garis bg-perhatian-halus px-3 py-2 text-sm">
                  <b className="font-medium">Mirip customer yang sudah ada:</b>{" "}
                  {kembar.map((k, i) => (
                    <span key={k.id}>
                      {i ? ", " : ""}
                      <a href={`/pelanggan/${k.id}`} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
                        {k.nama}
                      </a>{" "}
                      <span className="nomor-dokumen text-muted-foreground">{k.kode}</span>
                    </span>
                  ))}
                  <span className="text-muted-foreground"> — kalau orangnya sama, pakai yang sudah ada supaya riwayat & piutangnya tidak terpecah.</span>
                </p>
              ) : null}
            </Bidang>

            <div className="flex flex-col gap-2">
              <Label>Dibawa oleh rekanan (opsional)</Label>
              <input type="hidden" name="partner_id" value={rekanan?.id ?? ""} />
              <PilihCari nilai={rekanan ?? undefined} pilihan={opsiRekanan} onPilih={setRekanan} placeholder="EO / WO / MC / venue" />
              {rekanan ? (
                <button type="button" className="self-start text-xs text-muted-foreground underline-offset-4 hover:underline" onClick={() => setRekanan(null)}>
                  Bukan dari rekanan
                </button>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label>
                Jenis klien
                {!jenis ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">· ditebak dari nama, ketuk untuk mengganti</span> : null}
              </Label>
              <input type="hidden" name="client_type" value={jenisTerpakai} />
              <div role="radiogroup" aria-label="Jenis klien" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {(Object.keys(JENIS_KLIEN) as JenisKlien[]).map((j) => {
                  const Ikon = IKON_JENIS[j];
                  const aktif = jenisTerpakai === j;
                  return (
                    <button
                      key={j}
                      type="button"
                      role="radio"
                      aria-checked={aktif}
                      onClick={() => setJenis(j)}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-[12px] border px-2.5 py-2 text-left transition-[background-color,border-color,box-shadow] duration-200",
                        aktif
                          ? "border-primary bg-primary/[0.06] shadow-[inset_0_0_0_1px_var(--primary)]"
                          : "bg-card hover:border-primary/40 hover:bg-accent",
                      )}
                    >
                      <Ikon className={cn("size-[18px] shrink-0", aktif ? "text-primary" : "text-muted-foreground")} strokeWidth={1.75} />
                      <span className={cn("text-[0.8125rem] leading-tight", aktif ? "font-semibold text-primary-strong" : "text-foreground")}>{JENIS_KLIEN[j]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t sm:col-span-2" />

            <Bidang label="Nama PIC" nama="pic_name" galat={keadaan.galat?.pic_name}>
              <Input id="pic_name" name="pic_name" value={pic} onChange={(e) => setPic(e.target.value)} placeholder="Ibu Sari" />
            </Bidang>

            <Bidang label="Telepon" nama="phone" galat={keadaan.galat?.phone}>
              <Input
                id="phone"
                name="phone"
                inputMode="tel"
                value={telepon}
                onChange={(e) => setTelepon(e.target.value)}
                placeholder="0812-3456-7890"
                aria-invalid={Boolean(keadaan.galat?.phone)}
              />
              {nomorKembar.length ? (
                <p className="text-xs text-amber-700">
                  Nomor ini sudah dipakai {nomorKembar.map((p) => `${p.nama} (${p.kode})`).join(", ")}. Kalau orangnya sama,
                  pakai customer itu atau gabungkan.
                </p>
              ) : null}
            </Bidang>

            <Bidang label="Email" nama="email" galat={keadaan.galat?.email}>
              <Input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@perusahaan.com"
                aria-invalid={Boolean(keadaan.galat?.email)}
              />
            </Bidang>

            <Bidang label="NPWP" nama="npwp" galat={keadaan.galat?.npwp}>
              {/* Polos 16 digit seperti di Coretax DJP — tempelan bertitik/strip langsung dibersihkan. */}
              <Input
                id="npwp"
                name="npwp"
                inputMode="numeric"
                value={npwp}
                onChange={(e) => setNpwp(e.target.value.replace(/\D/g, "").slice(0, 16))}
                placeholder="16 digit, tanpa titik"
                aria-invalid={Boolean(keadaan.galat?.npwp)}
                className="font-mono tabular-nums"
              />
              {npwp.length === 15 ? (
                <p className="text-xs text-muted-foreground">
                  Format lama 15 digit. Coretax memakai 16 digit
                  {jenisTerpakai === "perorangan" ? " — untuk perorangan isi NIK." : ": "}
                  {jenisTerpakai !== "perorangan" ? (
                    <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => setNpwp(`0${npwp}`)}>
                      tambah 0 di depan
                    </button>
                  ) : null}
                </p>
              ) : null}
            </Bidang>

            <div className="sm:col-span-2">
              <Bidang label="Alamat" nama="address" galat={keadaan.galat?.address}>
                <Textarea
                  id="address"
                  name="address"
                  rows={2}
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Alamat lengkap untuk dicetak di quotation dan invoice"
                />
              </Bidang>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-dashed px-3.5 py-2.5 text-sm has-[[data-checked]]:border-perhatian-garis has-[[data-checked]]:bg-perhatian-halus">
            <Checkbox name="is_test" value="ya" checked={uji} onCheckedChange={(c) => setUji(c === true)} />
            <span>
              <b className="font-medium">Ini data tes / percobaan</b>
              <span className="text-muted-foreground"> — ikut terhapus saat &quot;Hapus semua data tes&quot; (Pengaturan company).</span>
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

function Bidang({
  label,
  nama,
  galat,
  wajib,
  children,
}: {
  label: string;
  nama: string;
  galat?: string;
  wajib?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={nama}>
        {label}
        {wajib ? <span className="text-muted-foreground"> *</span> : null}
      </Label>
      {children}
      {galat ? <p className="text-xs text-destructive">{galat}</p> : null}
    </div>
  );
}

export const DialogPelanggan = denganDraf(DialogPelangganIsi, (p) => ({ kunci: `customer:${p.pelanggan?.id ?? `baru:${p.namaAwal ?? ""}`}`, kata: "customer", ubah: Boolean(p.pelanggan), sendiri: true }));
