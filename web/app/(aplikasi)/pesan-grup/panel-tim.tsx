"use client";

import { BookUser, LoaderCircle, Save, TriangleAlert, UsersRound, X } from "lucide-react";
import Link from "@/components/ui/intent-link";

import { PilihanChip } from "@/components/pilihan-chip";
import { PilihJam } from "@/components/pilih-jam";
import { type OrangDipilih, PilihOrang } from "@/components/pilih-orang";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AnggotaTim, Orang } from "@/lib/buku-orang";
import { PERAN_TUGAS } from "@/lib/hitung/penugasan";

const PERAN = Object.entries(PERAN_TUGAS).map(([nilai, label]) => ({ nilai, label }));

export type SimpanTim = {
  kloter: { id: string; no: number; jam: string }[];
  /** Peran pengguna boleh mengubah event. */
  boleh: boolean;
  idKloter: string;
  onKloter: (id: string) => void;
  jam: string;
  onJam: (jam: string) => void;
  onSimpan: () => void;
  menyimpan: boolean;
};

/** Daftar orang untuk {tim}: pilih dari Buku Orang, beri peran & tugas, lalu (bila ada order) simpan ke event. */
export function PanelTim({
  orang,
  kendaraan,
  anggota,
  bentrok,
  onTambah,
  onUbah,
  onHapus,
  onSimpanBaru,
  simpan,
}: {
  orang: Orang[];
  kendaraan: { nilai: string; label: string }[];
  anggota: AnggotaTim[];
  bentrok: Record<string, string>;
  onTambah: (o: OrangDipilih) => void;
  onUbah: (kunci: string, ubah: Partial<AnggotaTim>) => void;
  onHapus: (kunci: string) => void;
  onSimpanBaru: (nama: string) => Promise<void>;
  /** null = tanpa order: tim hanya masuk pesan. */
  simpan: SimpanTim | null;
}) {
  const baru = anggota.filter((a) => !a.tersimpan);
  return (
    <div className="flex flex-col gap-3 rounded-[14px] border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <UsersRound className="size-4 text-primary" /> Tim / orang di pesan
        </p>
        <Link href="/pesan-grup/orang" className="flex items-center gap-1.5 text-sm text-primary underline-offset-2 hover:underline">
          <BookUser className="size-4" /> Buku Orang
        </Link>
      </div>

      {anggota.length ? (
        <ul className="flex flex-col gap-2">
          {anggota.map((a) => (
            <li key={a.kunci} className="flex flex-col gap-2 rounded-[12px] border bg-card p-3">
              <div className="flex items-start gap-2">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{a.nama}</span>
                  {a.tersimpan ? (
                    <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                      di event · {[PERAN_TUGAS[a.peran as keyof typeof PERAN_TUGAS], a.kendaraan, a.tugas].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </span>
                {!a.tersimpan ? (
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={`Hapus ${a.nama}`} onClick={() => onHapus(a.kunci)}>
                    <X className="size-4" />
                  </Button>
                ) : null}
              </div>
              {!a.tersimpan ? (
                <>
                  <PilihanChip besar label={`Peran ${a.nama}`} nilai={a.peran ?? ""} onPilih={(v) => onUbah(a.kunci, { peran: v === a.peran ? null : v })} pilihan={PERAN} />
                  {a.peran === "driver" && kendaraan.length ? (
                    <PilihanChip
                      besar
                      label={`Kendaraan ${a.nama}`}
                      nilai={a.kendaraanId ?? ""}
                      onPilih={(v) => onUbah(a.kunci, v === a.kendaraanId ? { kendaraanId: null, kendaraan: null } : { kendaraanId: v, kendaraan: kendaraan.find((k) => k.nilai === v)?.label ?? null })}
                      pilihan={kendaraan}
                    />
                  ) : null}
                  <Input value={a.tugas} onChange={(e) => onUbah(a.kunci, { tugas: e.target.value })} maxLength={255} placeholder="Tugas (opsional), mis. beli es batu 10 bal di Pasar Bogor" aria-label={`Tugas ${a.nama}`} />
                </>
              ) : null}
              {bentrok[a.kunci] ? (
                <p className="flex items-start gap-1.5 text-[13px] text-perhatian">
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> {bentrok[a.kunci]}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada orang. Pilih dari Buku Orang atau ketik nama baru.</p>
      )}

      <PilihOrang orang={orang} onPilih={onTambah} onSimpanBaru={onSimpanBaru} placeholder="Tambah orang: ketik nama…" />

      {simpan && baru.length ? (
        simpan.boleh ? (
          <div className="flex flex-col gap-2 border-t pt-3">
            {simpan.kloter.length > 1 ? (
              <PilihanChip kecil label="Masuk kloter" nilai={simpan.idKloter} onPilih={simpan.onKloter} pilihan={simpan.kloter.map((k) => ({ nilai: k.id, label: `Kloter ${k.no} · ${k.jam}` }))} />
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              {!simpan.kloter.length ? <PilihJam value={simpan.jam} onChange={simpan.onJam} placeholder="Jam berangkat" aria-label="Jam berangkat" className="w-40" /> : null}
              <Button type="button" variant="outline" className="rounded-full" disabled={simpan.menyimpan || (!simpan.kloter.length && !simpan.jam)} onClick={simpan.onSimpan}>
                {simpan.menyimpan ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
                Simpan {baru.length} orang ke tim event
              </Button>
            </div>
            <p className="text-[13px] text-muted-foreground">
              {simpan.kloter.length ? "" : "Order ini belum punya kloter di tanggal ini — isi jam berangkat, kloter dibuat otomatis. "}
              Tersimpan di tab Tim event: dipakai absen, honor, dan halaman Tim di HP kru. Peran kosong dicatat sebagai Crew.
            </p>
          </div>
        ) : (
          <p className="border-t pt-3 text-[13px] text-muted-foreground">Peran Anda tidak bisa mengubah event — tim hanya masuk pesan.</p>
        )
      ) : null}
    </div>
  );
}
