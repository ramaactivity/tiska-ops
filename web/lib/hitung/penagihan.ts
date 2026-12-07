/* ==========================================================================
   PENAGIHAN — kelompok "langkah berikutnya" Kartu Piutang (D-060). Murni.

   tagih     : ada invoice lewat jatuh tempo dan belum ada kabar
   menunggu  : lewat jatuh tempo tetapi sudah dihubungi ≤3 hari lalu, atau
               ada janji bayar yang tanggalnya belum lewat
   segera    : belum lewat, jatuh tempo terdekat ≤7 hari lagi
   belum     : jatuh tempo lebih dari 7 hari lagi
   ========================================================================== */

export type KelompokTagih = "tagih" | "menunggu" | "segera" | "belum";

export const URUTAN_TAGIH: KelompokTagih[] = ["tagih", "menunggu", "segera", "belum"];
export const LABEL_TAGIH: Record<KelompokTagih, { judul: string; ket: string }> = {
  tagih: { judul: "Tagih sekarang", ket: "Lewat jatuh tempo dan belum ada kabar." },
  menunggu: { judul: "Menunggu jawaban", ket: "Sudah dihubungi atau sudah janji bayar." },
  segera: { judul: "Segera jatuh tempo", ket: "Jatuh tempo dalam 7 hari ke depan." },
  belum: { judul: "Belum perlu ditagih", ket: "Jatuh tempo lebih dari 7 hari lagi." },
};

/** Selisih hari kalender antara dua tanggal "YYYY-MM-DD" (ke − dari). */
export const selisihHari = (dari: string, ke: string) => Math.round((Date.parse(`${ke}T00:00:00Z`) - Date.parse(`${dari}T00:00:00Z`)) / 86_400_000);

export function kelompokTagih(
  m: { tempo: string[]; kontakTerakhir: string | null; janji: string | null },
  hariIni: string,
): { kelompok: KelompokTagih; terlambat: number; menujuTempo: number } {
  const terlambat = Math.max(0, ...m.tempo.map((t) => selisihHari(t, hariIni)));
  const menujuTempo = Math.min(...m.tempo.map((t) => selisihHari(hariIni, t)).filter((x) => x >= 0), Infinity);
  if (terlambat > 0) {
    const baruDihubungi = m.kontakTerakhir !== null && selisihHari(m.kontakTerakhir, hariIni) <= 3;
    const janjiAktif = m.janji !== null && m.janji >= hariIni;
    return { kelompok: baruDihubungi || janjiAktif ? "menunggu" : "tagih", terlambat, menujuTempo };
  }
  return { kelompok: menujuTempo <= 7 ? "segera" : "belum", terlambat, menujuTempo };
}

