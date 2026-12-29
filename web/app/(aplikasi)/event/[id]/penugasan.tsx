"use client";

import { Car, Check, Copy, CornerDownRight, Crown, FileText, LoaderCircle, Pencil, Plus, StickyNote, Trash2, TriangleAlert, UsersRound, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { denganDraf, useDraf, useIsian } from "@/components/draf-form";
import { DialogHapus } from "@/components/dialog-hapus";
import { PilihanChip } from "@/components/pilihan-chip";
import { PilihJam } from "@/components/pilih-jam";
import { type OrangDipilih, PilihOrang } from "@/components/pilih-orang";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { penunjukDraf } from "@/lib/draf-lokal";
import { bukaHasil, type HasilAksi } from "@/lib/aksi";
import { type AnggotaTim, bentrokTim, type Orang, samaOrang, type TugasHariItu } from "@/lib/buku-orang";
import { PERAN_TUGAS } from "@/lib/hitung/penugasan";
import { tanggalSesiPendek } from "@/lib/sesi";
import { LABEL_STATUS_DAPUR, LABEL_STATUS_KIRIM } from "@/lib/tim";
import { cn } from "@/lib/utils";

import { simpanOrang } from "../../pesan-grup/actions";
import { hapusAnggota, hapusKloter, salinTim, tambahAnggota, tambahKloter, ubahAnggota } from "../actions";

const LABEL_STATUS: Record<string, string> = { ...LABEL_STATUS_DAPUR, ...LABEL_STATUS_KIRIM };
const PERAN = Object.entries(PERAN_TUGAS).map(([nilai, label]) => ({ nilai, label }));
const labelPeran = (p: string | null) => (p ? (PERAN_TUGAS[p as keyof typeof PERAN_TUGAS] ?? p) : "Crew");

export type KloterTampil = {
  id: string;
  tanggal: string;
  no: number;
  jam: string;
  catatan: string | null;
  lacak?: { id: string; status: string; jam: string; foto: boolean; oleh: string | null }[];
  anggota: {
    id: string;
    userId?: string | null;
    nama: string;
    peran: string;
    kendaraanId?: string | null;
    kendaraan: string | null;
    tugas: string | null;
    siap?: boolean;
    /** Absen/honor sudah dikirim ke Finance: tidak bisa diubah/dihapus. */
    terkunci?: boolean;
  }[];
};

type Kendaraan = { nilai: string; label: string };

const kunciKloter = (idEvent: string, idProgram?: string) => `kloter:${idEvent}:${idProgram ?? ""}`;

function useAksi() {
  const { tangkap } = useDraf();
  const [menunggu, mulai] = useTransition();
  const jalan = <T,>(kerja: () => Promise<HasilAksi<T>>, sukses: string | ((n: T) => string), lalu?: (n: T) => void) =>
    mulai(async () => {
      try {
        const n = bukaHasil(await kerja());
        toast.success(typeof sukses === "string" ? sukses : sukses(n));
        lalu?.(n);
      } catch (e) {
        toast.error(tangkap(e, "Gagal."));
      }
    });
  return { menunggu, jalan };
}

const keIsian = (d: AnggotaTim[]) => d.map((a) => ({ userId: a.userId, nama: a.nama, peran: a.peran, kendaraanId: a.kendaraanId, tugas: a.tugas }));

/* ---------- Pilihan per orang: peran, kendaraan, tugas (dipakai draf & ubah) ---------- */

function IsianOrang({
  nama,
  peran,
  kendaraanId,
  tugas,
  kendaraan,
  onUbah,
}: {
  nama: string;
  peran: string | null;
  kendaraanId: string | null;
  tugas: string;
  kendaraan: Kendaraan[];
  onUbah: (u: { peran?: string; kendaraanId?: string | null; tugas?: string }) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <PilihanChip besar label={`Peran ${nama}`} nilai={peran ?? ""} onPilih={(v) => onUbah({ peran: v })} pilihan={PERAN} />
      {kendaraan.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-[13px] text-muted-foreground">
            <Car className="size-3.5" aria-hidden="true" /> Naik
          </span>
          <PilihanChip besar label={`Kendaraan ${nama}`} nilai={kendaraanId ?? ""} onPilih={(v) => onUbah({ kendaraanId: v === kendaraanId ? null : v })} pilihan={kendaraan} />
        </div>
      ) : null}
      <Input value={tugas} onChange={(e) => onUbah({ tugas: e.target.value })} maxLength={255} placeholder="Tugas khusus (opsional), mis. ambil bunga di Pasar Bogor" aria-label={`Tugas ${nama}`} />
    </div>
  );
}

