"use client";

import { type ComponentProps, useEffect, useRef, useState } from "react";

import { useIsian } from "@/components/draf-form";
import { Input } from "@/components/ui/input";
import { ketikRupiah, singkatanRupiah, tampilRupiah } from "@/lib/uang";
import { cn } from "@/lib/utils";

type Props = Omit<ComponentProps<typeof Input>, "value" | "defaultValue" | "onChange" | "type" | "inputMode"> & {
  /** Teks tersimpan ("1.500.000" atau "1500000"). */
  value: string;
  /** Menerima teks rapi "1.500.000" — dibaca server lewat `uraikanRupiah`. */
  onChange: (teks: string) => void;
  /** Boleh minus (potongan / diskon). */
  bolehMinus?: boolean;
};

/**
 * Isian rupiah seragam (Rama, 18 Nov 2026): "Rp" di depan, titik ribuan muncul sendiri saat mengetik, dan kursor
 * tetap di tempatnya walau angka di tengah diubah (isian lama melompatkan kursor ke ujung). Singkatan chat "85rb",
 * "85k", "2jt" langsung jadi angka utuh (`singkatanRupiah`).
 */
export function IsianRupiah({ value, onChange, bolehMinus = false, className, ...props }: Props) {
  return (
    <div className="relative min-w-0">
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
        Rp
      </span>
      <Input
        {...props}
        inputMode="numeric"
        autoComplete="off"
        value={tampilRupiah(value, bolehMinus)}
        onChange={(e) => {
          const el = e.target;
          // Titik ribuan disusun ulang langsung di kotak, lalu kursor diletakkan lagi setelah angka ke-n yang sama.
          // Dikerjakan seketika (bukan menunggu gambar ulang) supaya tombol hapus yang ditekan cepat tetap tepat;
          // React tidak menimpa isian karena nilainya sudah sama.
          let n = (el.value.slice(0, el.selectionStart ?? el.value.length).match(/[\d-]/g) ?? []).length;
          const baru = ketikRupiah(el.value, bolehMinus);
          el.value = baru;
          let i = 0;
          // Singkatan chat ("85rb" → 85.000) menambah angka: kursor ke ujung, bukan setelah "85".
          if (singkatanRupiah(el.value) !== null) i = baru.length;
          else while (i < baru.length && n > 0) if (/[\d-]/.test(baru[i++])) n--;
          el.setSelectionRange(i, i);
          onChange(baru);
        }}
        className={cn("angka pl-9 tabular-nums", className)}
      />
    </div>
  );
}

/**
 * Untuk form biasa (dikirim lewat FormData): menyimpan ketikannya sendiri dan terkirim lewat `name` sebagai
 * "1.500.000" (server membaca dengan `uraikanRupiah`). Ikut kembali ke nilai awal saat form di-reset — React 19
 * mengosongkan form sesudah aksi berhasil, perilaku itu tetap sama.
 */
export function IsianRupiahForm({ nilaiAwal = "", ...props }: Omit<Props, "value" | "onChange"> & { nilaiAwal?: string }) {
  const [nilai, setNilai, tetapkan] = useIsian(props.name, nilaiAwal);
  // Nilai awal berubah (halaman dimuat ulang sesudah simpan) → tampilkan yang baru, bukan ketikan lama.
  const [awal, setAwal] = useState(nilaiAwal);
  if (awal !== nilaiAwal) {
    setAwal(nilaiAwal);
    tetapkan(nilaiAwal);
  }
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const kembali = () => setNilai(nilaiAwal);
    form.addEventListener("reset", kembali);
    return () => form.removeEventListener("reset", kembali);
  }, [nilaiAwal, setNilai]);
  return <IsianRupiah {...props} ref={ref} value={nilai} onChange={setNilai} />;
}

