import { JENIS_ACARA, type JenisAcara } from "./hitung/acara";
import type { Decimal } from "decimal.js";
import { z } from "zod";

import { barisBenarKosong } from "./baris-kosong";
import { BATAS_CATATAN, BATAS_SYARAT } from "./batas";
import { BAWAAN } from "./pengaturan-bisnis";
import { rapikanSatuan } from "./saran-dokumen";
import { rapikanTanggal } from "./tanggal";
import { d, hitungTotalDokumen, uraikanJumlah, uraikanRupiah } from "./uang";

/* ==========================================================================
   ISI DOKUMEN PENJUALAN

   Penawaran dan tagihan menyimpan isi yang sama persis — pelanggan, detail
   acara, baris item bertingkat, service charge, PB1, syarat pembayaran.
   Yang berbeda hanya nama tabel, nama kolom tanggal, dan penomorannya.

   Validasi dan perhitungannya dikumpulkan di sini supaya keduanya tidak bisa
   menyimpang satu sama lain. Kalau tagihan hasil konversi menghitung berbeda
   dari penawaran asalnya, pelanggan yang menemukannya lebih dulu.
   ========================================================================== */

/**
 * Satu isian yang menahan simpan, lengkap dengan alamatnya di formulir — supaya tombol "Lihat" bisa membawa
 * pengguna tepat ke baris/isi/kolomnya. Dokumen katering bisa puluhan baris; "periksa tanda merah" saja tidak cukup.
 */
export type RincianGalat = {
  pesan: string;
  /** Nama kolom: kunci tingkat atas (mis. "customer_id") atau kolom baris (mis. "item_name"). */
  kolom?: string;
  /** `kunci` baris/isi yang dikirim formulir. */
  kunciBaris?: string;
  kunciIsi?: string;
};

export type KeadaanDokumen = {
  pesan?: string;
  galat?: Record<string, string>;
  rincian?: RincianGalat[];
};

const barisAnak = z.object({
  /** Penanda isi dari formulir — hanya untuk menunjuk galat, tidak disimpan. */
  kunci: z.string().max(64).optional(),
  item_name: z.string().trim().max(255),
  day: z.string().optional(),
  unit: z.string().trim().max(255).nullable().optional(),
  qty: z.string().optional(),
  pax: z.string().optional(),
  price: z.string().optional(),
  /** Menu yang disajikan & menu asli paket sebelum ditukar (D-040). */
  menu_id: z.string().regex(/^\d+$/).nullable().optional(),
  swapped_from_menu_id: z.string().regex(/^\d+$/).nullable().optional(),
  /** Catatan di bawah sub-item (atasan 20 Nov: mis. "Sajikan dengan selai" di bawah Roti Tawar). */
  catatan: z.string().trim().max(500, "Catatan isi maksimal 500 huruf.").nullable().optional(),
});

const barisItem = z.object({
  /** Penanda baris dari formulir — hanya untuk menunjuk galat, tidak disimpan. */
  kunci: z.string().max(64).optional(),
  product_id: z.string().trim().nullable().optional(),
  /** Paket asal baris — dasar penanda untung (D-038). */
  package_id: z.string().regex(/^\d+$/).nullable().optional(),
  /** Menu dapur yang dipilih dari saran nama (D-141) — baris menu satuan tertaut ke master menu. */
  menu_id: z.string().regex(/^\d+$/).nullable().optional(),
  day: z.string().optional(),
  item_name: z.string().trim().min(1, "Nama item belum diisi.").max(255),
  /** Catatan di bawah menu (D-208), tercetak miring di dokumen & lembar dapur. */
  catatan: z.string().trim().max(500, "Catatan menu maksimal 500 huruf.").nullable().optional(),
  /** Baris section Sewa alat (D-209). */
  jenis: z.enum(["alat"]).nullable().optional(),
  equipment_id: z.string().regex(/^\d+$/).nullable().optional(),
  unit: z.string().trim().max(255).nullable().optional(),
  qty: z.string(),
  /**
   * Berapa ORANG yang dilayani baris ini.
   *
   * Berbeda dari qty, dan sengaja: qty beserta satuannya menerangkan bentuk
   * penyajiannya — 2 Tampah, 35 Box — sedangkan pax menerangkan berapa orang
   * yang makan. Satu tampah bisa untuk dua puluh orang.
   *
   * TIDAK PERNAH IKUT MENGHITUNG UANG. Nilainya murni keterangan untuk
   * dapur. Kalau ia sampai ikut dikalikan, nilai dokumen berubah tanpa ada
   * satu pun angka harga yang disentuh.
   */
  pax: z.string().optional(),
  price: z.string(),
  is_compliment: z.boolean().default(false),
  charge_service: z.boolean().default(true),
  charge_pb1: z.boolean().default(true),
  /** Sewa alat: kena PPN, bukan PBJT maupun layanan (D-015, D-039). */
  charge_ppn: z.boolean().default(false),
  /** Sesi per hari (D-041): tanggal acara, jenis, jam. Semua boleh kosong. */
  sesi_tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  sesi_jenis: z.string().trim().max(40).nullable().optional(),
  sesi_jam: z.string().trim().max(40).nullable().optional(),
  children: z.array(barisAnak).default([]),
});

/**
 * Satu baris biaya tambahan — namanya bebas, jumlahnya di luar PB1 dan
 * service charge. Lihat `MasukanTotal.biaya_tambahan` di uang.ts.
 */
const barisTambahan = z.object({
  label: z.string().trim().max(255),
  amount: z.string().optional(),
});

