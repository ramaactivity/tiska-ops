/**
 * Pesan galat server action yang sampai ke pengguna.
 *
 * Di produksi Next/React MENYEMBUNYIKAN pesan Error yang dilempar server action — browser hanya menerima
 * "Minified React error #441" (terbukti di tiska-ops.vercel.app, 21 Des 2026). Jadi galat yang memang untuk
 * pengguna ("Nama template belum diisi.") dikembalikan sebagai nilai. Galat Prisma / redirect / tak terduga
 * tetap dilempar (pesannya disembunyikan, tidak membocorkan isi database).
 */
export type HasilAksi<T> = { ok: true; nilai: T } | { ok: false; pesan: string };

export async function jagaAksi<T>(kerja: () => Promise<T>): Promise<HasilAksi<T>> {
  try {
    return { ok: true, nilai: await kerja() };
  } catch (e) {
    if (e instanceof Error && !e.name.startsWith("Prisma") && !("digest" in e)) return { ok: false, pesan: e.message };
    throw e;
  }
}

/** Sisi browser: ambil nilainya, atau lempar Error berpesan untuk try/catch + toast yang sudah ada. */
export function bukaHasil<T>(h: HasilAksi<T>): T {
  if (!h.ok) throw new Error(h.pesan);
  return h.nilai;
}
