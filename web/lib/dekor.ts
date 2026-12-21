/* ==========================================================================
   DEKOR & PERLENGKAPAN EVENT (docs/29, D-276) — fungsi murni, tanpa DB.

   Pola dari PO Mbak Ari ke Melati Florist (11 & 17 Des 2026): dekor disusun
   per AREA (Area VIP, Area Reg. Buffet, Stall/ Gubukan & Dessert), tiap baris
   jumlah set × harga; satu PO bisa memuat beberapa event dengan tanggal ambil
   yang sama. Harga vendor = biaya Tiska → hanya untuk bolehLihatBiaya; teks
   untuk tim (pesan Loading) tidak pernah memuat harga.
   ========================================================================== */

export const AREA_DEKOR = ["Area VIP", "Area Reg. Buffet", "Stall/ Gubukan & Dessert", "Meja tamu", "Panggung", "Pintu masuk", "Lainnya"] as const;

export const SUMBER_DEKOR = { vendor: "Vendor", milik: "Milik Tiska", beli: "Beli putus" } as const;
export type SumberDekor = keyof typeof SUMBER_DEKOR;


export type BarisDekor = {
  area: string;
  nama: string;
  qty: number;
  satuan: string;
  sumber: SumberDekor;
  /** Harga satuan dari vendor; null = belum ada / disembunyikan. */
  biaya: number | null;
  catatan: string;
};

/* ---------- Saran dari isi pesanan ---------- */

type ItemPesanan = { nama: string; qty: number; satuan: string | null; isi: string | null };

const BUFFET = /buffet|meal arrangement|prasmanan/i;
const KEPALA_STALL = /stall|gubukan/i;
// Baris yang menutup daftar stall: total/bonus, makan kru/vendor, box/tampah, atau buffet berikutnya.
const TUTUP_STALL = /total|bonus|crew|kru|vendor|\bbox\b|buffet|meal arrangement/i;
const DESSERT = /dessert|pudding|puding|\bkue\b|cake|pastry/i;

/**
 * Dekor standar dari isi pesanan (ponytail: tebakan teks, bukan data terstruktur — jumlah stall = baris di bawah
 * judul "STALL/GUBUKAN" sampai baris total/bonus/kru; meja VIP = pax VIP ÷ 10). Hasilnya usulan yang dicek orang,
 * tidak tersimpan sendiri. Nama barang = nama di daftar harga Melati Florist supaya harganya ikut.
 */
/** Alat Tiska yang dipakai saran perlengkapan (dicari per pola nama di halaman Peralatan). */
export type AlatSaran = { id: string; nama: string; satuan: string };
export type SaranDekor = Omit<BarisDekor, "biaya"> & { idAlat?: string };

