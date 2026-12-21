"use client";

import { useMemo } from "react";
import { toast } from "sonner";

import { PilihCari } from "@/components/pilih-cari";
import type { Orang } from "@/lib/buku-orang";

export type OrangDipilih = { kunci: string; userId: string | null; nama: string; peran: string | null };

/**
 * Pemilih nama dari Buku Orang (docs/28 M2): pilih dari daftar (staf + orang tanpa akun), atau ketik nama baru —
 * langsung dipakai, dan bila `onSimpanBaru` ada, toast menawarkan "Simpan ke Buku Orang".
 */
export function PilihOrang({
  orang,
  onPilih,
  onSimpanBaru,
  placeholder = "Ketik nama…",
  autoFocus,
  id,
}: {
  orang: Orang[];
  onPilih: (o: OrangDipilih) => void;
  onSimpanBaru?: (nama: string) => Promise<void>;
  placeholder?: string;
  autoFocus?: boolean;
  id?: string;
}) {
  const pilihan = useMemo(() => orang.map((o) => ({ id: o.kunci, label: o.nama, sub: o.ket ?? undefined })), [orang]);
  return (
    <PilihCari
      id={id}
      autoFocus={autoFocus}
      placeholder={placeholder}
      pilihan={pilihan}
      onPilih={(p) => {
        const o = orang.find((x) => x.kunci === p.id);
        if (o) onPilih({ kunci: o.kunci, userId: o.userId, nama: o.nama, peran: o.peran });
      }}
      teksBaru={onSimpanBaru ? "Langsung dipakai; bisa disimpan ke Buku Orang" : "Ditulis sendiri, tidak masuk daftar"}
      onTulisBaru={(teks) => {
        const nama = teks.replace(/\s+/g, " ").trim();
        onPilih({ kunci: `n:${nama.toLowerCase()}`, userId: null, nama, peran: null });
        if (onSimpanBaru)
          toast(`"${nama}" dipakai.`, {
            description: "Belum ada di Buku Orang — simpan supaya lain kali tinggal pilih.",
            duration: 9000,
            action: {
              label: "Simpan ke Buku Orang",
              onClick: () =>
                onSimpanBaru(nama).then(
                  () => toast.success(`"${nama}" masuk Buku Orang.`),
                  (e: unknown) => toast.error(e instanceof Error ? e.message : "Gagal menyimpan."),
                ),
            },
          });
      }}
    />
  );
}