// Ejaan baku rupiah di pesan klien: "Rp4.380.000" (tanpa spasi), tanggal dengan nama hari (audit I11).
const rp = (v: string | number) => `Rp${Math.round(Number(v)).toLocaleString("id-ID")}`;
const tgl = (t: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${t}T00:00:00Z`));

/** Jam sekarang menurut WIB (0–23). */
const jamWib = () => Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(new Date()));

/**
 * Draf pengingat WA — gaya admin Tiska (CLAUDE.md): pendek, sopan, tanpa basa-basi. Admin tetap bisa mengubahnya.
 * Salam mengikuti jam WIB; klien korporat (perusahaan/organisasi/instansi) disapa "Bapak/Ibu", bukan "Kak".
 */
export function pesanPengingat(
  invoice: { nomor: string; sisa: string; tempo: string; acara?: string | null }[],
  { korporat = false, jam = jamWib(), rekening = null }: { korporat?: boolean; jam?: number; rekening?: string | null } = {},
): string {
  if (!invoice.length) return "";
  const salam = jam < 11 ? "pagi" : jam < 15 ? "siang" : jam < 18 ? "sore" : "malam";
  const sapa = korporat ? "Bapak/Ibu" : "Kak";
  const total = invoice.reduce((s, i) => s + Number(i.sisa), 0);
  // Nama acara membantu klien mengenali tagihannya tanpa membuka arsip (audit I11).
  const untuk = (i: (typeof invoice)[number]) => (i.acara?.trim() ? ` untuk ${i.acara.trim()}` : "");
  const rincian =
    invoice.length === 1
      ? `invoice ${invoice[0].nomor}${untuk(invoice[0])} sebesar ${rp(invoice[0].sisa)} (jatuh tempo ${tgl(invoice[0].tempo)})`
      : `${invoice.length} invoice dengan total ${rp(total)}:\n${invoice.map((i) => `- ${i.nomor}${untuk(i)}: ${rp(i.sisa)} (jatuh tempo ${tgl(i.tempo)})`).join("\n")}`;
  const bayarKe = rekening ? `\n\nPembayaran bisa ditransfer ke ${rekening}.` : "";
  const penutup = korporat ? "Mohon informasi jadwal pembayarannya, Bapak/Ibu." : "Mohon info jadwal pembayarannya ya, Kak.";
  return `Selamat ${salam} ${sapa}, kami dari Tiska Catering mau mengingatkan ${rincian}.${bayarKe}\n\n${penutup} Terima kasih.`;
}

/** Nomor HP Indonesia → format wa.me (62…); null bila tidak terbaca. */
export function nomorWa(hp: string | null): string | null {
  const angka = (hp ?? "").replace(/\D/g, "");
  if (angka.length < 9) return null;
  return angka.startsWith("62") ? angka : angka.startsWith("0") ? `62${angka.slice(1)}` : `62${angka}`;
}

/** Satu nomor → angka lokal berawalan 0 ("081234567890"); "+62 812…" dan "812…" ikut dikenali. */
export function angkaHp(hp: string): string {
  const a = hp.replace(/\D/g, "");
  return a.startsWith("62") ? `0${a.slice(2)}` : a.startsWith("8") ? `0${a}` : a;
}

/**
 * Isian telepon customer → satu format tercetak "0812-3456-7890" (Miller: angka
 * berkelompok 4). Beberapa nomor dipisah "/", ",", ";" atau "atau" → digabung
 * " / ". Bagian yang bukan nomor HP (< 9 angka, mis. "ext 12") dibiarkan.
 */
export function rapikanNomorHp(teks: string | null): string | null {
  const bagian = (teks ?? "")
    .split(/\s*(?:[/,;]|\batau\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!bagian.length) return null;
  return bagian
    .map((s) => {
      const a = angkaHp(s);
      // Nomor luar negeri (+44 …) dan yang bukan nomor Indonesia berawalan 0 dibiarkan apa adanya.
      if (a.length < 9 || a.length > 14 || !a.startsWith("0") || /^\+(?!62)/.test(s) || /[a-z]/i.test(s.replace(/^\+/, ""))) return s;
      // 4 angka awal, lalu sisa 6 → 3-3 (0816-703-880), 7 → 4-3, 8 → 4-4, lebih → 4-sisanya.
      const sisa = a.slice(4);
      const potong = sisa.length <= 6 ? 3 : 4;
      return [a.slice(0, 4), sisa.slice(0, potong), sisa.slice(potong)].filter(Boolean).join("-");
    })
    .join(" / ");
}

/**
 * Rekening perusahaan sebagai pilihan Bank/kas di payment (audit P3): "BCA (Bank Central Asia)" + "123-456-7890"
 * → "BCA 1234567890" — ejaan yang paling banyak dipakai di data lama, supaya rekap per rekening tidak pecah.
 */
export function labelRekening(bank: string | null | undefined, nomor: string | null | undefined): string | null {
  const angka = (nomor ?? "").replace(/\D/g, "");
  if (!angka) return null;
  const nama = (bank ?? "").replace(/\s*\(.*$/, "").trim();
  return nama ? `${nama} ${angka}` : angka;
}

/** Rekening untuk draf WA: "BCA 1234567890 a.n. PT …"; null bila nomornya belum diisi. */
export function teksRekening(bank: string | null | undefined, nomor: string | null | undefined, pemilik: string | null | undefined): string | null {
  const l = labelRekening(bank, nomor);
  return l ? `${l}${pemilik?.trim() ? ` a.n. ${pemilik.trim()}` : ""}` : null;
}

/**
 * Jenis setoran untuk teks otomatis kwitansi (audit P11): DP, Pembayaran ke-n, Pelunasan — atau "Pembayaran" bila
 * invoice lunas sekali bayar. `urutan` = semua payment invoice itu (tanggal "YYYY-MM-DD" + id).
 */
export function jenisSetoran(urutan: { id: string; tanggal: string }[], idIni: string, lunas: boolean): string {
  const s = [...urutan].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || Number(a.id) - Number(b.id));
  const i = s.findIndex((x) => x.id === idIni);
  if (i < 0) return "Pembayaran";
  if (lunas && i === s.length - 1) return s.length === 1 ? "Pembayaran" : "Pelunasan";
  return i === 0 ? "DP" : `Pembayaran ke-${i + 1}`;
}