export const skemaDokumen = z.object({
  id: z.string().trim().optional().nullable(),
  customer_id: z.string().trim().min(1, "Customer belum dipilih."),
  contact_person: z.string().trim().max(255).nullable().optional(),
  contact_phone: z.string().trim().max(255).nullable().optional(),
  contact_cc_name: z.string().trim().max(255).nullable().optional(),
  contact_cc_phone: z.string().trim().max(255).nullable().optional(),
  tanggal: z.string().min(1, "Tanggal belum diisi."),
  tanggal_akhir: z.string().min(1, "Tanggal belum diisi."),
  // Satu dokumen bisa menanggung acara beberapa hari, dan tanggalnya tidak
  // selalu berurutan. "Jumlah hari" TIDAK diterima dari formulir — ia
  // dihitung dari banyaknya tanggal, supaya keduanya tidak bisa berbeda.
  event_dates: z.array(z.string()).default([]),
  event_type: z.string().trim().max(255).nullable().optional(),
  /** Jenis acara (D-163) — event_type adalah NAMA acara. */
  event_category: z.preprocess((v) => (v === "" ? null : v), z.enum(Object.keys(JENIS_ACARA) as [JenisAcara, ...JenisAcara[]]).nullable().optional()),
  event_time: z.string().trim().max(255).nullable().optional(),
  /** Jam berangkat dari Tiska (D-283), hanya order retail; event_time = jam tiba di customer. */
  depart_time: z.string().trim().regex(/^(\d{1,2}[.:]\d{2})?$/, "Jam berangkat tidak terbaca, mis. 09.30.").nullable().optional(),
  guest_count: z.string().nullable().optional(),
  fnb_planner: z.string().trim().max(255).nullable().optional(),
  venue: z.string().trim().max(255).nullable().optional(),
  /** Jenis pesanan (D-070): event = set-up buffet/stall; retail = produk dibuat & dikirim. */
  order_type: z.preprocess((v) => (v === "" ? null : v), z.enum(["event", "retail"]).nullable().optional()),
  notes: z.string().trim().max(BATAS_CATATAN).nullable().optional(),
  /** Catatan untuk dapur & tim (D-212): hanya di PO to Kitchen, tidak tercetak di dokumen klien. */
  catatan_dapur: z.string().trim().max(BATAS_CATATAN).nullable().optional(),
  service_charge_percent: z.string().nullable().optional(),
  /** Minimum layanan perlengkapan (D-037); kosong = tanpa minimum. */
  service_charge_minimum: z.string().nullable().optional(),
  /** Layanan nominal tetap (D-215) — terisi → persen & minimum diabaikan. */
  service_charge_flat: z.string().nullable().optional(),
  /** Keterangan layanan yang tercetak (D-215), mis. "Min. Layanan Penyediaan Perlengkapan Buffet". */
  service_charge_label: z.string().trim().max(255).nullable().optional(),
  delivery_amount: z.string().nullable().optional(),
  biaya_tambahan: z.array(barisTambahan).default([]),
  pb1_enabled: z.boolean().default(false),
  pb1_percent: z.string().nullable().optional(),
  /** Persen PPN untuk baris sewa alat (dari Angka Bisnis saat form dibuka). */
  ppn_percent: z.string().nullable().optional(),
  signatory_id: z.string().trim().nullable().optional(),
  /** Lead asal quotation baru (D-047). Bukan kolom dokumen — ditautkan di jalur simpan. */
  lead_id: z.string().regex(/^\d+$/).nullable().optional(),
  /** Sumber order + Partner Fee (D-137, quotation saja) — ditulis di jalur simpan quotation, bukan kolom bersama. */
  order_source: z.enum(["langsung", "rekanan", "relasi", "repeat"]).nullable().optional(),
  order_source_note: z.string().trim().max(150).nullable().optional(),
  partner_id: z.string().regex(/^\d+$/).nullable().optional(),
  partner_fee_pct: z
    .string()
    .trim()
    .transform((v) => v.replace(",", "."))
    .refine((v) => /^\d{1,2}(\.\d{1,2})?$/.test(v) && Number(v) <= 50, "Partner Fee 0–50%, maks. 2 angka desimal.")
    .nullable()
    .optional(),
  /**
   * Nomor PO dari customer, untuk invoice.
   *
   * TIDAK ikut ke dalam KolomDokumen, yang disebar ke tabel quotation
   * maupun invoice: kolomnya hanya ada di invoices, dan menyebarkannya ke
   * keduanya akan menggagalkan penyimpanan quotation. Jalur simpan invoice
   * yang menambahkannya sendiri.
   */
  po_reference: z.string().trim().max(255).nullable().optional(),
  show_payment_terms: z.boolean().default(false),
  payment_terms: z.string().trim().max(BATAS_SYARAT).nullable().optional(),
  items: z.array(barisItem).min(1, "Tambahkan minimal satu item."),
});

export type IsiDokumenTervalidasi = z.infer<typeof skemaDokumen>;
export type AnakSiap = {
  item_name: string;
  unit: string | null;
  dayD: Decimal;
  qtyD: Decimal;
  priceD: Decimal;
  /** Null berarti tidak diisi — bukan nol orang. */
  pax: number | null;
  menu_id?: string | null;
  swapped_from_menu_id?: string | null;
  catatan?: string | null;
};

export type BarisSiap = z.infer<typeof barisItem> & {
  dayD: Decimal;
  qtyD: Decimal;
  priceD: Decimal;
  paxAngka: number | null;
  anakSiap: AnakSiap[];
};

/** Baris biaya tambahan yang sudah bersih dan siap disimpan. */
export type BarisTambahanSiap = { label: string; amount: Decimal };