export function saranDekor(
  items: ItemPesanan[],
  alat: { meja?: AlatSaran; kursi?: AlatSaran; napkin?: AlatSaran; stall?: AlatSaran } = {},
): SaranDekor[] {
  const teks = (i: ItemPesanan) => `${i.nama}\n${i.isi ?? ""}`;
  let stall = 0;
  let diStall = false;
  for (const i of items) {
    if (KEPALA_STALL.test(i.nama) && i.qty <= 1) {
      diStall = true;
      continue;
    }
    if (diStall && (TUTUP_STALL.test(i.nama) || /box|tampah/i.test(i.satuan ?? ""))) diStall = false;
    if (diStall) stall++;
  }
  const vip = items.some((i) => /\bVIP\b/.test(teks(i)));
  const paxVip = Number(items.map(teks).join("\n").match(/VIP\s*[=:]\s*(\d+)/i)?.[1] ?? 0);
  const buffet = items.some((i) => BUFFET.test(i.nama));
  const dessert = items.some((i) => DESSERT.test(teks(i)));

  const baris = (area: string, nama: string, qty: number, catatan = ""): SaranDekor => ({ area, nama, qty, satuan: "set", sumber: "vendor", catatan });
  // Perlengkapan milik Tiska (M2): meja RT + kursi + napkin untuk tamu VIP, satu set meja per stall.
  const milik = (area: string, a: AlatSaran | undefined, qty: number, catatan = ""): SaranDekor[] =>
    a && qty > 0 ? [{ area, nama: a.nama, qty, satuan: a.satuan, sumber: "milik", catatan, idAlat: a.id }] : [];
  const mejaVip = paxVip ? Math.ceil(paxVip / 10) : 1;
  return [
    ...(vip ? [baris("Area VIP", "Centerpiece Rangkaian Bunga VIP Buffet", 1)] : []),
    ...(vip ? [baris("Area VIP", "Centerpiece Bunga Round Table RT 120", paxVip ? Math.ceil(paxVip / 10) : 1, paxVip ? "" : "cek jumlah meja")] : []),
    ...(buffet ? [baris("Area Reg. Buffet", "Centerpiece Rangkaian Bunga Buffet", 1)] : []),
    ...(stall ? [baris("Stall/ Gubukan & Dessert", "Bunga sudut Gawangan", stall)] : []),
    ...(dessert ? [baris("Stall/ Gubukan & Dessert", "Area Dessert", 1)] : []),
    ...(vip ? milik("Area VIP", alat.meja, mejaVip, paxVip ? "" : "cek jumlah meja") : []),
    ...(paxVip ? milik("Area VIP", alat.kursi, paxVip) : []),
    ...(paxVip ? milik("Area VIP", alat.napkin, paxVip) : []),
    ...milik("Stall/ Gubukan & Dessert", alat.stall, stall),
  ];
}

/* ---------- Stok alat milik Tiska ---------- */

/**
 * Kebutuhan per alat milik di event ini dibanding yang tersedia di tanggalnya (milik − rusak − dipakai event lain,
 * lib/hitung/peralatan alatTersedia). tersedia null = stok belum dihitung di halaman Peralatan.
 */
export function cekStokAlat(
  baris: { sumber: SumberDekor; idAlat?: string; qty: number }[],
  tersedia: Record<string, number | null>,
): Map<string, { butuh: number; tersedia: number | null; kurang: number }> {
  const hasil = new Map<string, { butuh: number; tersedia: number | null; kurang: number }>();
  for (const b of baris) {
    if (b.sumber !== "milik" || !b.idAlat) continue;
    const butuh = (hasil.get(b.idAlat)?.butuh ?? 0) + b.qty;
    const t = tersedia[b.idAlat] ?? null;
    hasil.set(b.idAlat, { butuh, tersedia: t, kurang: t === null ? 0 : Math.max(0, butuh - t) });
  }
  return hasil;
}

/* ---------- Teks ---------- */

const ribu = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n);
const angka = (n: number) => (Number.isInteger(n) ? String(n) : String(n).replace(".", ","));
const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/** Baris dikelompokkan per area, urutan area sesuai kemunculan pertama. */
export function perArea<T extends { area: string }>(baris: T[]): { area: string; baris: T[] }[] {
  const peta = new Map<string, T[]>();
  for (const b of baris) peta.set(b.area, [...(peta.get(b.area) ?? []), b]);
  return [...peta].map(([area, isi]) => ({ area, baris: isi }));
}

/** Ke vendor: panggilan internal dibuat resmi — "Mbak Ari" → "Ibu Ari", "Mas Reza" → "Bapak Reza". */
export const sapaanResmi = (nama: string) => nama.replace(/^Mbak\b/i, "Ibu").replace(/^Mas\b/i, "Bapak");

export type EventPo = {
  /** "Wedding Resepsi Ibu Usi @Neos Royal Tajur" */
  judul: string;
  tema: string | null;
  jamAmbil: string | null;
  baris: BarisDekor[];
};

/**
 * PO ke vendor (format PO Mbak Ari ke Melati Florist). Satu PO = satu vendor × satu tanggal ambil; beberapa event
 * diberi nomor. Tema & jam ambil di kepala bila sama untuk semua event, selain itu ditulis per event.
 */
