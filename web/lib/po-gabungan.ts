import { pisahSesi } from "@/lib/dapur-layar";
import { namaIsiBersih } from "@/lib/hitung/urutan-isi";

/* ==========================================================================
   PO TO KITCHEN GABUNGAN (docs/28 M4) — total masak bersama satu tanggal dari
   pesanan layar dapur (lib/pesanan-dapur, tanpa harga). Murni.
   ========================================================================== */

type ItemPesanan = { nama: string; jumlah: string | null; isi: string[]; ket?: Record<string, string> };

/** "65 BOX" → 65 box; "2 × 50 PAX" → 100 pax; "1.693 BOX · 200 pax" → 1693 box. Tanpa angka → null. */
export function angkaJumlah(teks: string): { n: number; satuan: string } | null {
  const m = /^\s*([\d.,]+)(?:\s*[×x]\s*([\d.,]+))?\s*([^\s·]*)/i.exec(teks);
  if (!m) return null;
  const angka = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
  const n = angka(m[1]) * (m[2] ? angka(m[2]) : 1);
  return Number.isFinite(n) && n > 0 ? { n, satuan: m[3].toLowerCase() } : null;
}

/**
 * Total per menu/isi dari semua pesanan: isi paket mengikuti jumlah induknya, kecuali isi yang jumlahnya diketik
 * sendiri ("13 box" dari 26) — itu sudah total. Baris tanpa isi dihitung dengan namanya (tanpa label sesi).
 * Dikelompokkan per nama + satuan; terbanyak dulu.
 */
export function totalMasak(pesanan: { items: ItemPesanan[] }[]): { nama: string; n: number; satuan: string }[] {
  const total = new Map<string, { nama: string; n: number; satuan: string }>();
  const tambah = (nama: string, j: { n: number; satuan: string }) => {
    const kunci = `${nama.toLowerCase()}|${j.satuan}`;
    const ada = total.get(kunci);
    if (ada) ada.n += j.n;
    else total.set(kunci, { nama, ...j });
  };
  for (const p of pesanan)
    for (const it of p.items) {
      const induk = it.jumlah ? angkaJumlah(it.jumlah) : null;
      if (!induk) continue;
      if (!it.isi.length) tambah(pisahSesi(it.nama).nama, induk);
      for (const isi of it.isi) {
        const nama = namaIsiBersih(isi);
        if (nama) tambah(nama, (it.ket?.[isi] && angkaJumlah(it.ket[isi])) || induk);
      }
    }
  return [...total.values()].sort((a, b) => b.n - a.n || a.nama.localeCompare(b.nama));
}