export type HasilSiap =
  | {
      ok: true;
      f: IsiDokumenTervalidasi;
      items: BarisSiap[];
      tambahan: BarisTambahanSiap[];
      tanggalAcara: Date[];
      kolom: KolomDokumen;
    }
  | { ok: false; keadaan: KeadaanDokumen };

/** Kolom-kolom yang sama untuk quotations maupun invoices. */
export type KolomDokumen = {
  customer_id: bigint;
  contact_person: string | null;
  contact_phone: string | null;
  contact_cc_name: string | null;
  contact_cc_phone: string | null;
  event_date: Date | null;
  event_days: number | null;
  event_type: string | null;
  event_category: string | null;
  event_time: string | null;
  depart_time: string | null;
  guest_count: number | null;
  fnb_planner: string | null;
  venue: string | null;
  order_type: string | null;
  notes: string | null;
  kitchen_notes: string | null;
  subtotal: string;
  service_charge_percent: string | null;
  service_charge_minimum: string | null;
  service_charge_flat: string | null;
  service_charge_label: string | null;
  service_charge_amount: string;
  pb1_enabled: boolean;
  pb1_percent: string | null;
  pb1_amount: string;
  ppn_percent: string | null;
  ppn_amount: string;
  delivery_amount: string;
  grand_total: string;
  signatory_id: bigint | null;
  show_payment_terms: boolean;
  payment_terms: string | null;
  updated_at: Date;
};

/**
 * Isian yang hanya berisi tanda hubung dianggap KOSONG.
 *
 * Orang mengetik "-" untuk menyatakan "tidak ada" — kebiasaan dari mengisi
 * formulir kertas. Aplikasi lalu memperlakukannya sebagai isi yang sah, dan
 * hasilnya muncul di dokumen yang dikirim ke klien: judul "INVOICE - -",
 * karena jenis acaranya memang berisi satu tanda hubung.
 *
 * Yang dikosongkan hanya nilai yang SELURUHNYA tanda hubung. "The Telkom Hub
 * - Jl. Gatot Subroto" tetap utuh.
 */
function kosongkanStrip(nilai: string | null | undefined): string | null {
  const bersih = (nilai ?? "").trim();
  if (bersih === "" || /^[-–—]+$/.test(bersih)) return null;
  return bersih;
}

/**
 * Jumlah tamu: "300", "300 pax", "±300", "1.200 orang" → angkanya; kosong → null. Dulu "300 pax" tersimpan kosong
 * tanpa pesan (audit 7 Des 2026). Lebih dari satu angka ("300-350") → undefined: ditanyakan, bukan ditebak.
 */
export function bacaJumlahTamu(teks: unknown): number | null | undefined {
  const t = String(teks ?? "").trim();
  if (t === "") return null;
  const angka = t.match(/\d[\d.]*/g) ?? [];
  if (angka.length !== 1) return undefined;
  const n = uraikanJumlah(angka[0].replace(/\.+$/, ""));
  return n && n.isInteger() ? n.toNumber() : undefined;
}

/** Nama kolom dalam bahasa formulir, untuk kalimat galat. */
const LABEL_KOLOM: Record<string, string> = {
  customer_id: "Customer",
  contact_person: "Nama kontak",
  contact_phone: "Telepon",
  contact_cc_name: "Nama kontak CC",
  contact_cc_phone: "Telepon kontak CC",
  tanggal: "Tanggal dokumen",
  event_dates: "Tanggal acara",
  event_type: "Nama acara",
  event_category: "Jenis acara",
  event_time: "Jam acara",
  depart_time: "Jam berangkat",
  guest_count: "Jumlah tamu",
  fnb_planner: "F&B Planner",
  venue: "Lokasi",
  order_type: "Jenis pesanan",
  notes: "Catatan untuk klien",
  catatan_dapur: "Catatan untuk dapur & tim",
  service_charge_percent: "Persen layanan perlengkapan",
  service_charge_minimum: "Minimum layanan perlengkapan",
  service_charge_flat: "Nominal layanan perlengkapan",
  service_charge_label: "Keterangan layanan perlengkapan",
  delivery_amount: "Delivery Fee",
  biaya_tambahan: "Biaya tambahan",
  pb1_percent: "Persen PBJT",
  ppn_percent: "Persen PPN",
  signatory_id: "Penandatangan",
  order_source: "Sumber order",
  order_source_note: "Keterangan sumber order",
  partner_id: "Rekanan",
  partner_fee_pct: "Partner Fee",
  po_reference: "Referensi PO",
  payment_terms: "S&K pembayaran",
  items: "Menu & harga",
};

const LABEL_KOLOM_BARIS: Record<string, string> = {
  item_name: "nama item",
  unit: "satuan",
  day: "hari",
  qty: "jumlah",
  pax: "pax",
  price: "harga satuan",
  sesi_tanggal: "tanggal sesi",
  sesi_jenis: "nama sesi",
  sesi_jam: "jam sesi",
  product_id: "tautan produk",
  package_id: "tautan paket",
  menu_id: "tautan menu",
  swapped_from_menu_id: "tautan menu asal",
};

/** Kalimat galat zod dalam bahasa Indonesia; pesan buatan sendiri (sudah berbahasa Indonesia) dipakai apa adanya. */
function kalimatIsu(isu: z.core.$ZodIssue): string {
  if (!/^(invalid|too |expected)/i.test(isu.message)) return isu.message;
  if (isu.code === "too_big") return `terlalu panjang — maksimal ${String(isu.maximum)} huruf.`;
  if (isu.code === "too_small") return "belum diisi.";
  if (isu.code === "invalid_format") return "formatnya tidak dikenali. Pilih ulang dari daftar.";
  if (isu.code === "invalid_value") return "pilihannya tidak dikenali. Pilih ulang.";
  return "isiannya tidak terbaca. Isi ulang.";
}