/* ---------- Draf tim: pilih orang dari Buku Orang, atur, lalu simpan sekaligus ---------- */

function DrafTim({
  draf,
  setDraf,
  sudahAda,
  orang,
  kendaraan,
  hariItu,
  idEvent,
  bolehBukuOrang,
}: {
  draf: AnggotaTim[];
  setDraf: (d: AnggotaTim[]) => void;
  /** Orang yang sudah tersimpan di kloter ini — tidak boleh dobel. */
  sudahAda: { userId: string | null; nama: string }[];
  orang: Orang[];
  kendaraan: Kendaraan[];
  hariItu: TugasHariItu[];
  idEvent: string;
  bolehBukuOrang: boolean;
}) {
  const bentrok = bentrokTim(draf, hariItu, idEvent);
  const tambah = (o: OrangDipilih) => {
    if ([...sudahAda, ...draf].some((a) => samaOrang(a, o))) return void toast(`${o.nama} sudah ada di kloter ini.`);
    // Peran biasanya dari Buku Orang (mis. Pak Agil = Driver) — tinggal ganti kalau beda.
    setDraf([...draf, { kunci: o.kunci, userId: o.userId, nama: o.nama, peran: o.peran ?? "crew", tugas: "", kendaraanId: null, kendaraan: null, tersimpan: false }]);
  };
  const ubah = (kunci: string, u: Partial<AnggotaTim>) => setDraf(draf.map((a) => (a.kunci === kunci ? { ...a, ...u } : a)));
  return (
    <div className="flex flex-col gap-3">
      {draf.length ? (
        <ul className="flex flex-col divide-y rounded-[12px] border bg-card">
          {draf.map((a) => (
            <li key={a.kunci} className="flex flex-col gap-2.5 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{a.nama}</span>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Batal tambah ${a.nama}`} onClick={() => setDraf(draf.filter((x) => x.kunci !== a.kunci))}>
                  <X className="size-4" />
                </Button>
              </div>
              <IsianOrang
                nama={a.nama}
                peran={a.peran}
                kendaraanId={a.kendaraanId}
                tugas={a.tugas}
                kendaraan={kendaraan}
                onUbah={(u) => ubah(a.kunci, { ...u, ...(u.kendaraanId !== undefined ? { kendaraan: kendaraan.find((k) => k.nilai === u.kendaraanId)?.label ?? null } : {}) })}
              />
              {bentrok[a.kunci] ? (
                <p className="flex items-start gap-1.5 text-[13px] text-perhatian">
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> {bentrok[a.kunci]}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {draf.length && !kendaraan.length ? (
        <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">
          <Car className="size-3.5" aria-hidden="true" /> Belum ada mobil terdaftar, jadi mobil belum bisa dipilih.
          <a href="/kendaraan" target="_blank" rel="noopener" className="font-medium text-primary underline-offset-2 hover:underline">
            Daftarkan mobil di menu Kendaraan
          </a>
        </p>
      ) : null}
      <PilihOrang
        orang={orang}
        onPilih={tambah}
        onSimpanBaru={bolehBukuOrang ? async (nama) => void bukaHasil(await simpanOrang({ id: "", nama, hp: "", peran: "", catatan: "" })) : undefined}
        placeholder={draf.length ? "Tambah orang lagi: ketik nama…" : "Ketik nama: captain, driver, crew, DW…"}
      />
    </div>
  );
}

/* ---------- Satu anggota tersimpan: lihat, ubah di tempat, hapus ---------- */

function BarisAnggota({ a, kendaraan, ubah }: { a: KloterTampil["anggota"][number]; kendaraan: Kendaraan[]; ubah: boolean }) {
  const { menunggu, jalan } = useAksi();
  const [edit, setEdit] = useState<{ peran: string; kendaraanId: string | null; tugas: string } | null>(null);
  const pic = a.peran === "captain";
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium">{a.nama}</span>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs", pic ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              {pic ? <Crown className="size-3" aria-hidden="true" /> : null}
              {labelPeran(a.peran)}
            </span>
            {a.kendaraan ? (
              <span className="inline-flex items-center gap-1 text-[13px] text-muted-foreground">
                <Car className="size-3.5" aria-hidden="true" /> {a.kendaraan}
              </span>
            ) : null}
            <span className={cn("inline-flex items-center gap-1 text-xs", a.siap ? "text-lunas" : "text-subtle-foreground")}>
              {a.siap ? <Check className="size-3.5" aria-hidden="true" /> : null}
              {a.siap ? "sudah konfirmasi" : "belum konfirmasi"}
            </span>
          </span>
          {a.tugas ? (
            <span className="mt-1 flex items-start gap-1.5 text-[13px] text-muted-foreground">
              <CornerDownRight className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {a.tugas}
            </span>
          ) : null}
        </span>
        {ubah && !a.terkunci && !edit ? (
          <span className="flex shrink-0 items-center">
            <Button variant="ghost" size="icon-sm" aria-label={`Ubah ${a.nama}`} onClick={() => setEdit({ peran: a.peran, kendaraanId: a.kendaraanId ?? null, tugas: a.tugas ?? "" })}>
              <Pencil className="size-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" aria-label={`Hapus ${a.nama}`} disabled={menunggu} onClick={() => jalan(() => hapusAnggota(a.id), `${a.nama} dihapus dari kloter`)}>
              <Trash2 className="size-4" />
            </Button>
          </span>
        ) : null}
      </div>
      {edit ? (
        <div className="mt-3 flex flex-col gap-3 border-t pt-3">
          <IsianOrang nama={a.nama} {...edit} kendaraan={kendaraan} onUbah={(u) => setEdit({ ...edit, ...u })} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" className="rounded-full" onClick={() => setEdit(null)}>
              Batal
            </Button>
            <Button size="sm" className="rounded-full" disabled={menunggu} onClick={() => jalan(() => ubahAnggota(a.id, edit), `${a.nama} diperbarui`, () => setEdit(null))}>
              {menunggu ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
              Simpan
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/* ---------- Kartu satu kloter ---------- */

function KartuKloter({
  k,
  semua,
  idEvent,
  idProgram,
  orang,
  kendaraan,
  hariItu,
  ubah,
  bolehBukuOrang,
}: {
  k: KloterTampil;
  semua: KloterTampil[];
  idEvent: string;
  idProgram?: string;
  orang: Orang[];
  kendaraan: Kendaraan[];
  hariItu: TugasHariItu[];
  ubah: boolean;
  bolehBukuOrang: boolean;
}) {
  const { menunggu, jalan } = useAksi();
  const [draf, setDraf] = useState<AnggotaTim[]>([]);
  const [tanyaHapus, setTanyaHapus] = useState(false);
  const pic = k.anggota.filter((a) => a.peran === "captain");
  const mobil = [...new Set(k.anggota.map((a) => a.kendaraan).filter(Boolean))];
  const siap = k.anggota.filter((a) => a.siap).length;
  const sumberSalin = semua.filter((x) => x.id !== k.id && x.anggota.length);
  const calonPic = k.anggota.filter((a) => !a.terkunci);
  return (
    <article className="rounded-[16px] border bg-card p-4 shadow-[0_1px_2px_rgb(31_42_92/0.04)] sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[1.0625rem] font-semibold text-primary-strong">
            Kloter {k.no} · {tanggalSesiPendek(k.tanggal)}
          </h3>
          <p className="text-sm text-muted-foreground">
            Berangkat <span className="font-mono tabular-nums">{k.jam}</span> dari Julang
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" className="rounded-full" render={<a href={idProgram ? `/ikut-menu-pesta/${idProgram}/surat-jalan?kloter=${k.id}` : `/event/${idEvent}/delivery-order?kloter=${k.id}`} target="_blank" rel="noopener" />}>
            <FileText className="size-4" />
            {idProgram ? "Surat jalan" : "Delivery order"}
          </Button>
          {ubah ? (
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" aria-label={`Hapus kloter ${k.no}`} disabled={menunggu} onClick={() => setTanyaHapus(true)}>
              <Trash2 className="size-4" />
            </Button>
          ) : null}
        </div>
      </header>

      {/* Ringkasan: siapa memimpin, mobil apa, berapa orang — dibaca sebelum detail. */}
      {k.anggota.length ? (
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          <div className="flex items-center gap-1.5">
            <Crown className="size-4 text-primary" aria-hidden="true" />
            <dt className="sr-only">PIC</dt>
            <dd className={pic.length ? "font-medium" : "font-medium text-perhatian"}>{pic.length ? `PIC: ${pic.map((p) => p.nama).join(", ")}` : "Belum ada PIC"}</dd>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Car className="size-4" aria-hidden="true" />
            <dt className="sr-only">Kendaraan</dt>
            <dd>{mobil.length ? mobil.join(", ") : kendaraan.length ? "Mobil belum dipilih" : "Mobil belum terdaftar"}</dd>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <UsersRound className="size-4" aria-hidden="true" />
            <dt className="sr-only">Jumlah orang</dt>
            <dd>
              <span className="font-mono tabular-nums">{k.anggota.length}</span> orang · <span className="font-mono tabular-nums">{siap}</span> sudah konfirmasi
            </dd>
          </div>
        </dl>
      ) : null}

      {k.catatan ? (
        <p className="mt-3 flex gap-2 rounded-xl bg-muted/50 px-3 py-2 text-[13px] whitespace-pre-line text-muted-foreground">
          <StickyNote className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {k.catatan}
        </p>
      ) : null}

      {k.lacak?.length ? (
        <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
          {k.lacak.map((l) => (
            <span key={l.id}>
              {LABEL_STATUS[l.status] ?? l.status} {l.jam}
              {l.oleh ? ` · ${l.oleh}` : ""}
              {l.foto ? (
                <>
                  {" · "}
                  <a href={`/event/foto/${l.id}`} target="_blank" rel="noopener" className="underline underline-offset-2">
                    foto
                  </a>
                </>
              ) : null}
            </span>
          ))}
        </p>
      ) : null}

      {/* Satu ketuk menunjuk PIC — kloter tanpa pemimpin paling sering terlupa. */}
      {ubah && k.anggota.length && !pic.length && calonPic.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-perhatian-halus px-3 py-2.5 text-sm">
          <span className="text-perhatian">Jadikan PIC:</span>
          {calonPic.map((a) => (
            <Button key={a.id} size="sm" variant="outline" className="rounded-full bg-card" disabled={menunggu} onClick={() => jalan(() => ubahAnggota(a.id, { peran: "captain", kendaraanId: a.kendaraanId ?? null, tugas: a.tugas ?? "" }), `${a.nama} jadi PIC kloter ${k.no}`)}>
              <Crown className="size-3.5" /> {a.nama}
            </Button>
          ))}
        </div>
      ) : null}

      {k.anggota.length ? (
        <ul className="mt-4 flex flex-col divide-y">
          {k.anggota.map((a) => (
            <BarisAnggota key={a.id} a={a} kendaraan={kendaraan} ubah={ubah} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Belum ada orang di kloter ini.</p>
      )}

      {ubah ? (
        <div className="mt-4 flex flex-col gap-3 border-t pt-4">
          {/* Tim set-up H-1 & service hari H biasanya sama: salin sekali tekan. */}
          {!k.anggota.length && !draf.length && sumberSalin.length ? (
            <div className="flex flex-wrap gap-1.5">
              {sumberSalin.map((x) => (
                <Button key={x.id} size="sm" variant="outline" className="rounded-full" disabled={menunggu} onClick={() => jalan(() => salinTim(k.id, x.id), (n) => `${n} orang disalin dari kloter ${x.no}`)}>
                  <Copy className="size-4" />
                  Salin tim Kloter {x.no} · {tanggalSesiPendek(x.tanggal)} ({x.anggota.length} orang)
                </Button>
              ))}
            </div>
          ) : null}
          <DrafTim draf={draf} setDraf={setDraf} sudahAda={k.anggota.map((a) => ({ userId: a.userId ?? null, nama: a.nama }))} orang={orang} kendaraan={kendaraan} hariItu={hariItu} idEvent={idEvent} bolehBukuOrang={bolehBukuOrang} />
          {draf.length ? (
            <div className="flex justify-end">
              <Button className="rounded-full" disabled={menunggu} onClick={() => jalan(() => tambahAnggota(k.id, keIsian(draf)), (n) => `${n} orang masuk kloter ${k.no}`, () => setDraf([]))}>
                {menunggu ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" />}
                Simpan {draf.length} orang ke kloter {k.no}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <DialogHapus
        terbuka={tanyaHapus}
        onTerbukaChange={setTanyaHapus}
        judul={`Hapus kloter ${k.no}?`}
        labelTombol="Hapus kloter"
        onHapus={async () => {
          bukaHasil(await hapusKloter(k.id));
          toast.success(`Kloter ${k.no} dihapus`);
        }}
      >
        {k.anggota.length ? `${k.anggota.length} orang di kloter ini ikut dilepas dari tugasnya.` : "Kloter ini belum punya anggota."}
      </DialogHapus>
    </article>
  );
}

/* ---------- Kloter baru: tanggal, jam, catatan, dan timnya sekaligus ---------- */

function KloterBaruIsi({
  idEvent,
  idProgram,
  tanggal,
  tanggalSetup,
  orang,
  kendaraan,
  hariItu,
  bolehBukuOrang,
  pertama,
  onTutup,
}: {
  idEvent: string;
  idProgram?: string;
  tanggal: string[];
  tanggalSetup: string | null;
  orang: Orang[];
  kendaraan: Kendaraan[];
  hariItu: Record<string, TugasHariItu[]>;
  bolehBukuOrang: boolean;
  pertama: boolean;
  onTutup?: () => void;
}) {
  const { menunggu, jalan } = useAksi();
  const { selesai } = useDraf();
  const [tgl, setTgl] = useIsian("tgl", tanggal[0] ?? tanggalSetup ?? "");
  const [jam, setJam] = useIsian("jam", "");
  const [catatan, setCatatan] = useIsian("catatan", "");
  const [draf, setDraf] = useIsian<AnggotaTim[]>("draf", []);
  const pilihanTanggal = [...(tanggalSetup ? [{ nilai: tanggalSetup, label: `${tanggalSesiPendek(tanggalSetup)} · H-1 loading set-up` }] : []), ...tanggal.map((t) => ({ nilai: t, label: tanggalSesiPendek(t) }))];
  const kurang = !tgl ? "Pilih tanggalnya" : !jam ? "Isi jam berangkat" : null;
  return (
    <div className="flex flex-col gap-6 rounded-[16px] bg-primary/[0.04] p-3.5 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[1.0625rem] font-semibold text-primary-strong">{pertama ? "Susun tim berangkat" : "Kloter baru"}</h3>
          <p className="text-sm text-muted-foreground">Jam berangkat dan orangnya diisi di sini, lalu disimpan sekali.</p>
        </div>
        {onTutup ? (
          <Button variant="ghost" size="icon-sm" aria-label="Tutup kloter baru" onClick={onTutup}>
            <X className="size-4" />
          </Button>
        ) : null}
      </div>

      <section className="flex flex-col gap-3">
        <h4 className="text-[0.9375rem] font-semibold text-foreground">Kapan berangkat</h4>
        {pilihanTanggal.length > 1 ? <PilihanChip kecil label="Tanggal kloter" nilai={tgl} onPilih={setTgl} pilihan={pilihanTanggal} /> : null}
        <div className="grid gap-2 sm:grid-cols-[11rem_minmax(0,1fr)]">
          <PilihJam value={jam} onChange={setJam} placeholder="Jam berangkat" aria-label="Jam berangkat" />
          <Textarea
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder={"Catatan perlengkapan (opsional), satu baris per poin. Mis.\nTaplak abu-abu full length + runner putih"}
            aria-label="Catatan kloter"
            rows={2}
            maxLength={1000}
            className="min-h-10 py-2"
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h4 className="text-[0.9375rem] font-semibold text-foreground">Siapa ikut</h4>
        <DrafTim draf={draf} setDraf={setDraf} sudahAda={[]} orang={orang} kendaraan={kendaraan} hariItu={hariItu[tgl] ?? []} idEvent={idEvent} bolehBukuOrang={bolehBukuOrang} />
        {draf.length && !draf.some((a) => a.peran === "captain") ? <p className="text-[13px] text-perhatian">Belum ada yang jadi Captain (PIC) — pilih satu supaya tim tahu siapa yang memimpin.</p> : null}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-primary/10 pt-4">
        {kurang ? <span className="text-sm text-muted-foreground">{kurang}</span> : null}
        <Button
          className="rounded-full"
          disabled={menunggu || Boolean(kurang)}
          onClick={() =>
            jalan(
              () => tambahKloter(idEvent, { tanggal: tgl, jam, catatan, anggota: keIsian(draf) }, idProgram),
              (n) => (n ? `Kloter tersimpan dengan ${n} orang` : "Kloter tersimpan — tambahkan orangnya di kartu kloter"),
              () => {
                selesai();
                setJam("");
                setCatatan("");
                setDraf([]);
                onTutup?.();
              },
            )
          }
        >
          {menunggu ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" />}
          {draf.length ? `Simpan kloter + ${draf.length} orang` : "Simpan kloter"}
        </Button>
      </div>
    </div>
  );
}

export function PenugasanEvent({
  idEvent,
  idProgram,
  tanggal,
  tanggalSetup = null,
  kloter,
  orang,
  kendaraan,
  hariItu = {},
  bolehBukuOrang = false,
  ubah,
}: {
  idEvent: string;
  /** Kloter antar Ikut Menu Pesta (D-117): kloter baru ditandai milik program, surat jalan per pesanan. */
  idProgram?: string;
  tanggal: string[];
  /** H-1 acara set-up & service: kloter loading set-up (docs/25 #4). */
  tanggalSetup?: string | null;
  kloter: KloterTampil[];
  /** Buku Orang (docs/28 M2): staf ber-akun + orang tanpa akun. */
  orang: Orang[];
  kendaraan: Kendaraan[];
  /** Penugasan lain per tanggal — cek bentrok saat memilih orang. */
  hariItu?: Record<string, TugasHariItu[]>;
  /** Nama baru boleh disimpan ke Buku Orang (izin Pesan Grup). */
  bolehBukuOrang?: boolean;
  ubah: boolean;
}) {
  const [buka, setBuka] = useState(false);
  useEffect(() => {
    // Kloter baru yang belum disimpan (D-288): panelnya langsung terbuka lagi sesudah refresh.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (penunjukDraf(kunciKloter(idEvent, idProgram))) setBuka(true);
  }, [idEvent, idProgram]);
  return (
    <div className="flex flex-col gap-4">
      {kloter.map((k) => (
        <KartuKloter key={k.id} k={k} semua={kloter} idEvent={idEvent} idProgram={idProgram} orang={orang} kendaraan={kendaraan} hariItu={hariItu[k.tanggal] ?? []} ubah={ubah} bolehBukuOrang={bolehBukuOrang} />
      ))}
      {!ubah ? (
        kloter.length ? null : <p className="text-sm text-muted-foreground">Belum ada kloter.</p>
      ) : !kloter.length || buka ? (
        <KloterBaru
          idEvent={idEvent}
          idProgram={idProgram}
          tanggal={tanggal}
          tanggalSetup={tanggalSetup}
          orang={orang}
          kendaraan={kendaraan}
          hariItu={hariItu}
          bolehBukuOrang={bolehBukuOrang}
          pertama={!kloter.length}
          onTutup={kloter.length ? () => setBuka(false) : undefined}
        />
      ) : (
        <Button variant="outline" className="self-start rounded-full" onClick={() => setBuka(true)}>
          <Plus className="size-4" />
          Kloter baru
        </Button>
      )}
    </div>
  );
}

const KloterBaru = denganDraf(KloterBaruIsi, (p) => ({ kunci: kunciKloter(p.idEvent, p.idProgram), kata: "kloter" }));