export function teksPoVendor(p: {
  /** Yang memesan = yang sedang membuka PO (profil Tim: nama panggilan + HP), bukan nama tertulis di kode. */
  pemesan: { nama: string; hp: string | null };
  vendor: { nama: string; kontak: string | null; rekening: string | null; florist: boolean };
  tanggalOrder: string;
  tanggalAmbil: string;
  events: EventPo[];
}): string {
  const tema = [...new Set(p.events.map((e) => e.tema?.trim() || "BEBAS"))];
  const jam = [...new Set(p.events.map((e) => e.jamAmbil?.trim() || ""))];
  const out = [
    `💐 *[NEW] PO - ORDER ${p.vendor.florist ? "RANGKAIAN BUNGA" : "SEWA PERLENGKAPAN"} [by ${p.vendor.kontak ? `${p.vendor.kontak} - ` : ""}${p.vendor.nama}]:*`,
    "",
    `*Pesanan an:* ${sapaanResmi(p.pemesan.nama)} (Tiska Catering)`,
    ...(p.pemesan.hp ? [`📱 ${p.pemesan.hp}`] : []),
    `📆 *Hari/ Tgl. Order:* ${p.tanggalOrder}`,
    "————————————",
    `📆 *Hari/ Tgl. Ambil:* ${p.tanggalAmbil}`,
    ...(jam.length === 1 ? [`⏰ *Waktu Ambil:* ${jam[0] ? `${jam[0]} WIB` : "…"}`] : []),
    "—————————————",
    ...(tema.length === 1 && p.vendor.florist ? [`🌻*ORDER Jenis/ Warna Bunga: ${tema[0]}*`] : []),
  ];
  let total = 0;
  p.events.forEach((e, n) => {
    out.push("", `*${n + 1}. Event ${e.judul}:*`);
    if (tema.length > 1 && p.vendor.florist) out.push(`🌻 *Warna Bunga:* ${e.tema?.trim() || "BEBAS"}`);
    if (jam.length > 1) out.push(`⏰ *Waktu Ambil:* ${e.jamAmbil ? `${e.jamAmbil} WIB` : "…"}`);
    const area = perArea(e.baris);
    const tanpaArea = area.length === 1 && !area[0].area;
    area.forEach((a, k) => {
      if (!tanpaArea) out.push("", `*${ROMAWI[k] ?? k + 1}. ${a.area || "Lainnya"}:*`);
      a.baris.forEach((b, m) => {
        const jumlah = `${angka(b.qty)} ${b.satuan}`;
        const harga = b.biaya === null ? "" : b.qty === 1 ? ` = ${ribu(b.biaya)}` : ` @${ribu(b.biaya)} = ${ribu(b.biaya * b.qty)}`;
        total += (b.biaya ?? 0) * b.qty;
        out.push(`${tanpaArea ? "-" : `${m + 1}.`} ${b.nama} = ${jumlah}${harga}${b.catatan ? ` (${b.catatan})` : ""}`);
      });
    });
  });
  // Tanpa harga sama sekali (mis. sewa yang harganya belum diisi) → tanpa baris total, jangan "Total = 0".
  if (p.events.some((e) => e.baris.some((b) => b.biaya !== null))) out.push("-------------------------", `*Total = ${ribu(total)},-*`);
  const rek = p.vendor.rekening?.match(/^(.*?)\s+a\.?n\.?\s+(.+)$/i);
  if (p.vendor.rekening) out.push("", `💰*Pembayaran Transfer Ke Rek. ${rek ? rek[1] : p.vendor.rekening}*`, ...(rek ? [`_Atas Nama: ${rek[2]}_`] : []));
  return out.join("\n");
}