const pendek = (teks: unknown) => {
  const t = typeof teks === "string" ? teks.trim() : "";
  return t.length > 40 ? `${t.slice(0, 38)}…` : t;
};

/** "Baris 7 (tanpa nama)" / "Baris 2 "LUNCH BUFFET", isi ke-3 "Sup"" — nomor sesuai urutan di formulir. */
function sebutBaris(i: number, nama: unknown, j?: number, namaIsi?: unknown) {
  const n = pendek(nama);
  let teks = `Baris ${i + 1} ${n ? `"${n}"` : "(tanpa nama)"}`;
  if (j !== undefined) {
    const ni = pendek(namaIsi);
    teks += `, isi ke-${j + 1}${ni ? ` "${ni}"` : ""}`;
  }
  return teks;
}

const rekaman = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});
const teksIsian = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
type Rekaman = Record<string, unknown>;

/** Semua isu zod → rincian beralamat (baris/isi/kolom) + ringkasan per kunci untuk tanda merah lama. */
function rincianDariIsu(isu: z.core.$ZodIssue[], mentah: Rekaman, opsi: { labelTanggalAkhir: string }) {
  const rincian: RincianGalat[] = [];
  const galat: Record<string, string> = {};
  const sudah = new Set<string>();
  const items = Array.isArray(mentah.items) ? mentah.items : [];
  for (const x of isu) {
    const jalur = x.path.map(String).join(".");
    if (sudah.has(jalur)) continue;
    sudah.add(jalur);
    const [akar, i, sub, j, kolomIsi] = x.path;
    const kalimat = kalimatIsu(x);
    if (akar === "items" && typeof i === "number") {
      const b = rekaman(items[i]);
      if (sub === "children" && typeof j === "number") {
        const a = rekaman(Array.isArray(b.children) ? b.children[j] : undefined);
        const kolom = String(kolomIsi ?? "item_name");
        const pesan = `${sebutBaris(i, b.item_name, j, a.item_name)}: ${LABEL_KOLOM_BARIS[kolom] ?? kolom} ${kalimat}`;
        rincian.push({ pesan, kolom, kunciBaris: teksIsian(b.kunci) || undefined, kunciIsi: teksIsian(a.kunci) || undefined });
        galat.items ??= pesan;
        continue;
      }
      const kolom = String(sub ?? "item_name");
      const pesan =
        kolom === "item_name" && x.code === "too_small"
          ? `${sebutBaris(i, b.item_name)}: nama item belum diisi. Isi namanya, atau hapus barisnya kalau tidak dipakai.`
          : `${sebutBaris(i, b.item_name)}: ${LABEL_KOLOM_BARIS[kolom] ?? kolom} ${kalimat}`;
      rincian.push({ pesan, kolom, kunciBaris: teksIsian(b.kunci) || undefined });
      galat.items ??= pesan;
      continue;
    }
    const kunci = String(akar ?? "");
    const label = kunci === "tanggal_akhir" ? opsi.labelTanggalAkhir : (LABEL_KOLOM[kunci] ?? kunci);
    // Pesan buatan sendiri sudah kalimat utuh ("Customer belum dipilih."); terjemahan diberi nama kolomnya.
    const pesan = kalimat === x.message ? kalimat : `${label}: ${kalimat}`;
    rincian.push({ pesan, kolom: kunci });
    galat[kunci] ??= pesan;
  }
  return { rincian, galat };
}

/** Ringkasan di kotak merah: berapa yang menahan simpan. */
const ringkasGalat = (n: number) => (n === 1 ? "Belum bisa disimpan — 1 isian perlu dibetulkan." : `Belum bisa disimpan — ${n} isian perlu dibetulkan.`);

/**
 * Membaca muatan formulir, memvalidasinya, lalu menghitung ulang seluruh
 * totalnya di server.
 *
 * Angka yang dikirim browser tidak pernah dipercaya — yang disimpan selalu
 * hasil hitungan di sini, memakai rumus yang sudah dikunci tes di uang.ts.
 */
export function siapkanDokumen(mentah: unknown, opsi: { labelTanggalAkhir: string }): HasilSiap {
  const hasil = siapkanDokumenInti(mentah, opsi);
  if (hasil.ok || hasil.keadaan.rincian?.length) return hasil;
  // Galat yang belum beralamat (tanggal acara, Delivery Fee, biaya tambahan, tanggal) → rincian per kolom.
  const rincian = Object.entries(hasil.keadaan.galat ?? {}).map(([kolom, pesan]) => ({ pesan, kolom }));
  return { ok: false, keadaan: { ...hasil.keadaan, rincian, pesan: hasil.keadaan.pesan ?? ringkasGalat(rincian.length || 1) } };
}

