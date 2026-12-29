/**
 * Draft otomatis form panjang (D-287). Isian ditulis ke penyimpanan browser di SETIAP perubahan, jadi refresh, tombol
 * kembali, browser tertutup, internet putus, atau aplikasi diperbarui tidak menghilangkannya. Dihapus hanya setelah
 * server memastikan dokumennya tersimpan, dibuang sendiri oleh pengguna, atau berumur > 30 hari.
 *
 * ponytail: tersimpan di perangkat ini saja; pindah perangkat butuh salinan di server (pola message_drafts, D-270).
 */
export type Draf<T = unknown> = {
  id: string;
  /** Kelompok dokumen: "penawaran" | "tagihan". */
  jenis: string;
  /** Alamat form tempat draft dilanjutkan, termasuk ?salin= / ?penawaran=. */
  alamat: string;
  judul: string;
  ringkas: string;
  waktu: number;
  /** Keadaan form sebelum diubah — untuk tahu dokumen di server sudah berubah sejak draft dibuat. */
  patokan: string;
  isi: T;
};

const AWALAN = "tiska-draf:";
const PENUNJUK = "tiska-draf-tab:";
const UMUR_MAKS = 30 * 24 * 60 * 60 * 1000;
const kunci = (pemakai: string, id: string) => `${AWALAN}${pemakai}:${id}`;

/** false = browser menolak menyimpan (penuh / dimatikan) → pengguna wajib diberi tahu. */
export function simpanDraf(pemakai: string, d: Draf): boolean {
  try {
    localStorage.setItem(kunci(pemakai, d.id), JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

export function hapusDraf(pemakai: string, id: string) {
  try {
    localStorage.removeItem(kunci(pemakai, id));
  } catch {
    // Penyimpanan ditutup: tidak ada draft untuk dihapus.
  }
}

/** Draft milik akun ini, terbaru dulu. Yang rusak dilewati (tidak dihapus), yang kedaluwarsa dibersihkan. */
export function daftarDraf<T>(pemakai: string, jenis: string): Draf<T>[] {
  const hasil: Draf<T>[] = [];
  try {
    const nama = Object.keys(localStorage).filter((k) => k.startsWith(kunci(pemakai, "")));
    for (const k of nama) {
      try {
        const d = JSON.parse(localStorage.getItem(k) ?? "") as Draf<T>;
        if (Date.now() - d.waktu > UMUR_MAKS) localStorage.removeItem(k);
        else if (d.jenis === jenis && d.isi) hasil.push(d);
      } catch {
        // Satu draft rusak tidak boleh menyembunyikan draft lain.
      }
    }
  } catch {
    return [];
  }
  return hasil.sort((a, b) => b.waktu - a.waktu);
}

/* Penunjuk per tab: draft mana yang sedang dikerjakan di alamat ini. Refresh/kembali di tab yang sama → langsung terisi lagi;
   membuka form baru di tab lain → ditawarkan, tidak diisikan diam-diam. */
export function penunjukDraf(alamat: string): string | null {
  try {
    return sessionStorage.getItem(PENUNJUK + alamat);
  } catch {
    return null;
  }
}
export function aturPenunjuk(alamat: string, id: string | null) {
  try {
    if (id) sessionStorage.setItem(PENUNJUK + alamat, id);
    else sessionStorage.removeItem(PENUNJUK + alamat);
  } catch {
    // Tanpa penunjuk, draft tetap muncul di daftar "belum disimpan".
  }
}

/** "hari ini 11.25", "kemarin 16.02", "27 Des 09.10" — jam WIB. */
export function waktuDraf(waktu: number, sekarang = Date.now()): string {
  const z = { timeZone: "Asia/Jakarta" } as const;
  const hari = (t: number) => new Date(t).toLocaleDateString("en-CA", z);
  const jam = new Date(waktu).toLocaleTimeString("id-ID", { ...z, hour: "2-digit", minute: "2-digit" });
  if (hari(waktu) === hari(sekarang)) return `hari ini ${jam}`;
  if (hari(waktu) === hari(sekarang - 86_400_000)) return `kemarin ${jam}`;
  return `${new Date(waktu).toLocaleDateString("id-ID", { ...z, day: "numeric", month: "short" })} ${jam}`;
}

export type SebabGagal = "tersimpan" | "aplikasi-baru" | "koneksi" | "lain";

/**
 * Aksi simpan yang melempar galat: kenapa? "tersimpan" = server mengalihkan ke dokumen jadinya (?tersimpan=1) — satu-satunya
 * keadaan draft boleh dihapus.
 */
export function sebabGagal(galat: unknown, daring = true): SebabGagal {
  const g = galat as { name?: string; digest?: unknown } | null;
  if (typeof g?.digest === "string" && g.digest.startsWith("NEXT_REDIRECT") && g.digest.includes("tersimpan=1")) return "tersimpan";
  if (g?.name === "UnrecognizedActionError") return "aplikasi-baru";
  if (!daring || galat instanceof TypeError) return "koneksi";
  return "lain";
}