/** Blok dekor untuk pesan tim (Loading & service) — tanpa harga, tanpa nama vendor kecuali tempat ambil bunga. */
export function teksDekorTim(d: {
  tema: string | null;
  ambil: string | null;
  baris: Pick<BarisDekor, "area" | "nama" | "qty" | "satuan" | "catatan">[];
  /** Link checklist muat & pulang (M3) — kapten membukanya dari grup WA. */
  tautan?: string | null;
}): string {
  if (!d.baris.length) return "";
  const out = [`💐 *Dekor${d.tema ? ` (${d.tema})` : ""}:*`];
  for (const a of perArea(d.baris)) {
    if (a.area) out.push(`*${a.area}:*`);
    a.baris.forEach((b, n) => out.push(`${n + 1}. ${b.nama} = ${angka(b.qty)} ${b.satuan}${b.catatan ? ` (${b.catatan})` : ""}`));
  }
  if (d.ambil) out.push(`🌻 ${d.ambil}`);
  if (d.tautan) out.push(`✅ Checklist muat & pulang: ${d.tautan}`);
  return out.join("\n");
}

/* ---------- Checklist muat & pulang (M3, D-280) ---------- */

/** "Resepsi Pernikahan Ibu Usi" — nama event tanpa "Event" bawaan; dipakai judul PO, checklist, dan notifikasi. */
export const namaAcaraDekor = (e: { name: string | null; customers: { name: string } }) =>
  e.name && e.name !== "Event" ? `${e.name} ${e.customers.name}` : e.customers.name;

// Link ke grup WA selalu ke aplikasi produksi (link localhost tidak berguna di HP tim).
export const tautanChecklist = (token: string) => `https://tiska-ops.vercel.app/muat/${token}`;

/** Link checklist berlaku sampai 3 hari sesudah acara (alat pulang bisa H+1/H+2); tanpa tanggal = berlaku. */
export function checklistBerlaku(tanggalAcara: string | null, hariIni: string): boolean {
  if (!tanggalAcara) return true;
  const batas = new Date(`${tanggalAcara}T00:00:00Z`);
  batas.setUTCDate(batas.getUTCDate() + 3);
  return hariIni <= batas.toISOString().slice(0, 10);
}

/** Isian pulang satu barang: rusak + hilang tidak boleh melebihi yang dibawa. */
export function cekPulang(b: { nama: string; dibawa: number; rusak: number; hilang: number }): string | null {
  if (b.rusak < 0 || b.hilang < 0) return `${b.nama}: jumlah rusak/hilang tidak boleh minus.`;
  if (b.rusak + b.hilang > b.dibawa) return `${b.nama}: rusak + hilang (${angka(b.rusak + b.hilang)}) lebih dari yang dibawa (${angka(b.dibawa)}).`;
  return null;
}

/** Barang yang perlu dicek pulang: yang dimuat, kecuali beli putus (habis dipakai). */
export const perluPulang = (b: { sumber: SumberDekor; dibawa: number | null }) => b.sumber !== "beli" && (b.dibawa ?? 0) > 0;

/** Ringkasan untuk kantor: berapa barang sudah dimuat / dicek pulang, total rusak & hilang. */
export function ringkasChecklist(baris: { sumber: SumberDekor; dibawa: number | null; pulang: boolean; rusak: number; hilang: number }[]) {
  const pulang = baris.filter(perluPulang);
  return {
    dimuat: baris.filter((b) => b.dibawa !== null).length,
    total: baris.length,
    dicekPulang: pulang.filter((b) => b.pulang).length,
    perluPulang: pulang.length,
    rusak: baris.reduce((t, b) => t + b.rusak, 0),
    hilang: baris.reduce((t, b) => t + b.hilang, 0),
  };
}

/** Dekor event lain yang bisa disalin ("Pakai dekor event lain", docs/29 M4). biaya null bila peran tidak boleh melihat. */
export type DekorLain = {
  id: string;
  pemesan: string;
  acara: string | null;
  tanggal: string | null;
  tema: string;
  foto: { url: string; area: string }[];
  baris: (BarisDekor & { idVendor: string; idAlat: string })[];
};