function siapkanDokumenInti(mentah: unknown, opsi: { labelTanggalAkhir: string }): HasilSiap {
  const asal = rekaman(mentah);
  const bersih = Array.isArray(asal.items) ? { ...asal, items: asal.items.filter((b) => !barisBenarKosong(b)) } : mentah;
  const hasil = skemaDokumen.safeParse(bersih);

  if (!hasil.success) {
    const { rincian, galat } = rincianDariIsu(hasil.error.issues, rekaman(bersih), opsi);
    return { ok: false, keadaan: { galat, rincian, pesan: ringkasGalat(rincian.length || 1) } };
  }

  const f = hasil.data;

  /** Galat satu baris/isi (setelah skema lolos) — kalimat lamanya tetap, ditambah alamat untuk tombol "Lihat". */
  const gagalBaris = (pesan: string, kolom: string, i: number, j?: number): HasilSiap => ({
    ok: false,
    keadaan: {
      pesan: ringkasGalat(1),
      galat: { items: pesan },
      rincian: [
        {
          pesan,
          kolom,
          kunciBaris: f.items[i]?.kunci || undefined,
          kunciIsi: j === undefined ? undefined : f.items[i]?.children[j]?.kunci || undefined,
        },
      ],
    },
  });

  // Diperiksa di sini, bukan di dalam skema, supaya pesannya bisa menyebut
  // baris ke berapa yang bermasalah.
  const items: BarisSiap[] = [];
  for (const [i, baris] of f.items.entries()) {
    const qty = uraikanJumlah(baris.qty);
    const price = uraikanRupiah(baris.price);

    // Hari. Kosong berarti SATU — itu yang membuat seluruh dokumen yang
    // sudah terbit menghasilkan angka yang sama persis seperti sebelumnya.
    // Nol ditolak, bukan dianggap satu: baris berhari nol tidak menagih apa
    // pun, dan dokumennya tetap terlihat wajar.
    const teksHari = String(baris.day ?? "").trim();
    const hari = teksHari === "" ? d(1) : uraikanJumlah(teksHari);

    if (hari === null) {
      return gagalBaris(`Baris ${i + 1}: jumlah hari tidak terbaca. Isi angka saja, contoh: 3.`, "day", i);
    }
    if (hari.lt(1)) {
      return gagalBaris(`Baris ${i + 1}: jumlah hari minimal 1.`, "day", i);
    }

    // Baris tanpa jumlah DAN tanpa harga tidak mungkin salah ketik yang
    // merugikan: salah ketik yang merugikan adalah harga yang terisi tetapi
    // jumlahnya nol — customer tidak jadi ditagih untuk sesuatu yang memang
    // hendak ditagihkan. Baris yang kedua kolomnya nol tidak pernah hendak
    // menagih apa pun, jadi ia judul.
    //
    // PUNYA SUB-ITEM BERHARGA TIDAK MENJADIKAN INDUKNYA JUDUL. "Day 1 -
    // LUNCH BUFFET 35 pax" dengan sub-item "VEGETARIAN 2 pax" adalah 37
    // porsi yang ditagihkan; menganggap induknya judul membuang 35 porsinya.
    const tanpaAngka =
      (qty === null || qty.isZero()) && (price === null || price.isZero());

    // ISIAN KOSONG BERARTI NOL, bukan galat. Pada judul kelompok, kolom
    // harga memang ditinggal kosong — angkanya ada di sub-itemnya. Sebelum
    // ini, kolom kosong terbaca sebagai "tidak terbaca" lalu dilaporkan
    // sebagai harga minus, dan orang mencari angka minus yang tidak pernah
    // ada di formulirnya.
    const qtyKosong = String(baris.qty ?? "").trim() === "";
    const hargaKosong = String(baris.price ?? "").trim() === "";

    if (!hargaKosong && price === null) {
      return gagalBaris(`Baris ${i + 1}: harga tidak terbaca. Isi angka saja, contoh: 250.000.`, "price", i);
    }
    if (price !== null && price.isNegative()) {
      return gagalBaris(`Baris ${i + 1}: harga tidak boleh minus.`, "price", i);
    }

    if (!qtyKosong && qty === null) {
      return gagalBaris(`Baris ${i + 1}: jumlah tidak terbaca. Isi angka saja, contoh: 35.`, "qty", i);
    }
    if (qty !== null && qty.isNegative()) {
      return gagalBaris(`Baris ${i + 1}: jumlah tidak boleh minus.`, "qty", i);
    }

    // Yang tersisa untuk ditolak hanyalah keadaan yang benar-benar
    // merugikan: harganya terisi, tetapi jumlahnya nol. Baris itu tidak akan
    // menagih apa pun, padahal jelas dimaksudkan menagih.
    if (!tanpaAngka && (qty === null || qty.lte(0))) {
      return gagalBaris(
        `Baris ${i + 1}: harganya terisi tetapi jumlahnya nol, jadi baris ini tidak akan menagih apa pun. Isi jumlahnya — atau kosongkan harganya kalau baris ini memang hanya judul.`,
        "qty",
        i,
      );
    }

    for (const [j, anak] of baris.children.entries()) {
      const qtyAnak = uraikanJumlah(anak.qty ?? "");
      const hargaAnak = uraikanRupiah(anak.price ?? "");

      if ((anak.qty ?? "").trim() !== "" && (qtyAnak === null || qtyAnak.isNegative())) {
        return gagalBaris(`Baris ${i + 1} sub-item ${j + 1}: jumlah tidak boleh minus.`, "qty", i, j);
      }
      if ((anak.price ?? "").trim() !== "" && (hargaAnak === null || hargaAnak.isNegative())) {
        return gagalBaris(`Baris ${i + 1} sub-item ${j + 1}: harga tidak boleh minus.`, "price", i, j);
      }

      // Hari sub-item yang DIBIARKAN KOSONG berarti "sama seperti induknya",
      // bukan satu. Satu stall yang disajikan tiga hari berarti seluruh
      // isinya tiga hari; memaksanya diketik ulang di setiap sub-item hanya
      // membuka peluang keduanya menyimpang.
      const teksHariAnak = String(anak.day ?? "").trim();
      if (teksHariAnak !== "") {
        const hariAnak = uraikanJumlah(teksHariAnak);
        if (hariAnak === null) {
          return gagalBaris(`Baris ${i + 1} sub-item ${j + 1}: jumlah hari tidak terbaca.`, "day", i, j);
        }
        if (hariAnak.lt(1)) {
          return gagalBaris(`Baris ${i + 1} sub-item ${j + 1}: jumlah hari minimal 1.`, "day", i, j);
        }
      }
    }

    // Judul kelompok DISIMPAN bernilai nol, bukan sekadar disembunyikan saat
    // ditampilkan. Angka yang tersimpan lalu sejalan dengan yang tercetak,
    // dan tidak ada tempat kedua yang harus ingat mengabaikannya.
    // Angkanya disimpan apa adanya. Baris judul bernilai nol dengan
    // sendirinya — qty kali harganya memang nol — jadi tidak ada yang perlu
    // dipaksa, dan tidak ada tempat kedua yang harus ingat memaksanya.
    items.push({
      ...baris,
      dayD: hari,
      qtyD: qty ?? d(0),
      priceD: price ?? d(0),
      paxAngka: bacaPax(baris.pax),
      anakSiap: baris.children.map((a) => ({
        item_name: a.item_name,
        unit: a.unit ?? null,
        // Kosong berarti mengikuti induknya.
        dayD: uraikanJumlah(String(a.day ?? "").trim()) ?? hari,
        qtyD: uraikanJumlah(a.qty ?? "") ?? d(0),
        priceD: uraikanRupiah(a.price ?? "") ?? d(0),
        pax: bacaPax(a.pax),
        menu_id: a.menu_id ?? null,
        swapped_from_menu_id: a.swapped_from_menu_id ?? null,
        catatan: a.catatan ?? null,
      })),
    });
  }

  // Tanggal acara. Dikirim sebagai "2026-05-10" oleh pemilih tanggal, dan
  // dibaca sebagai TENGAH MALAM UTC — bukan tengah malam setempat. Kolomnya
  // bertipe DATE; tengah malam setempat di zona timur akan tersimpan mundur
  // satu hari, dan acara yang tercetak bergeser sehari tanpa gejala apa pun.
  const tanggalAcara: Date[] = [];
  for (const [i, mentahTanggal] of f.event_dates.entries()) {
    const teks = String(mentahTanggal ?? "").trim();
    if (teks === "") continue;

    // Dirakit dari potongannya, BUKAN diserahkan ke new Date(teks).
    // new Date("2026-05-10") kebetulan menghasilkan tengah malam UTC, tetapi
    // itu perilaku yang bergantung pada bentuk teksnya: new Date("2026")
    // menjadi 1 Januari, dan bentuk lain menjadi tengah malam SETEMPAT —
    // yang di zona timur tersimpan mundur sehari pada kolom bertipe DATE.
    // Dokumennya tetap terbit, hanya menyebutkan hari yang salah.
    const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(teks);
    const tanggal = cocok
      ? new Date(Date.UTC(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3])))
      : null;

    if (!tanggal || Number.isNaN(tanggal.getTime())) {
      return {
        ok: false,
        keadaan: { galat: { event_dates: `Tanggal acara ke-${i + 1} tidak terbaca.` } },
      };
    }
    tanggalAcara.push(tanggal);
  }

  // Diurutkan dan dibuang yang kembar DI SINI, bukan saat ditampilkan.
  // Tanggal kembar yang lolos akan menghitung jumlah hari lebih banyak
  // daripada yang benar-benar terjadi, dan angka itu ikut tercetak.
  const tanggalRapi = rapikanTanggal(tanggalAcara);

  if (bacaJumlahTamu(f.guest_count) === undefined) {
    return { ok: false, keadaan: { galat: { guest_count: "Isi satu angka saja, contoh: 300" } } };
  }

  const teksDelivery = String(f.delivery_amount ?? "").trim();
  if (teksDelivery !== "" && uraikanRupiah(teksDelivery) === null) {
    return {
      ok: false,
      keadaan: { galat: { delivery_amount: "Isi angka saja, contoh: 250.000" } },
    };
  }

  // Baris biaya tambahan. Baris yang kosong sama sekali DIBUANG tanpa
  // keluhan — orang menambah baris lalu berubah pikiran, dan memaksanya
  // menghapus baris kosong sebelum boleh menyimpan hanya menghalangi.
  //
  // Yang tidak boleh lolos adalah jumlah tanpa nama: angka tanpa keterangan
  // di dokumen yang dikirim ke customer akan ditanyakan balik, dan saat itu
  // tidak ada seorang pun yang masih ingat untuk apa.
  const tambahan: { label: string; amount: Decimal }[] = [];
  for (const [i, baris] of f.biaya_tambahan.entries()) {
    const label = baris.label.trim();
    const teks = String(baris.amount ?? "").trim();

    if (label === "" && teks === "") continue;

    // MINUS DIIZINKAN di sini, tidak seperti pada baris item. Pembulatan
    // dan diskon adalah baris yang MENGURANGI, dan keduanya memang ditulis
    // di tempat ini pada dokumen katering: "Rounded -65.000".
    //
    // Pada baris item minus tetap ditolak, karena di sana ia selalu salah
    // ketik — potongan tidak pernah ditulis sebagai harga satuan minus.
    const nilai = teks === "" ? d(0) : uraikanRupiah(teks);
    if (nilai === null) {
      return {
        ok: false,
        keadaan: {
          galat: {
            biaya_tambahan: `Biaya tambahan ${i + 1}: isi angka saja — contoh 350.000, atau -65.000 untuk potongan.`,
          },
        },
      };
    }
    if (label === "") {
      return {
        ok: false,
        keadaan: {
          galat: { biaya_tambahan: `Biaya tambahan ${i + 1}: namanya belum diisi.` },
        },
      };
    }

    tambahan.push({ label, amount: nilai });
  }

  if (new Date(f.tanggal_akhir) < new Date(f.tanggal)) {
    return {
      ok: false,
      keadaan: {
        galat: { tanggal_akhir: `${opsi.labelTanggalAkhir} tidak boleh sebelum tanggalnya.` },
      },
    };
  }

  // PPN hanya bila ada baris sewa alat; persennya ikut tersimpan supaya
  // dokumen lama tetap sama walau Angka Bisnis berubah.
  const persenPpn = items.some((b) => b.charge_ppn) ? d(f.ppn_percent || BAWAAN.ppn_pct) : null;

  // Layanan nominal (D-215) menggantikan persen + minimum di dokumen yang sama.
  const flat = uraikanRupiah(f.service_charge_flat);
  const layananNominal = flat && flat.gt(0) ? flat : null;

  const total = hitungTotalDokumen({
    items: items.map((b) => ({
      day: b.dayD,
      qty: b.qtyD,
      pax: b.paxAngka,
      price: b.priceD,
      is_compliment: b.is_compliment,
      charge_service: b.charge_service,
      charge_pb1: b.charge_pb1,
      charge_ppn: b.charge_ppn,
      children: b.anakSiap.map((a) => ({
        day: a.dayD,
        qty: a.qtyD,
        pax: a.pax,
        price: a.priceD,
      })),
    })),
    service_charge_percent: layananNominal ? null : (f.service_charge_percent ?? null),
    service_charge_minimum: layananNominal ? null : (uraikanRupiah(f.service_charge_minimum) ?? null),
    service_charge_flat: layananNominal,
    pb1_enabled: f.pb1_enabled,
    pb1_percent: f.pb1_percent ?? 10,
    ppn_percent: persenPpn,
    delivery_amount: uraikanRupiah(f.delivery_amount) ?? 0,
    biaya_tambahan: tambahan,
  });

  // Sejak potongan diizinkan, total dokumen bisa menjadi MINUS — dan dokumen
  // bertotal minus berarti perusahaan yang berutang kepada customer. Hampir
  // selalu itu satu angka nol kelebihan pada baris potongan.
  //
  // Dijaga di sini, bukan dengan membatasi besar potongannya: potongan yang
  // tepat sebesar nilai dokumen itu sah — acara yang digratiskan seluruhnya.
  if (total.grand_total.isNegative()) {
    return {
      ok: false,
      keadaan: {
        galat: {
          biaya_tambahan: `Potongannya melebihi nilai dokumen, jadi totalnya menjadi ${total.grand_total.toFixed(0)}. Periksa lagi angkanya.`,
        },
      },
    };
  }

  return {
    ok: true,
    f,
    items,
    tambahan,
    tanggalAcara: tanggalRapi,
    kolom: {
      customer_id: BigInt(f.customer_id),
      contact_person: kosongkanStrip(f.contact_person),
      contact_phone: kosongkanStrip(f.contact_phone),
      contact_cc_name: kosongkanStrip(f.contact_cc_name),
      contact_cc_phone: kosongkanStrip(f.contact_cc_phone),
      // Tanggal paling awal tetap disimpan di kolomnya sendiri: daftar
      // quotation memakainya, dan membiarkannya berarti tidak ada tempat
      // lain yang perlu ikut berubah.
      event_date: tanggalRapi[0] ?? null,
      event_days: tanggalRapi.length > 0 ? tanggalRapi.length : null,
      event_type: kosongkanStrip(f.event_type),
      event_category: f.event_category ?? null,
      event_time: kosongkanStrip(f.event_time),
      depart_time: f.order_type === "retail" && f.depart_time ? f.depart_time.replace(":", ".").padStart(5, "0") : null,
      guest_count: bacaJumlahTamu(f.guest_count) ?? null,
      fnb_planner: kosongkanStrip(f.fnb_planner),
      venue: kosongkanStrip(f.venue),
      order_type: f.order_type ?? null,
      notes: kosongkanStrip(f.notes),
      kitchen_notes: kosongkanStrip(f.catatan_dapur),
      subtotal: total.subtotal.toFixed(2),
      service_charge_percent: f.service_charge_percent && !layananNominal
        ? d(f.service_charge_percent).toFixed(2)
        : null,
      service_charge_minimum: (() => {
        const m = uraikanRupiah(f.service_charge_minimum);
        return !layananNominal && m && m.gt(0) && f.service_charge_percent ? m.toFixed(2) : null;
      })(),
      service_charge_flat: layananNominal ? layananNominal.toFixed(2) : null,
      service_charge_label: layananNominal ? kosongkanStrip(f.service_charge_label) : null,
      service_charge_amount: total.service_charge_amount.toFixed(2),
      pb1_enabled: f.pb1_enabled,
      pb1_percent: f.pb1_enabled ? d(f.pb1_percent ?? 10).toFixed(2) : null,
      pb1_amount: total.pb1_amount.toFixed(2),
      ppn_percent: persenPpn ? persenPpn.toFixed(2) : null,
      ppn_amount: total.ppn_amount.toFixed(2),
      delivery_amount: total.delivery_amount.toFixed(2),
      grand_total: total.grand_total.toFixed(2),
      // Kosong berarti memakai penandatangan pertama saat dicetak, bukan
      // tanpa tanda tangan.
      signatory_id: f.signatory_id ? BigInt(f.signatory_id) : null,
      show_payment_terms: f.show_payment_terms,
      payment_terms: f.show_payment_terms ? f.payment_terms || null : null,
      updated_at: new Date(),
    },
  };
}

/**
 * Membaca isian pax: bilangan bulat tidak negatif, atau null.
 *
 * KOSONG BERARTI TIDAK DIISI, bukan nol orang. Nol yang tersimpan akan
 * tercetak di lembar dapur sebagai "0", dan itu terbaca sebagai perintah
 * untuk tidak memasaknya.
 */
export function bacaPax(nilai: string | undefined): number | null {
  const teks = String(nilai ?? "").trim();
  if (teks === "") return null;

  const angka = uraikanJumlah(teks);
  if (angka === null || angka.isNegative() || !angka.isInteger()) return null;

  return angka.toNumber();
}

/**
 * Pengali pax, dengan aturan yang SAMA PERSIS dengan paksBaris di
 * lib/uang.ts: kosong atau nol berarti satu.
 *
 * Dua tempat menghitung nilai baris — rumus dokumen di lib/uang.ts dan
 * angka yang DISIMPAN di sini. Keduanya harus memperlakukan pax kosong
 * dengan cara yang sama; kalau tidak, dokumen menagih angka yang tidak
 * sama dengan jumlah rinciannya sendiri.
 */
function paksSiap(pax: number | null): Decimal {
  return pax === null || pax === 0 ? d(1) : d(pax);
}

/** Baris item siap simpan, beserta daftar nama sub-itemnya. */
export function barisUntukDisimpan(items: BarisSiap[]) {
  return items.map((b) => ({
    induk: {
      product_id: b.product_id ? BigInt(b.product_id) : null,
      package_id: b.package_id ? BigInt(b.package_id) : null,
      menu_id: b.menu_id ? BigInt(b.menu_id) : null,
      item_name: b.item_name,
      note: b.catatan?.trim() || null,
      kind: b.jenis === "alat" ? "alat" : null,
      equipment_id: b.jenis === "alat" && b.equipment_id ? BigInt(b.equipment_id) : null,
      // Satuan baku huruf kecil (D-199): "Pax"/"pax" tidak lagi bercampur di cetakan.
      unit: rapikanSatuan(b.unit) || null,
      day: b.dayD.toFixed(2),
      qty: b.qtyD.toFixed(2),
      // Pengali nilai barisnya, lihat subtotal di bawah.
      pax: b.paxAngka,
      price: b.priceD.toFixed(2),
      // Hari x qty x pax x harga satuan. Pax kosong berarti satu, jadi
      // dokumen yang terbit sebelum kolom ini ada bernilai sama persis.
      subtotal: (
        b.is_compliment
          ? d(0)
          : b.dayD.times(b.qtyD).times(paksSiap(b.paxAngka)).times(b.priceD)
      ).toFixed(2),
      is_compliment: b.is_compliment,
      charge_service: b.charge_service,
      charge_pb1: b.charge_pb1,
      charge_ppn: b.charge_ppn,
      session_date: b.sesi_tanggal ? new Date(`${b.sesi_tanggal}T00:00:00Z`) : null,
      session_label: b.sesi_jenis || null,
      session_time: b.sesi_jam || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
    anak: b.anakSiap
      .filter((a) => a.item_name.trim() !== "")
      .map((a) => ({
        item_name: a.item_name.trim(),
        unit: rapikanSatuan(a.unit) || null,
        // Hari DISIMPAN juga di barisnya sendiri, bukan hanya dipakai saat
        // menghitung. Baris yang tersimpan berhari 1 sementara nilainya
        // sudah dikali tiga adalah baris yang angkanya tidak menjelaskan
        // nilainya sendiri.
        day: a.dayD.toFixed(2),
        qty: a.qtyD.toFixed(2),
        pax: a.pax,
        price: a.priceD.toFixed(2),
        menu_id: a.menu_id ? BigInt(a.menu_id) : null,
        swapped_from_menu_id: a.swapped_from_menu_id ? BigInt(a.swapped_from_menu_id) : null,
        note: a.catatan?.trim() || null,
        // Compliment menurun dari induknya; hari sudah diselesaikan di atas.
        subtotal: (
          b.is_compliment
            ? d(0)
            : a.dayD.times(a.qtyD).times(paksSiap(a.pax)).times(a.priceD)
        ).toFixed(2),
      })),
  }));
}

/** Membaca muatan JSON dari formulir. */
export function bacaMuatan(data: FormData): unknown | null {
  try {
    return JSON.parse(String(data.get("muatan") ?? ""));
  } catch {
    return null;
  }
}

/**
 * Mengubah galat menjadi satu kalimat yang layak dibaca pengguna.
 *
 * Galat yang dilempar sendiri oleh aturan bisnis sudah berupa kalimat utuh —
 * itu yang ditampilkan. Galat dari Prisma atau jaringan panjang dan penuh
 * istilah, jadi diganti kalimat umum.
 *
 * Yang panjang itu WAJIB tetap dicatat ke log server. Pernah terjadi seluruh
 * tagihan baru gagal disimpan di produksi, dan satu-satunya petunjuk yang
 * sampai ke layar hanyalah "Tagihan gagal disimpan" — sebabnya, kalimat
 * Prisma yang menjelaskan persoalannya dibuang tanpa dicatat di mana pun.
 */
export function pesanGagal(galat: unknown, cadangan: string): { pesan: string } {
  if (galat instanceof Error && galat.message.length < 250) {
    return { pesan: galat.message };
  }

  console.error(cadangan, galat);
  return { pesan: cadangan };
}
