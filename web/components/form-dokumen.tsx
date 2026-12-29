"use client";

import {
  ArrowDown,
  Armchair,
  CalendarPlus,
  Handshake,
  MessageCircle,
  Repeat2,
  Users,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Calculator,
  CalendarRange,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Copy,
  CornerDownRight,
  Gift,
  GripVertical,
  LoaderCircle,
  MessageSquareText,
  MoreHorizontal,
  PartyPopper,
  Pencil,
  Redo2,
  Plus,
  Search,
  Trash2,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import Link from "@/components/ui/intent-link";
import { unstable_rethrow } from "next/navigation";
import { useActionState, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";

import { BagianForm } from "@/components/halaman";
import { DialogPelanggan } from "@/app/(aplikasi)/pelanggan/dialog-pelanggan";
import { DrafTertunda } from "@/components/draf-tertunda";
import { PERLU_DIPERBARUI } from "@/components/info-pembaruan";
import { izinkanMuatUlang, JagaTinggalkan } from "@/components/jaga-tinggalkan";
import { KartuDaftarMenu, type DataMenuBaru } from "@/components/kartu-daftar-menu";
import { PaletMenu } from "@/components/palet-menu";
import { PilihCari } from "@/components/pilih-cari";
import { PilihDropdown } from "@/components/pilih-dropdown";
import { TeksSyarat } from "@/components/teks-syarat";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { IsianRupiah } from "@/components/isian-rupiah";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type BarisTanggalForm, tanggalKosong } from "@/lib/bentuk-form";
import { labelPelanggan } from "@/lib/kontak";
import { isiTanggalDiAntara, jumlahHariAcara } from "@/lib/tanggal";
import { sambungCatatan, tampakCatatan, teksCatatan } from "@/lib/catatan-dapur";
import { judulHariBerikutnya } from "@/lib/hari-berikutnya";
import { BAWAAN_PPN_ALAT, bisaJadiAlat, centangPajakAlat, jadikanAlat, tampakAlat } from "@/lib/sewa-alat";
import { partnerFee, usulanPembulatan } from "@/lib/hitung/quotation";
import { pilihanJatuhTempo } from "@/lib/hitung/termin";
import { PilihanChip } from "@/components/pilihan-chip";
import { daftarkanMenuDariDokumen, kategoriMenuDariDokumen } from "@/app/(aplikasi)/menu/actions";
import { daftarkanAlatDariDokumen } from "@/app/(aplikasi)/peralatan/actions";
import { namaIsiBersih, peringkatIsi, posisiSisipIsi } from "@/lib/hitung/urutan-isi";
import { KANAL_LANGSUNG, SUMBER_ORDER } from "@/lib/hitung/rekanan";
import { JENIS_ACARA, tebakJenisAcara } from "@/lib/hitung/acara";
import { ISTILAH, JENIS_PESANAN, labelPpn } from "@/lib/istilah";
import { KATEGORI_MENU, type KategoriMenu } from "@/lib/menu";
import { JENIS_SESI, labelSesi, tanggalSesiPendek } from "@/lib/sesi";
import { banyakBagian, type BagianSyarat, type JenisPesanan, rakitSyarat, tebakJenisPesanan, terminSaja } from "@/lib/syarat";
import { d, hitungTotalDokumen, rupiah, subtotalBaris, uraikanJumlah, uraikanRupiah } from "@/lib/uang";

import type { KeadaanDokumen, RincianGalat } from "@/lib/dokumen";
import { InputSaran } from "@/components/input-saran";
import { InputMenu, type OpsiMenu } from "@/components/input-menu";
import { rapikanTeks } from "@/lib/cari-mirip";
import type { SaranRiwayat } from "@/lib/pilihan-builder";
import { PilihTanggal } from "@/components/pilih-tanggal";
import { BIAYA_UMUM, JENIS_ACARA_UMUM, SATUAN_UMUM, satuanBerupaAngka, type SaranDokumen } from "@/lib/saran-dokumen";
import { bacaPilihan, kategoriKurang, susunIsi, togglePilihan, type SlotPaket } from "@/lib/slot-paket";
import { barisBenarKosong } from "@/lib/baris-kosong";
import { cn } from "@/lib/utils";
import { aturPenunjuk, daftarDraf, hapusDraf, penunjukDraf, sebabGagal, simpanDraf, waktuDraf, type Draf } from "@/lib/draf-lokal";
import { PilihJam, PilihRentangJam } from "@/components/pilih-jam";
import { jamPertama } from "@/lib/dapur-layar";
import { isiPratinjau, TombolPratinjau, type KopPratinjau } from "@/components/pratinjau-dokumen";

export type PilihanPelanggan = {
  id: string;
  nama: string;
  kode: string;
  contact_person: string | null;
  phone: string | null;
  /** Untuk pratinjau dokumen (D-080). */
  alamat?: string | null;
  /** Rekanan yang membawa customer ini (D-132) — usulan sumber order. */
  rekanan?: string | null;
};

export type PilihanPenandatangan = { id: string; nama: string };

/** Paket siap pakai untuk "Tambah dari paket" (isi = nama menu, tanpa biaya). */
export type PilihanPaket = {
  id: string;
  kode: string;
  nama: string;
  lini: string | null;
  harga: string;
  satuan: string;
  /** Penyajian buffet/stall → masuk dasar layanan perlengkapan; box tidak. */
  kenaLayanan: boolean;
  isi: { id: string; nama: string }[];
  /** Paket pilihan per kategori (D-082): buffet, coffee break, wedding. */
  slot: SlotPaket[];
  /** Harga pricelist sudah termasuk pajak & layanan (D-083). */
  nett?: boolean;
};

/** Menu untuk "Tukar" isi paket (kategori sama, D-040). Tanpa HPP. */
export type PilihanMenu = { id: string; nama: string; kategori: string | null };
/** Alat yang disewakan ke klien (D-209) — tanpa harga/sumber vendor. */
export type PilihanAlat = { id: string; nama: string; kategori: string; satuan: string; harga: string | null };

/** Tombol zona: mengisi persen & minimum layanan dan saran Delivery Fee (dari Angka Bisnis). */
/** Rekanan untuk isian sumber order; pct kosong = Partner Fee bawaan. */
export type OpsiRekanan = { id: string; label: string; sub?: string; pct: number | null };

export type AturanZona = { kunci: string; label: string; pct: number; min: number; delivery: number | null };

export type IsiAwal = {
  id?: string;
  /** Lead asal (D-047) — quotation baru ditautkan ke lead setelah disimpan. */
  lead_id?: string;
  /** Sumber order (D-137, quotation saja): langsung / rekanan / relasi / repeat + keterangannya. */
  order_source?: string;
  order_source_note?: string;
  partner_id?: string;
  /** Partner Fee order ini; kosong = ikut rekanan / bawaan Angka Bisnis. */
  partner_fee_pct?: string;
  customer_id: string;
  contact_person: string;
  contact_phone: string;
  /** Orang yang ikut di-CC (D-165); opsional, form lama boleh tidak mengirim. */
  contact_cc_name?: string;
  contact_cc_phone?: string;
  tanggal: string;
  tanggal_akhir: string;
  event_dates: BarisTanggalForm[];
  event_type: string;
  /** Jenis acara (D-163); event_type = nama acara. */
  event_category?: string;
  event_time: string;
  /** Jam berangkat dari Tiska (D-283), order retail; event_time = jam tiba di customer. */
  depart_time?: string;
  guest_count: string;
  fnb_planner: string;
  venue: string;
  /** Jenis pesanan (D-070): "" = belum dipilih (dokumen lama). */
  order_type?: "" | "event" | "retail";
  notes: string;
  /** Catatan untuk dapur & tim (D-212) — hanya di PO to Kitchen. */
  catatan_dapur: string;
  service_charge_percent: string;
  /** Minimum layanan perlengkapan (Rp). Kosong = tanpa minimum. */
  service_charge_minimum: string;
  /** Layanan nominal tetap + keterangan tercetak (D-215); terisi → persen & minimum tidak dipakai. */
  service_charge_flat: string;
  service_charge_label: string;
  delivery_amount: string;
  biaya_tambahan: BarisTambahanForm[];
  pb1_enabled: boolean;
  pb1_percent: string;
  /** Persen PPN baris sewa alat (Angka Bisnis / dokumen tersimpan). */
  ppn_percent?: string;
  signatory_id: string;
  /** Nomor PO customer. Hanya dipakai invoice. */
  po_reference: string;
  show_payment_terms: boolean;
  payment_terms: string;
  items: BarisForm[];
};

export type BarisForm = {
  kunci: string;
  product_id: string;
  /** Paket asal baris (dari "Tambah dari paket") — dasar HPP & penanda untung (D-038). */
  package_id?: string;
  /** Menu dapur yang dipilih dari saran nama (D-141); hilang begitu namanya diketik ulang. */
  menu_id?: string;
  /** Berapa hari baris ini disajikan. Kosong berarti satu. */
  day: string;
  item_name: string;
  unit: string;
  qty: string;
  /**
   * Berapa orang yang dilayani baris ini. Kosong berarti tidak diisi, dan
   * lembar dapur menghitungnya sendiri dari hari dikali jumlah.
   *
   * TIDAK PERNAH ikut menghitung uang — lihat lib/dokumen.ts.
   */
  pax: string;
  price: string;
  is_compliment: boolean;
  /** Catatan di bawah menu (D-208). */
  catatan?: string;
  /** Baris section Sewa alat (D-209); kosong = menu. */
  jenis?: "alat";
  /** Alat dari daftar alat sewa (Peralatan) — kosong = ditulis sendiri. */
  equipment_id?: string;
  charge_service: boolean;
  charge_pb1: boolean;
  /** Sewa alat: kena PPN, bukan PBJT/layanan (D-039). */
  charge_ppn?: boolean;
  /** Sesi per hari (D-041): "2026-10-20", "Lunch", "11.00–13.00". */
  sesi_tanggal?: string;
  sesi_jenis?: string;
  sesi_jam?: string;
  /** Sesi tempat baris ini (UI saja). Nilai sesi_* di atas diisi dari sesinya saat simpan. */
  sesi_kunci?: string;
  children: {
    kunci: string;
    item_name: string;
    /** Kosong berarti mengikuti hari induknya. */
    day: string;
    unit: string;
    qty: string;
    pax: string;
    price: string;
    /** Menu yang disajikan & menu asli paket bila ditukar (D-040). */
    menu_id?: string;
    swapped_from_menu_id?: string;
    /** Catatan di bawah isi ini (20 Nov), tercetak miring seperti keterangan menu. */
    catatan?: string;
  }[];
};

/**
 * Satu baris biaya tambahan bernama, di luar service charge dan PB1 —
 * "Tim Servis utk Menu Buffet (1 orang)", "Tambahan Set-up & Layanan 1 Titik
 * VIP Buffet", dan seterusnya.
 */
export type BarisTambahanForm = {
  kunci: string;
  label: string;
  amount: string;
};

/** Satu sesi acara (D-041, alur "sesi dulu baru menu"): hari + jenis + jam. */
type SesiForm = { kunci: string; tanggal: string; jenis: string; jam: string };

export function tambahanKosong(): BarisTambahanForm {
  return { kunci: crypto.randomUUID(), label: "", amount: "" };
}

export function barisKosong(): BarisForm {
  return {
    kunci: crypto.randomUUID(),
    product_id: "",
    item_name: "",
    unit: "",
    day: "1",
    qty: "1",
    pax: "",
    price: "",
    is_compliment: false,
    charge_service: true,
    charge_pb1: true,
    children: [],
  };
}

const keadaanAwal: KeadaanDokumen = {};

/**
 * Kata-kata yang berbeda antara penawaran dan tagihan. Selain ini, kedua
 * formulir memang benar-benar sama — struktur item, service charge, PB1,
 * dan syarat pembayarannya identik.
 */
export type IstilahDokumen = {
  /** "penawaran" atau "tagihan" — dipakai di dalam kalimat. */
  kata: string;
  labelTanggal: string;
  labelTanggalAkhir: string;
  tombolSimpan: string;
  batalHref: string;
};

/** Seluruh keadaan form yang ikut draft otomatis (D-287). Isian baru yang tidak ada di `f` WAJIB ditambahkan di sini. */
type IsiDraf = {
  f: IsiAwal;
  sesiList: SesiForm[];
  pilihSyarat: Partial<JenisPesanan>;
  layananPersen: boolean;
  ppnAlat: boolean;
  jenisManual: boolean;
  adaCc: boolean;
};
type Pulih = { ke: number; draf: Draf<IsiDraf>; patokan: string };

type PropsFormDokumen = Omit<Parameters<typeof FormDokumenIsi>[0], "pulih" | "onPulihkan">;

/** Melanjutkan draft = form dipasang ulang dengan isian draft, supaya tidak ada sisa keadaan dari isian sebelumnya. */
export function FormDokumen(props: PropsFormDokumen) {
  const [pulih, setPulih] = useState<Pulih | null>(null);
  return (
    <FormDokumenIsi
      key={pulih?.ke ?? 0}
      {...props}
      pulih={pulih}
      onPulihkan={(draf, patokan) => setPulih((lama) => ({ ke: (lama?.ke ?? 0) + 1, draf, patokan }))}
    />
  );
}

function FormDokumenIsi({
  pemakai,
  pulih,
  onPulihkan,
  isiAwal,
  pelanggan: pelangganAwal,
  penandatangan,
  aksi,
  istilah,
  medanTambahan,
  pakaiReferensiPo = false,
  hariPelunasan,
  syaratInvoice,
  referensiPoContoh,
  quotationTerbuka = [],
  paket = [],
  menu: menuAwal = [],
  syarat = [],
  aturanZona = [],
  saran = SARAN_KOSONG,
  kop,
  sumber,
  hargaJual = [],
  alat = [],
}: {
  /** Id akun — draft otomatis disimpan terpisah per akun. */
  pemakai: string;
  pulih: Pulih | null;
  onPulihkan: (draf: Draf<IsiDraf>, patokan: string) => void;
  isiAwal: IsiAwal;
  pelanggan: PilihanPelanggan[];
  penandatangan: PilihanPenandatangan[];
  aksi: (
    sebelumnya: KeadaanDokumen,
    data: FormData,
  ) => Promise<KeadaanDokumen>;
  istilah: IstilahDokumen;
  /** Nilai tersembunyi yang ikut terkirim, misalnya asal penawaran. */
  medanTambahan?: Record<string, string>;
  /**
   * Memunculkan isian referensi PO.
   *
   * Disebut terang-terangan oleh halamannya, bukan ditebak dari istilah
   * dokumennya: menebaknya dari kata "invoice" akan diam-diam salah begitu
   * istilahnya berubah, dan kolomnya memang hanya ada di tabel invoices.
   */
  pakaiReferensiPo?: boolean;
  /** Invoice: termin pelunasan H-n acara — pilihan cepat & peringatan jatuh tempo (audit I1). */
  hariPelunasan?: number;
  /**
   * Invoice (D-284): S&K bawaan hanya bagian Termin Pembayaran; centang "versi lengkap" memakai `lengkap` (S&K
   * quotation asalnya) atau dirakit dari bagian standar. `termin` = cadangan bila teks tidak punya bagian termin.
   */
  syaratInvoice?: { lengkap: string | null; termin: string };
  referensiPoContoh?: string;
  /** Invoice baru tanpa quotation: quotation disetujui yang belum di-invoice, ditawarkan saat customernya dipilih (audit K2). */
  quotationTerbuka?: { id: string; nomor: string; idPelanggan: string; acara: string }[];
  paket?: PilihanPaket[];
  /** Menu untuk tombol "Tukar" isi paket (kategori sama). */
  menu?: PilihanMenu[];
  /** Bagian S&K untuk tombol "Isi S&K standar" (D-043). */
  syarat?: BagianSyarat[];
  aturanZona?: AturanZona[];
  /** Saran isian (D-069) dari data yang pernah dipakai. */
  saran?: SaranDokumen;
  /** Kop & tanda tangan untuk tombol Pratinjau (D-080). Tanpa ini tombolnya tidak tampil. */
  kop?: KopPratinjau;
  /** Isian "Order dari mana?" + Partner Fee (D-137). Hanya quotation; tidak tercetak ke klien. */
  sumber?: { rekanan: OpsiRekanan[]; feeBawaan: number };
  /** Harga jual katalog & yang pernah dipakai, untuk saran nama baris (D-141). */
  hargaJual?: SaranRiwayat[];
  /** Daftar alat sewa untuk section Sewa alat (D-209). */
  alat?: PilihanAlat[];
}) {
  // Draft hanya boleh hilang setelah server memastikan dokumennya tersimpan; kegagalan lain mengembalikan pesan,
  // bukan menjatuhkan form beserta isinya (kejadian 29 Des 2026).
  const setelahTersimpan = useRef(() => {});
  const [keadaan, kirim, sedangKirim] = useActionState(async (sebelumnya: KeadaanDokumen, data: FormData): Promise<KeadaanDokumen> => {
    try {
      return await aksi(sebelumnya, data);
    } catch (galat) {
      const sebab = sebabGagal(galat, navigator.onLine);
      if (sebab === "tersimpan") setelahTersimpan.current();
      unstable_rethrow(galat);
      if (sebab === "aplikasi-baru") {
        window.dispatchEvent(new Event(PERLU_DIPERBARUI));
        return { pesan: "Belum tersimpan: Tiska Ops baru saja diperbarui. Isian Anda aman sebagai draft. Tekan “Perbarui sekarang”, lalu simpan lagi." };
      }
      if (sebab === "koneksi")
        return { pesan: `Koneksi terputus saat menyimpan. Isian Anda aman sebagai draft. Setelah internet kembali, cek dulu daftar ${istilah.kata}; kalau belum ada, simpan lagi.` };
      return { pesan: "Belum tersimpan. Isian Anda aman sebagai draft. Coba simpan lagi; kalau tetap gagal, masuk ulang ke Tiska Ops lalu lanjutkan draft ini." };
    }
  }, keadaanAwal);
  // Daftar menu bisa bertambah kategori dari form (D-159) — disimpan di sini supaya semua baris ikut tahu.
  const [menu, setMenu] = useState(menuAwal);
  // Cek rekap sebelum simpan (D-143): setiap submit (tombol atau Enter) dibelokkan ke dialog
  // rekap; baru tersimpan setelah "Ya, simpan".
  const refForm = useRef<HTMLFormElement>(null);
  const lolosCek = useRef(false);
  const [bukaCek, setBukaCek] = useState(false);
  // Slot tombol di kanan judul halaman (D-157): halaman menaruh <SlotAksiDokumen />, form mengisinya lewat portal.
  const [slotAksi, setSlotAksi] = useState<HTMLElement | null>(null);
  useEffect(() => {
    // Elemen milik halaman (di luar komponen ini) — dicari sekali setelah tampil.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSlotAksi(document.getElementById("aksi-dokumen"));
  }, []);

  // Formulir tidak pernah dibuka dalam keadaan tanpa baris sama sekali —
  // baris kosong pertama disiapkan di sini supaya halaman baru langsung
  // bisa diketik tanpa menekan "Tambah baris" lebih dulu.
  // Sesi diturunkan dari baris lama: tiap kombinasi tanggal+jenis+jam = satu sesi.
  const [awal] = useState(() => {
    const sesi: SesiForm[] = [];
    const items = isiAwal.items.map((b) => {
      if (!b.sesi_tanggal && !b.sesi_jenis && !b.sesi_jam) return b;
      const s = { tanggal: b.sesi_tanggal ?? "", jenis: b.sesi_jenis ?? "", jam: b.sesi_jam ?? "" };
      let ada = sesi.find((x) => x.tanggal === s.tanggal && x.jenis === s.jenis && x.jam === s.jam);
      if (!ada) sesi.push((ada = { kunci: `s${sesi.length}`, ...s }));
      return { ...b, sesi_kunci: ada.kunci };
    });
    return { sesi, items };
  });
  const isiPulih = pulih?.draf.isi;
  const [sesiList, setSesiList] = useState<SesiForm[]>(isiPulih?.sesiList ?? awal.sesi);
  const [f, setF] = useState<IsiAwal>(() => isiPulih?.f ?? ({
    ...isiAwal,
    // Dokumen lama tanpa jenis pesanan (D-070): ditebak dari barisnya — ada baris
    // kena layanan = event, selain itu retail. Dokumen baru wajib dipilih.
    order_type: isiAwal.order_type || (isiAwal.items.length ? (isiAwal.items.some((b) => b.charge_service) ? "event" : "retail") : ""),
    // Kunci tetap (bukan UUID acak) — dirender di data-kunci-baris, harus sama di server & browser.
    items: awal.items.length > 0 ? awal.items : [{ ...barisKosong(), kunci: "baris-awal" }],
  }));
  const jenis = f.order_type ?? "";
  const retail = jenis === "retail";
  const jamTiba = jamPertama(f.event_time);

  /* ---------- Galat beralamat (16 Nov 2026) ----------
     Server mengirim daftar isian yang menahan simpan beserta baris/isi/kolomnya. Tiap butir punya tombol "Lihat";
     butir yang barisnya sudah diubah sejak galat muncul ditandai "sudah diubah" (tanda merahnya hilang), supaya
     pengguna tahu mana yang tersisa sebelum menekan simpan lagi. */
  const tandaGalat = (r: RincianGalat) =>
    r.kunciBaris
      ? JSON.stringify(f.items.find((b) => b.kunci === r.kunciBaris) ?? null)
      : JSON.stringify((f as unknown as Record<string, unknown>)[r.kolom ?? ""] ?? null);
  const [jejakGalat, setJejakGalat] = useState<{ dari: KeadaanDokumen; tanda: string[] }>({ dari: keadaanAwal, tanda: [] });
  // Keadaan baru dari server → potret baris yang disebut (state turunan saat render, bukan efek).
  if (jejakGalat.dari !== keadaan) setJejakGalat({ dari: keadaan, tanda: (keadaan.rincian ?? []).map(tandaGalat) });
  const rincianGalat = (keadaan.rincian ?? []).map((r, n) => ({ ...r, masih: jejakGalat.tanda[n] === tandaGalat(r) }));
  const barisGalat = new Set(rincianGalat.filter((r) => r.masih && r.kunciBaris).map((r) => r.kunciBaris as string));
  const isiGalat = new Set(rincianGalat.filter((r) => r.masih && r.kunciIsi).map((r) => r.kunciIsi as string));

  /** Bawa layar ke isian yang salah: baris/isi menyala merah sebentar dan kursor masuk ke kolomnya. */
  function tunjukGalat(r: RincianGalat) {
    const kurangi = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const isi = r.kunciIsi ? document.querySelector<HTMLElement>(`[data-kunci-isi="${r.kunciIsi}"]`) : null;
    const wadah = isi ?? (r.kunciBaris ? document.querySelector<HTMLElement>(`[data-kunci-baris="${r.kunciBaris}"]`) : null);
    const kolomEl = r.kolom ? document.getElementById(r.kolom) : null;
    const sasaran = wadah ?? kolomEl;
    if (!sasaran) {
      const n = LANGKAH_GALAT[r.kolom ?? ""];
      if (n !== undefined) lompat(n);
      return;
    }
    sasaran.scrollIntoView?.({ block: "center", behavior: kurangi ? "auto" : "smooth" });
    sasaran.animate?.(
      [{ boxShadow: "0 0 0 3px color-mix(in oklab, var(--destructive) 55%, transparent)" }, { boxShadow: "0 0 0 3px transparent" }],
      { duration: 2200, easing: "ease-out" },
    );
    const kotak = wadah
      ? wadah.querySelector<HTMLElement>((isi ? PEMILIH_ISI : PEMILIH_BARIS)[r.kolom ?? ""] ?? (isi ? "input" : "[data-nama-baris]"))
      : kolomEl;
    kotak?.focus({ preventScroll: true });
  }

  /* ---------- Urungkan / ulangi untuk Menu & harga (D-070) ----------
     Riwayat daftar baris. Ketikan beruntun (<1,2 dtk) digabung jadi satu
     langkah; aksi (hapus, tukar, tambah, pindah) selalu langkah sendiri. */
  // Satu langkah = daftar baris + sesi + biaya tambahan (16 Nov: hapus/tambah sesi & biaya tambahan ikut bisa diurungkan).
  type Langkah = { items: BarisForm[]; sesi: SesiForm[]; tambahan: BarisTambahanForm[] };
  const [riwayat, setRiwayat] = useState<{ lalu: Langkah[]; depan: Langkah[]; waktu: number }>({ lalu: [], depan: [], waktu: 0 });
  const kini_ = (): Langkah => ({ items: f.items, sesi: sesiList, tambahan: f.biaya_tambahan });
  function catat(gabung = false) {
    const kini = waktuSekarang();
    const ini = kini_();
    setRiwayat((r) => (gabung && kini - r.waktu < 1200 ? { ...r, waktu: kini } : { lalu: [...r.lalu.slice(-59), ini], depan: [], waktu: gabung ? kini : 0 }));
  }
  function pakaiLangkah(l: Langkah) {
    setSesiList(l.sesi);
    setF((lama) => ({ ...lama, items: l.items, biaya_tambahan: l.tambahan }));
  }
  function urungkan() {
    const sebelum = riwayat.lalu[riwayat.lalu.length - 1];
    if (!sebelum) return;
    setRiwayat({ lalu: riwayat.lalu.slice(0, -1), depan: [kini_(), ...riwayat.depan], waktu: 0 });
    pakaiLangkah(sebelum);
  }
  function ulangi() {
    const sesudah = riwayat.depan[0];
    if (!sesudah) return;
    setRiwayat({ lalu: [...riwayat.lalu, kini_()], depan: riwayat.depan.slice(1), waktu: 0 });
    pakaiLangkah(sesudah);
  }
  // Toast & pintasan keyboard memanggil versi terbaru (bukan salinan saat toast dibuat).
  const urungkanRef = useRef(urungkan);
  const ulangiRef = useRef(ulangi);
  useEffect(() => {
    urungkanRef.current = urungkan;
    ulangiRef.current = ulangi;
  });
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!(e.metaKey || e.ctrlKey) || (k !== "z" && k !== "y")) return;
      const el = document.activeElement as HTMLElement | null;
      // Di dalam kotak isian, ⌘Z bawaan browser mengurungkan ketikan.
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      e.preventDefault();
      if (k === "y" || e.shiftKey) ulangiRef.current();
      else urungkanRef.current();
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);
  const beritahu = (teks: string) => toast(teks, { action: { label: "Batalkan", onClick: () => urungkanRef.current() } });
  function pilihJenis(j: "event" | "retail") {
    const adaLayanan = f.items.some((b) => b.charge_service) || Boolean(f.service_charge_percent.trim());
    if (j === "retail") catat();
    setF((lama) => ({
      ...lama,
      order_type: j,
      // Retail = dibuat & dikirim, tanpa set-up → layanan perlengkapan tidak berlaku.
      ...(j === "retail" ? { service_charge_percent: "", service_charge_minimum: "", items: lama.items.map((b) => ({ ...b, charge_service: false })) } : {}),
    }));
    if (j === "retail" && adaLayanan) toast.info("Layanan perlengkapan dimatikan: pesanan retail tanpa set-up buffet/stall.");
  }

  function ubah<K extends keyof IsiAwal>(kunci: K, nilai: IsiAwal[K]) {
    setF((lama) => ({ ...lama, [kunci]: nilai }));
  }

  /** aksi: undefined = ketikan (digabung), "" = aksi tanpa notifikasi, teks = aksi + notifikasi "Batalkan". */
  function ubahBaris(index: number, perubahan: Partial<BarisForm>, aksi?: string) {
    catat(aksi === undefined);
    setF((lama) => ({
      ...lama,
      items: lama.items.map((b, i) => (i === index ? { ...b, ...perubahan } : b)),
    }));
    if (aksi) beritahu(aksi);
  }

  function ubahTanggal(index: number, tanggal: string) {
    setF((lama) => ({
      ...lama,
      event_dates: lama.event_dates.map((b, i) => (i === index ? { ...b, tanggal } : b)),
    }));
  }

  function ubahTambahan(index: number, perubahan: Partial<BarisTambahanForm>) {
    setF((lama) => ({
      ...lama,
      biaya_tambahan: lama.biaya_tambahan.map((b, i) =>
        i === index ? { ...b, ...perubahan } : b,
      ),
    }));
  }

  // Total dihitung ulang setiap ketikan memakai rumus yang sama persis dengan
  // yang dipakai server. Angka ini hanya untuk dilihat — yang disimpan tetap
  // hasil hitungan server.
  // Customer yang dibuat dari builder (audit C1) langsung ikut daftar tanpa muat ulang halaman.
  const [pelangganBaru, setPelangganBaru] = useState<PilihanPelanggan[]>([]);
  const [tambahPelanggan, setTambahPelanggan] = useState<string | null>(null);
  const pelanggan = useMemo(() => [...pelangganAwal, ...pelangganBaru], [pelangganAwal, pelangganBaru]);
  const opsiPelanggan = useMemo(
    () => pelanggan.map((p) => ({ id: p.id, label: labelPelanggan({ nama: p.nama, kode: p.kode, pic: p.contact_person }) })),
    [pelanggan],
  );

  function pilihPelanggan(idBaru: string, tambahan?: PilihanPelanggan) {
    const dipilih = tambahan ?? pelanggan.find((x) => x.id === idBaru);

    setF((lama) => {
      const sebelumnya = pelanggan.find((x) => x.id === lama.customer_id);

      /* Mengganti customer harus ikut mengganti kontaknya —
         sebelumnya tidak, karena kolomnya hanya diisi kalau masih
         kosong, sehingga kontak customer PERTAMA menempel terus.
         Tetapi ketikan sendiri juga tidak boleh hilang: sebuah
         acara bisa saja ditangani orang lain, bukan PIC yang
         tercatat di data customer.
         Pembedanya: isian yang masih sama persis dengan bawaan
         customer sebelumnya berarti belum disentuh siapa pun. */
      const ikut = (
        sekarang: string,
        bawaanLama: string | null | undefined,
        bawaanBaru: string | null | undefined,
      ) =>
        sekarang === "" || sekarang === (bawaanLama ?? "")
          ? (bawaanBaru ?? "")
          : sekarang;

      return {
        ...lama,
        customer_id: idBaru,
        contact_person: ikut(
          lama.contact_person,
          sebelumnya?.contact_person,
          dipilih?.contact_person,
        ),
        contact_phone: ikut(
          lama.contact_phone,
          sebelumnya?.phone,
          dipilih?.phone,
        ),
        // Customer bawaan rekanan → usulan sumber order, hanya bila belum diisi.
        ...(sumber && !lama.order_source && dipilih?.rekanan ? { order_source: "rekanan", partner_id: dipilih.rekanan } : {}),
      };
    });
  }

  // Jenis pesanan untuk S&K: tebakan dari rincian, bisa ditimpa sales.
  const [pilihSyarat, setPilihSyarat] = useState<Partial<JenisPesanan>>(isiPulih?.pilihSyarat ?? {});
  const tebakan = tebakJenisPesanan(f.items);
  const jenisSyarat: JenisPesanan = {
    buffetStall: pilihSyarat.buffetStall ?? tebakan.buffetStall,
    box: pilihSyarat.box ?? tebakan.box,
    setMenu: pilihSyarat.setMenu ?? false,
  };

  // Tanggal acara yang sah & urut, untuk pilihan hari di sesi baris.
  const tanggalAcaraIsi = useMemo(
    () => [...new Set(f.event_dates.map((b) => b.tanggal).filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t)))].sort(),
    [f.event_dates],
  );

  // Baris diurutkan per sesi (urutan sesi, lalu "tanpa sesi"); nilai sesi_* diisi dari
  // sesinya — satu sumber, jadi mengubah jam sesi langsung berlaku ke semua menunya.
  const urutSesi = useMemo(() => new Map(sesiList.map((s, k) => [s.kunci, k])), [sesiList]);
  const posisiSesi = (b: BarisForm) => urutSesi.get(b.sesi_kunci ?? "") ?? sesiList.length;
  const urutan = f.items.map((_, i) => i).sort((a, b) => posisiSesi(f.items[a]) - posisiSesi(f.items[b]) || a - b);
  // Baris Sewa alat (D-209) punya section sendiri; nomor menu tidak ikut menghitungnya.
  const urutanMenu = urutan.filter((i) => f.items[i].jenis !== "alat");
  const urutanAlat = f.items.map((_, i) => i).filter((i) => f.items[i].jenis === "alat");
  // Daftar alat sewa di form ini — bertambah saat alat tulis sendiri disimpan ke daftar (D-218).
  const [daftarAlat, setDaftarAlat] = useState(alat);
  // Layanan (D-215): nominal + keterangan (cara tim menagih selama ini) atau dihitung dari persen per lokasi.
  const [layananPersen, setLayananPersen] = useState(() => isiPulih?.layananPersen ?? (Boolean(isiAwal.service_charge_percent?.trim()) && !isiAwal.service_charge_flat?.trim()));
  // PPN sewa alat: satu saklar per dokumen, seperti PBJT (D-211, Mas Reza: "dikasih pilihan aja seperti PB1").
  const [ppnAlat, setPpnAlat] = useState(
    () =>
      isiPulih?.ppnAlat ??
      (isiAwal.items.some((b) => b.jenis === "alat") ? isiAwal.items.some((b) => b.jenis === "alat" && b.charge_ppn) : BAWAAN_PPN_ALAT),
  );
  const itemsSesi = urutan.map((i) => {
    const b = f.items[i];
    const s = sesiList[urutSesi.get(b.sesi_kunci ?? "") ?? -1];
    // Acara satu hari: tanggal sesi selalu tanggal acara (pilihannya tidak ditampilkan).
    const tanggal = s ? (tanggalAcaraIsi.length === 1 ? tanggalAcaraIsi[0] : s.tanggal) : "";
    return { ...b, sesi_tanggal: tanggal || undefined, sesi_jenis: s?.jenis || undefined, sesi_jam: s?.jam || undefined };
  });

  const total = useMemo(
    () =>
      hitungTotalDokumen({
        items: f.items.map((b) => ({
          day: uraikanJumlah(b.day) ?? 1,
          qty: uraikanJumlah(b.qty) ?? 0,
          pax: uraikanJumlah(b.pax) ?? null,
          price: uraikanRupiah(b.price) ?? 0,
          is_compliment: b.is_compliment,
          charge_service: b.charge_service,
          charge_pb1: b.charge_pb1,
          charge_ppn: b.charge_ppn ?? false,
          children: b.children.map((a) => ({
            day: uraikanJumlah(a.day) ?? uraikanJumlah(b.day) ?? 1,
            qty: uraikanJumlah(a.qty) ?? 0,
            pax: uraikanJumlah(a.pax) ?? null,
            price: uraikanRupiah(a.price) ?? 0,
          })),
        })),
        service_charge_percent: f.service_charge_percent || null,
        service_charge_minimum: uraikanRupiah(f.service_charge_minimum) ?? null,
        service_charge_flat: uraikanRupiah(f.service_charge_flat) ?? null,
        pb1_enabled: f.pb1_enabled,
        pb1_percent: f.pb1_percent || 10,
        ppn_percent: f.items.some((b) => b.charge_ppn) ? f.ppn_percent || null : null,
        delivery_amount: uraikanRupiah(f.delivery_amount) ?? 0,
        biaya_tambahan: f.biaya_tambahan.map((b) => ({
          label: b.label,
          amount: uraikanRupiah(b.amount) ?? 0,
        })),
      }),
    [
      f.items,
      f.service_charge_percent,
      f.service_charge_minimum,
      f.service_charge_flat,
      f.pb1_enabled,
      f.pb1_percent,
      f.ppn_percent,
      f.delivery_amount,
      f.biaya_tambahan,
    ],
  );

  const isiDokumen = () => isiPratinjau({ ...f, items: itemsSesi }, total, kop!, pelanggan);

  // Rincian di ringkasan kanan — label resmi lib/istilah, hanya yang ada nilainya.
  const rincianTotal: [string, string][] = [
    ["Subtotal", rupiah(total.subtotal)],
    ...(total.pb1_amount.gt(0) ? [[ISTILAH.pajak, rupiah(total.pb1_amount)] as [string, string]] : []),
    ...(total.service_charge_amount.gt(0) ? [["Layanan", rupiah(total.service_charge_amount)] as [string, string]] : []),
    ...(total.ppn_amount.gt(0) ? [["PPN sewa alat", rupiah(total.ppn_amount)] as [string, string]] : []),
    ...(total.delivery_amount.gt(0) ? [[ISTILAH.delivery, rupiah(total.delivery_amount)] as [string, string]] : []),
    ...(!total.biaya_tambahan_amount.isZero() ? [["Biaya tambahan", rupiah(total.biaya_tambahan_amount)] as [string, string]] : []),
  ];

  /* ---------- Satu halaman, tujuh bagian (D-068, D-069; Sewa alat D-209; Catatan dapur & tim D-212; Layanan & biaya digabung D-215) ----------
     Navigasi bagian menempel di atas: klik untuk meloncat, bagian yang sedang
     dibaca menyala, ✓ untuk bagian yang sudah terisi. */
  const [aktif, setAktif] = useState(0);
  const selesai = [
    Boolean(f.customer_id && f.tanggal && f.tanggal_akhir),
    Boolean(f.order_type) && f.event_dates.some((b) => b.tanggal.trim() !== ""),
    total.subtotal.gt(0) && f.items.some((b) => b.jenis !== "alat" && b.item_name.trim() !== ""),
    f.items.some((b) => b.jenis === "alat" && b.item_name.trim() !== ""),
    Boolean(f.catatan_dapur.trim()),
    Boolean(f.service_charge_percent.trim() || f.service_charge_flat.trim() || f.delivery_amount.trim()) || f.biaya_tambahan.length > 0,
    Boolean(f.payment_terms.trim() || f.notes.trim()),
  ];
  const lompat = (n: number) => document.getElementById(`bagian-${n}`)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const amati = new IntersectionObserver(
      (masuk) => {
        const terlihat = masuk.filter((m) => m.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (terlihat) setAktif(Number(terlihat.target.id.replace("bagian-", "")));
      },
      { rootMargin: "-120px 0px -55% 0px" },
    );
    TAHAP.forEach((_, n) => {
      const el = document.getElementById(`bagian-${n}`);
      if (el) amati.observe(el);
    });
    return () => amati.disconnect();
  }, []);
  // Galat dari server → gulir ke kotak daftar galat (isinya menunjuk tiap tempat lewat tombol "Lihat").
  useEffect(() => {
    if (keadaan.rincian?.length || keadaan.pesan) document.getElementById("galat-dokumen")?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [keadaan]);
  const saranJenis = saran.jenisAcara.length ? saran.jenisAcara : JENIS_ACARA_UMUM;
  // Jenis acara ikut tebakan nama sampai dipilih sendiri; dokumen yang sudah berjenis tidak ditimpa.
  const [jenisManual, setJenisManual] = useState(isiPulih?.jenisManual ?? Boolean(isiAwal.event_category));
  const [ubahSyarat, setUbahSyarat] = useState(false);
  // S&K tampil sebagai cuplikan (D-178): teks penuhnya ~4.000 px dan jarang dibaca ulang tiap membuat dokumen.
  const [lihatSyarat, setLihatSyarat] = useState(false);
  const barisSyarat = f.payment_terms.split("\n").filter((x) => x.trim()).length;
  // S&K pendek (mis. termin invoice) tampil utuh; hanya yang panjang dilipat.
  const lipatSyarat = barisSyarat > 12 && !lihatSyarat;
  const [adaCc, setAdaCc] = useState(isiPulih?.adaCc ?? Boolean(isiAwal.contact_cc_name?.trim() || isiAwal.contact_cc_phone?.trim()));

  /** Satu paket menjadi satu baris berharga + isi menunya sebagai sub-item tanpa harga. */
  function barisPaket(p: PilihanPaket): BarisForm {
    return {
      ...barisKosong(),
      package_id: p.id,
      item_name: `[${p.kode}] ${p.nama}`,
      unit: p.satuan,
      price: Number(p.harga).toLocaleString("id-ID"),
      charge_service: p.kenaLayanan && f.order_type !== "retail",
      // Paket pilihan (D-082): isi dimulai dari kategori "termasuk"; sisanya dipilih di baris.
      children: p.slot.length
        ? susunIsi([], p.slot, new Map(), (nama) => ({ kunci: crypto.randomUUID(), item_name: nama, day: "", unit: "", qty: "", pax: "", price: "" }))
        : p.isi.map((m) => ({ kunci: crypto.randomUUID(), item_name: m.nama, menu_id: m.id, day: "", unit: "", qty: "", pax: "", price: "" })),
    };
  }

  /**
   * Isi baris dari saran nama (D-141). Paket → baris paket utuh (hari, porsi, sesi tetap);
   * menu/katalog/riwayat → nama, satuan, harga jual terakhir bila ada, tertaut ke menu dapur.
   */
  function dariSaran(o: OpsiMenu, dasar: BarisForm): BarisForm {
    const p = o.jenis === "paket" ? paket.find((x) => x.id === o.id) : undefined;
    if (p) return { ...barisPaket(p), kunci: dasar.kunci, sesi_kunci: dasar.sesi_kunci, day: dasar.day, pax: dasar.pax };
    return {
      ...dasar,
      item_name: o.label,
      menu_id: o.menuId ?? undefined,
      product_id: "",
      ...(dasar.package_id ? { package_id: undefined, children: [] } : {}),
      unit: o.satuan || dasar.unit || "porsi",
      price: o.harga ? Number(o.harga).toLocaleString("id-ID") : dasar.price,
    };
  }

  /**
   * Sorot (D-155): layar ikut ke baris/sesi itu lalu baris menyala lembut satu warna (±1,8 dtk) dan nomornya
   * membesar sebentar — supaya jelas bagi pengguna mana yang baru dipindah/dituju. Web Animations API: tanpa CSS
   * tambahan, tidak mengubah tata letak. Gerak dimatikan bila pengguna memilih kurangi gerakan.
   */
  const sorot = (pemilih: string) =>
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(pemilih);
      if (!el) return;
      const kurangi = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView?.({ block: "center", behavior: kurangi ? "auto" : "smooth" });
      el.animate?.([{ backgroundColor: "color-mix(in oklab, var(--primary) 14%, transparent)" }, { backgroundColor: "transparent" }], { duration: 1800, easing: "ease-out" });
      if (!kurangi)
        el.querySelector<HTMLElement>("[data-nomor-baris]")?.animate?.(
          [{ transform: "scale(1.4)", backgroundColor: "var(--primary)", color: "var(--primary-foreground)" }, { transform: "scale(1)" }],
          { duration: 1000, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
        );
    }, 60);
  const sorotBaris = (kunci: string) => sorot(`[data-kunci-baris="${kunci}"]`);

  const fokusBaris = (kunci: string, pemilih: string) =>
    setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>(`[data-kunci-baris="${kunci}"] ${pemilih}`);
      el?.focus();
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 60);

  /**
   * Baris baru masuk di BAWAH (urut seperti dokumennya), tepat di atas kotak tambah.
   * Satu-satunya baris yang masih kosong diganti, bukan ditumpuk.
   */
  function sisipkan(baris: BarisForm, pemilih: string) {
    catat();
    setF((lama) => {
      const [a] = lama.items;
      const kosong = lama.items.length === 1 && !a.item_name.trim() && !a.price.trim() && a.children.length === 0;
      return { ...lama, items: kosong ? [baris] : [...lama.items, baris] };
    });
    fokusBaris(baris.kunci, pemilih);
  }

  /** Sisipkan baris kosong tepat di bawah baris ke-i (seperti insert row di spreadsheet), di sesi yang sama. */
  function sisipkanSetelah(i: number) {
    const baris: BarisForm = { ...barisKosong(), sesi_kunci: f.items[i]?.sesi_kunci, charge_service: f.order_type !== "retail" };
    catat();
    setF((lama) => ({ ...lama, items: [...lama.items.slice(0, i + 1), baris, ...lama.items.slice(i + 1)] }));
    fokusBaris(baris.kunci, "[data-nama-baris]");
    sorotBaris(baris.kunci);
  }

  function tambahDariSaran(o: OpsiMenu, sesiKunci?: string, komplimen = false) {
    // Compliment (D-197): harga menu tetap terisi supaya nilainya tercatat; mesin hitung menagih nol.
    const baris = { ...dariSaran(o, { ...barisKosong(), sesi_kunci: sesiKunci, charge_service: f.order_type !== "retail" }), is_compliment: komplimen };
    // Tanpa jumlah porsi nilainya tetap harga satu porsi — langsung minta porsinya.
    sisipkan(baris, '[aria-label^="Jumlah pax baris"]');
  }

  /** Sewa alat (D-209): baris section sendiri — kena PPN 11%, bukan PBJT & layanan (D-015); harga dari daftar alat. */
  function tambahAlat(o?: OpsiMenu, nama = "", komplimen = false) {
    const baris: BarisForm = {
      ...barisKosong(),
      jenis: "alat",
      item_name: o?.label ?? nama,
      equipment_id: o?.id,
      unit: o?.satuan ?? "",
      price: o?.harga ? Number(o.harga).toLocaleString("id-ID") : "",
      ...centangPajakAlat(ppnAlat),
      is_compliment: komplimen,
    };
    sisipkan(baris, o ? '[aria-label^="Qty alat"]' : '[aria-label^="Nama alat"]');
  }

  /** Baris "NOTED: …" (dulu belum ada tempat catatan) → kolom Catatan untuk dapur & tim (D-212); barisnya dihapus. */
  function pindahKeCatatanDapur(i: number) {
    const b = f.items[i];
    const teks = [teksCatatan(b.item_name), b.catatan?.trim()].filter(Boolean).join(" — ");
    catat();
    setF((lama) => {
      const items = lama.items.filter((_, x) => x !== i);
      return { ...lama, catatan_dapur: sambungCatatan(lama.catatan_dapur, teks), items: items.length ? items : [barisKosong()] };
    });
    beritahu(`Dipindah ke "Catatan untuk dapur & tim" (langkah 5)`);
    setTimeout(() => lompat(4), 80);
  }

  /** Nominal ⇄ persen (D-215): isian cara lain dikosongkan supaya hanya satu yang menentukan layanan. */
  function aturLayananPersen(persen: boolean) {
    catat();
    setLayananPersen(persen);
    setF((lama) => (persen ? { ...lama, service_charge_flat: "", service_charge_label: "" } : { ...lama, service_charge_percent: "", service_charge_minimum: "" }));
  }

  /** Biaya tambahan berlabel layanan (cara lama) → bagian Layanan (D-215). Keduanya tanpa PBJT, total tetap. */
  function pindahKeLayanan(i: number) {
    const b = f.biaya_tambahan[i];
    catat();
    setLayananPersen(false);
    setF((lama) => ({
      ...lama,
      service_charge_flat: b.amount,
      service_charge_label: b.label.trim(),
      service_charge_percent: "",
      service_charge_minimum: "",
      biaya_tambahan: lama.biaya_tambahan.filter((_, x) => x !== i),
    }));
    beritahu(`"${b.label.trim()}" dipindah ke Layanan — totalnya tetap`);
  }

  /** Alat tulis sendiri → daftar alat Peralatan (D-218); barisnya ikut tertaut, lain kali muncul sebagai saran. */
  async function daftarkanAlat(kunci: string) {
    const b = f.items.find((x) => x.kunci === kunci);
    if (!b) return;
    const hasil = await daftarkanAlatDariDokumen(b.item_name, b.unit, uraikanRupiah(b.price)?.toNumber() ?? null);
    if (!hasil.ok || !hasil.alat) return void toast.error(hasil.pesan);
    const a = hasil.alat;
    setDaftarAlat((l) => (l.some((x) => x.id === a.id) ? l : [...l, { id: a.id, nama: a.nama, kategori: a.kategori, satuan: a.satuan ?? "pc", harga: a.harga }]));
    setF((lama) => ({ ...lama, items: lama.items.map((x) => (x.kunci === kunci ? { ...x, equipment_id: a.id } : x)) }));
    toast.success(hasil.pesan);
  }

  /** Saklar PPN sewa alat (D-211): berlaku ke semua baris alat dokumen ini. */
  function aturPpnAlat(ppn: boolean) {
    catat();
    setPpnAlat(ppn);
    setF((lama) => ({ ...lama, items: lama.items.map((b) => (b.jenis === "alat" ? { ...b, ...centangPajakAlat(ppn) } : b)) }));
  }

  /** Baris menu yang ternyata alat/dekor → section Sewa alat (D-211): nilainya tetap, isi jadi catatan. */
  function jadikanAlatBaris(i: number) {
    const b = f.items[i];
    catat();
    setF((lama) => ({ ...lama, items: lama.items.map((x, y) => (y === i ? jadikanAlat(x, ppnAlat) : x)) }));
    beritahu(`"${b.item_name.trim() || "Baris"}" dipindah ke Sewa alat (langkah 4)`);
    setTimeout(() => sorotBaris(b.kunci), 80);
  }

  function tambahBaris(sesiKunci?: string, nama = "", komplimen = false) {
    const baris: BarisForm = { ...barisKosong(), item_name: nama, sesi_kunci: sesiKunci, charge_service: f.order_type !== "retail", is_compliment: komplimen };
    sisipkan(baris, nama ? '[aria-label^="Jumlah pax baris"]' : "[data-nama-baris]");
  }

  function tambahSesi() {
    const sesi: SesiForm = { kunci: crypto.randomUUID(), tanggal: "", jenis: "", jam: "" };
    catat();
    setSesiList((l) => [...l, sesi]);
    // Sesi pertama mengambil baris kosong bawaan supaya tidak tertinggal di "belum masuk sesi".
    setF((lama) => {
      const [b] = lama.items;
      const kosong = lama.items.length === 1 && !b.sesi_kunci && !b.item_name.trim() && !b.price.trim() && b.children.length === 0;
      return kosong ? { ...lama, items: [{ ...b, sesi_kunci: sesi.kunci }] } : lama;
    });
  }

  function hapusSesi(kunci: string) {
    const isi = f.items.filter((b) => b.sesi_kunci === kunci).length;
    catat();
    setSesiList((l) => l.filter((s) => s.kunci !== kunci));
    setF((lama) => ({ ...lama, items: lama.items.map((b) => (b.sesi_kunci === kunci ? { ...b, sesi_kunci: undefined } : b)) }));
    beritahu(isi ? `Sesi dihapus. ${isi} menu-nya pindah ke "Belum masuk sesi", tidak ikut terhapus.` : "Sesi dihapus");
  }

  function pakaiZona(z: AturanZona) {
    setF((lama) => ({
      ...lama,
      // Retail (D-070) tanpa layanan perlengkapan — lokasi hanya menentukan Delivery Fee.
      service_charge_percent: lama.order_type === "retail" || !layananPersen ? "" : String(z.pct).replace(".", ","),
      service_charge_minimum: lama.order_type === "retail" || !layananPersen ? "" : z.min.toLocaleString("id-ID"),
      // Mode nominal (D-215): minimum lokasi (S&K) jadi nominal awal — tetap bisa diubah.
      service_charge_flat: lama.order_type === "retail" || layananPersen ? "" : z.min.toLocaleString("id-ID"),
      // Ada baris buffet/stall → Delivery Fee tidak dikenakan (02-ATURAN-BISNIS §3).
      delivery_amount: z.delivery === null ? lama.delivery_amount : total.dasar_service_charge.gt(0) ? "0" : z.delivery.toLocaleString("id-ID"),
    }));
  }

  function usulkanPembulatan() {
    catat();
    setF((lama) => {
      const lain = lama.biaya_tambahan.filter((b) => b.label.trim().toLowerCase() !== "pembulatan");
      const yangLama = lama.biaya_tambahan.find((b) => b.label.trim().toLowerCase() === "pembulatan");
      const tanpaPembulatan = total.grand_total.minus(uraikanRupiah(yangLama?.amount ?? "") ?? 0);
      const usulan = usulanPembulatan(tanpaPembulatan);
      if (usulan.isZero()) return { ...lama, biaya_tambahan: lain };
      return {
        ...lama,
        biaya_tambahan: [...lain, { ...(yangLama ?? tambahanKosong()), label: "Pembulatan", amount: usulan.toNumber().toLocaleString("id-ID") }],
      };
    });
  }

  // Dihitung dengan aturan yang sama persis dengan yang dipakai server,
  // supaya angka di layar tidak pernah berbeda dari yang tersimpan.
  const jumlahHari = useMemo(
    () =>
      jumlahHariAcara(
        f.event_dates
          .map((b) => (b.tanggal ? new Date(b.tanggal) : null))
          .filter((x): x is Date => x !== null && !Number.isNaN(x.getTime())),
      ),
    [f.event_dates],
  );

  const labelSesiPendek = (s: SesiForm, k: number) =>
    [s.tanggal && tanggalAcaraIsi.length > 1 ? tanggalSesiPendek(s.tanggal) : "", s.jenis, s.jam].filter(Boolean).join(" · ") || `Sesi ${k + 1}`;

  // Saran nama baris (D-141): menu dapur (+ harga jual terakhirnya), katalog & menu yang pernah dijual, paket.
  const opsiBaris = useMemo<OpsiMenu[]>(() => {
    const perNama = new Map(hargaJual.map((r) => [rapikanTeks(r.nama), r]));
    const perMenu = new Map(hargaJual.filter((r) => r.menuId).map((r) => [r.menuId!, r]));
    const terpakai = new Set<string>();
    const o: OpsiMenu[] = [];
    for (const m of menu) {
      const r = perMenu.get(m.id) ?? perNama.get(rapikanTeks(m.nama));
      if (r) terpakai.add(rapikanTeks(r.nama));
      const kat = m.kategori ? (KATEGORI_MENU[m.kategori as KategoriMenu] ?? m.kategori) : null;
      o.push({ kunci: `m${m.id}`, jenis: "menu", id: m.id, label: m.nama, cari: [m.nama], sub: kat, harga: r?.harga, satuan: r?.satuan, menuId: m.id });
    }
    for (const [k, r] of perNama) {
      if (!terpakai.has(k)) o.push({ kunci: `r${k}`, jenis: r.katalog ? "katalog" : "riwayat", label: r.nama, cari: [r.nama], harga: r.harga, satuan: r.satuan, menuId: r.menuId });
    }
    for (const p of paket) {
      o.push({ kunci: `p${p.id}`, jenis: "paket", id: p.id, label: `[${p.kode}] ${p.nama}`, cari: [p.nama, p.kode], sub: p.isi.slice(0, 3).map((x) => x.nama).join(", ") || null, harga: Number(p.harga) ? p.harga : null, satuan: p.satuan });
    }
    return o;
  }, [menu, hargaJual, paket]);
  // Keterangan layanan (D-215): istilah resmi + label layanan yang pernah dipakai tim di Biaya tambahan.
  const saranLayanan = useMemo(() => [...new Set([ISTILAH.layanan, ...saran.biaya.filter((x) => /layanan|service/i.test(x))])], [saran.biaya]);
  // Biaya lain tanpa layanan & sewa alat/dekor — keduanya punya tempat sendiri (D-215, D-209); jangan ditawarkan di sini.
  const saranBiayaLain = useMemo(() => {
    const bukan = (x: string) => !/layanan|service|sewa|dekor/i.test(x);
    const lain = saran.biaya.filter(bukan);
    return lain.length ? lain : BIAYA_UMUM.filter(bukan);
  }, [saran.biaya]);
  const opsiAlat = useMemo<OpsiMenu[]>(
    () => daftarAlat.map((a) => ({ kunci: `a${a.id}`, jenis: "alat", id: a.id, label: a.nama, cari: [a.nama, a.kategori], sub: a.kategori, harga: a.harga, satuan: a.satuan })),
    [daftarAlat],
  );

  const bilahTambah = (sesiKunci?: string) => (
    // Alat dari daftar Peralatan ikut muncul di sini (D-211): dipilih → langsung ke section Sewa alat, bukan menu.
    <TambahMenu
      opsi={[...opsiBaris, ...opsiAlat]}
      onPilih={(o, k) => {
        if (o.jenis !== "alat") return tambahDariSaran(o, sesiKunci, k);
        tambahAlat(o, "", k);
        beritahu(`"${o.label}" masuk ke Sewa alat (langkah 4) — alat dicatat terpisah dari menu`);
      }}
      onBaru={(nama, k) => tambahBaris(sesiKunci, nama, k)}
    />
  );

  /** Naik/turun satu langkah di dalam sesinya (dipakai tombol di baris & panel kiri, D-155). */
  function geserBaris(i: number, arah: -1 | 1) {
    const b = f.items[i];
    const kelompok = urutan.filter((x) => posisiSesi(f.items[x]) === posisiSesi(b));
    const j = kelompok[kelompok.indexOf(i) + arah];
    if (j === undefined) return;
    catat();
    setF((lama) => {
      // Tukar dengan tetangga di sesi yang sama, bukan tetangga di larik.
      const items = [...lama.items];
      [items[i], items[j]] = [items[j], items[i]];
      return { ...lama, items };
    });
    // Layar ikut baris yang dipindah + kabar jelas nomor barunya.
    sorotBaris(b.kunci);
    beritahu(`Baris "${b.item_name.trim() || "baru"}" pindah ke nomor ${urutan.indexOf(j) + 1}`);
  }

  /** Duplikat baris tepat di bawahnya (isi & sub-item ikut, kunci baru). */
  function salinBaris(i: number) {
    const asal = f.items[i];
    const salinan: BarisForm = { ...asal, kunci: crypto.randomUUID(), children: asal.children.map((a) => ({ ...a, kunci: crypto.randomUUID() })) };
    catat();
    setF((lama) => ({ ...lama, items: [...lama.items.slice(0, i + 1), salinan, ...lama.items.slice(i + 1)] }));
    sorotBaris(salinan.kunci);
    beritahu(`Baris "${asal.item_name.trim() || "baru"}" diduplikat jadi nomor ${urutan.indexOf(i) + 2}`);
  }

  /**
   * Pesanan berhari-hari (D-217): baris berjudul hari ("[DAY 9] Minggu, 15 November 2026 - …") → baris hari berikutnya
   * tepat di bawahnya: nomor hari +1, tanggal acara berikutnya, qty/pax/harga ikut, isi menu dikosongkan (menu tiap hari beda).
   */
  function salinHariBerikutnya(i: number) {
    const asal = f.items[i];
    const nama = judulHariBerikutnya(asal.item_name, f.event_dates.map((b) => b.tanggal));
    if (!nama) return;
    const baru: BarisForm = {
      ...asal,
      kunci: crypto.randomUUID(),
      item_name: nama,
      menu_id: undefined,
      catatan: "",
      // Isi paket tetap isi paketnya; isi bebas dikosongkan untuk menu hari itu.
      children: asal.package_id ? asal.children.map((a) => ({ ...a, kunci: crypto.randomUUID() })) : [],
    };
    catat();
    setF((lama) => ({ ...lama, items: [...lama.items.slice(0, i + 1), baru, ...lama.items.slice(i + 1)] }));
    sorotBaris(baru.kunci);
    beritahu(`"${nama}" ditambahkan — isi menunya untuk hari itu`);
  }

  /** Seret-lepas di panel kiri: baris `dari` ditaruh di posisi baris `ke` (ikut sesinya). */
  function pindahKe(dari: string, ke: string) {
    if (dari === ke) return;
    const posDari = urutan.findIndex((x) => f.items[x].kunci === dari);
    const posKe = urutan.findIndex((x) => f.items[x].kunci === ke);
    if (posDari < 0 || posKe < 0) return;
    const turun = posDari < posKe;
    const b = f.items[urutan[posDari]];
    catat();
    setF((lama) => {
      const items = [...lama.items];
      const [x] = items.splice(items.findIndex((y) => y.kunci === dari), 1);
      const t = items.findIndex((y) => y.kunci === ke);
      items.splice(turun ? t + 1 : t, 0, { ...x, sesi_kunci: items[t].sesi_kunci });
      return { ...lama, items };
    });
    sorotBaris(dari);
    beritahu(`Baris "${b.item_name.trim() || "baru"}" pindah ke nomor ${posKe + 1}`);
  }

  const daftarBaris = (indeks: number[]) => (
        <ul className="flex flex-col divide-y divide-border-row">
          {indeks.map((i) => {
            const b = f.items[i];
            const kelompok = urutanMenu.filter((x) => posisiSesi(f.items[x]) === posisiSesi(b));
            const di = kelompok.indexOf(i);
            return (
            <BarisItem
              key={b.kunci}
              baris={b}
              galat={barisGalat.has(b.kunci)}
              isiGalat={isiGalat}
              nomor={urutanMenu.indexOf(i) + 1}
              menu={menu}
              onKategoriMenu={(id, k) => setMenu((l) => l.map((m) => (m.id === id ? { ...m, kategori: k } : m)))}
              onMenuBaru={(m) => setMenu((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]))}
              pilihanSesi={sesiList.map((s, k) => ({ kunci: s.kunci, label: labelSesiPendek(s, k) }))}
              opsiBaris={opsiBaris}
              onPilihSaran={(o) => {
                catat();
                setF((lama) => ({ ...lama, items: lama.items.map((x, y) => (y === i ? dariSaran(o, x) : x)) }));
                if (o.jenis === "paket" || o.harga) fokusBaris(b.kunci, '[aria-label^="Jumlah pax baris"]');
              }}
              bisaHapus={f.items.length > 1}
              bisaNaik={di > 0}
              bisaTurun={di < kelompok.length - 1}
              onUbah={(perubahan, aksi) => ubahBaris(i, perubahan, aksi)}
              onPindahSesi={(kunci) => ubahBaris(i, { sesi_kunci: kunci }, "")}
              onHapus={() => {
                catat();
                setF((lama) => ({ ...lama, items: lama.items.filter((_, x) => x !== i) }));
                beritahu(`Baris ${urutan.indexOf(i) + 1}${b.item_name.trim() ? ` "${b.item_name.trim()}"` : ""} dihapus`);
              }}
              onSisip={() => sisipkanSetelah(i)}
              onSalin={() => salinBaris(i)}
              saranSatuan={saran.satuan.length ? saran.satuan : SATUAN_UMUM}
              jumlahTamu={f.guest_count}
              retail={retail}
              paketAsal={b.package_id ? paket.find((p) => p.id === b.package_id) : undefined}
              onPindah={(arah) => geserBaris(i, arah)}
              onJadikanAlat={bisaJadiAlat(b) ? () => jadikanAlatBaris(i) : undefined}
              onJadikanCatatan={tampakCatatan(b) ? () => pindahKeCatatanDapur(i) : undefined}
              onHariBerikutnya={judulHariBerikutnya(b.item_name) ? () => salinHariBerikutnya(i) : undefined}
            />
            );
          })}
        </ul>
  );

  // Baris yang sedang terlihat di layar (D-155) — disorot di panel kiri. Pita pengamatan di tengah layar.
  const [barisTampak, setBarisTampak] = useState<string | null>(null);
  const kunciBaris = f.items.map((b) => b.kunci).join(",");
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const amat = new IntersectionObserver(
      (masuk) => {
        const kena = masuk.filter((e) => e.isIntersecting).map((e) => (e.target as HTMLElement).dataset.kunciBaris);
        if (kena[0]) setBarisTampak(kena[0]);
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    document.querySelectorAll("[data-kunci-baris]").forEach((el) => amat.observe(el));
    return () => amat.disconnect();
  }, [kunciBaris]);

  // Ringkasan tiap bagian untuk panel langkah kiri (D-155): cukup untuk tahu isinya tanpa menggulir.
  const kecil = "text-[0.8125rem] text-muted-foreground";
  const kelompokMenu: KelompokPanel[] = [];
  // Baris Sewa alat (D-209) tidak masuk daftar menu di panel — section-nya sendiri.
  itemsSesi.filter((b) => b.jenis !== "alat").forEach((b, n) => {
    const sesiKunci = urutSesi.has(b.sesi_kunci ?? "") ? b.sesi_kunci : undefined;
    const label = [b.sesi_jenis, b.sesi_jam].filter(Boolean).join(" · ") || (sesiKunci ? `Sesi ${(urutSesi.get(sesiKunci) ?? 0) + 1}` : "");
    const k = kelompokMenu.at(-1);
    const isi = { kunci: b.kunci, nomor: n + 1, nama: b.item_name.trim(), galat: barisGalat.has(b.kunci) };
    if (k && k.sesiKunci === sesiKunci) k.baris.push(isi);
    else kelompokMenu.push({ label, sesiKunci, baris: [isi] });
  });
  const indeksKunci = (kunci: string) => f.items.findIndex((x) => x.kunci === kunci);
  const pelangganDipilih = pelanggan.find((p) => p.id === f.customer_id);
  const isiPanel: React.ReactNode[] = [
    <p key="0" className={kecil}>{pelangganDipilih ? pelangganDipilih.nama : "Customer belum dipilih"}</p>,
    <p key="1" className={kecil}>
      {[tanggalAcaraIsi.map((t) => tanggalSesiPendek(t)).join(", ") || "Tanggal belum diisi", f.venue.trim()].filter(Boolean).join(" · ")}
    </p>,
    <DaftarBarisPanel
      key="2"
      kelompok={kelompokMenu}
      aktif={barisTampak}
      onPilih={sorotBaris}
      onGeser={(kunci, arah) => geserBaris(indeksKunci(kunci), arah)}
      onSalin={(kunci) => salinBaris(indeksKunci(kunci))}
      onPindahKe={pindahKe}
      onTambah={(sesiKunci) => tambahBaris(sesiKunci)}
    />,
    // Sewa alat (D-209): daftar alatnya sendiri, tidak lagi menumpang di bawah Menu & harga.
    urutanAlat.length ? (
      <div key="3" className="flex flex-col gap-0.5">
        {urutanAlat.map((i, n) => {
          const b = f.items[i];
          return (
            <button
              key={b.kunci}
              type="button"
              onClick={() => sorotBaris(b.kunci)}
              className="flex min-h-8 min-w-0 items-center gap-1.5 rounded-[8px] px-1 text-left text-xs hover:bg-muted/70"
            >
              <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1 font-mono text-[0.6875rem] font-semibold text-primary">A{n + 1}</span>
              <span className={cn("truncate", !b.item_name.trim() && "italic text-muted-foreground")}>{b.item_name.trim() || "Alat baru"}</span>
            </button>
          );
        })}
      </div>
    ) : (
      <p key="3" className={kecil}>Opsional · belum ada alat</p>
    ),
    <p key="4" className={cn(kecil, "line-clamp-2")}>{f.catatan_dapur.trim() || "Opsional · belum ada catatan"}</p>,
    <div key="5" className={kecil}>
      {rincianTotal.slice(1).length ? rincianTotal.slice(1).map(([l, n]) => <p key={l}>{l} {n}</p>) : <p>Belum ada pajak / layanan</p>}
    </div>,
    <p key="6" className={kecil}>{f.payment_terms.trim() ? "S&K sudah diisi" : "S&K belum diisi"}{f.notes.trim() ? " · ada catatan" : ""}</p>,
  ];

  // Total + rincian (klik) — dipakai panel kiri (layar lebar) dan bilah bawah (HP).
  const totalRincian = (kotak = false) => (
  <Popover>
    <PopoverTrigger
      className={cn(
        "flex min-w-0 text-left transition-colors",
        // kotak: sejajar & setinggi tombol di sebelahnya (kanan judul halaman).
        kotak ? "h-11 items-baseline gap-2 rounded-[10px] border bg-card px-3.5 py-2.5 hover:bg-muted/60" : "-mx-2 flex-col items-start rounded-[10px] px-2 py-1 hover:bg-muted/70",
      )}
      aria-label="Lihat rincian total"
    >
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        Total{kotak ? null : <span className="hidden sm:inline"> · {f.items.length} baris · lihat rincian</span>}
      </span>
      <span className={cn("uang truncate leading-tight", kotak ? "text-lg" : "text-base sm:text-xl")}>{rupiah(total.grand_total)}</span>
    </PopoverTrigger>
    <PopoverContent align="start" className="w-72">
      <dl className="flex flex-col gap-2 text-[0.9375rem]">
        {rincianTotal.map(([label, nilai]) => (
          <div key={label} className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono">{nilai}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-border-row pt-2">
          <dt className="font-semibold">Total</dt>
          <dd className="uang">{rupiah(total.grand_total)}</dd>
        </div>
      </dl>
    </PopoverContent>
  </Popover>
  );
  const tombolSimpanLabel = sedangKirim ? "Menyimpan…" : istilah.tombolSimpan;

  /**
   * Urungkan / ulangi selalu terjangkau (16 Nov 2026): di panel kiri yang menempel (layar lebar) dan bilah
   * bawah HP — dulu hanya satu baris tombol di tengah bagian Menu & harga, jadi tidak terlihat saat salah pencet.
   */
  const tombolRiwayat = (kelas = "size-11", ringkasDiHp = false) => (
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Riwayat perubahan">
      <Button
        type="button"
        variant="outline"
        className={cn("rounded-[10px] bg-card p-0", kelas)}
        disabled={!riwayat.lalu.length}
        onClick={urungkan}
        aria-label="Urungkan (⌘Z / Ctrl+Z)"
        title={`Urungkan${riwayat.lalu.length ? ` · ${riwayat.lalu.length} langkah` : ""} (⌘Z / Ctrl+Z)`}
      >
        <Undo2 className="size-[18px]" strokeWidth={1.75} />
      </Button>
      <Button
        type="button"
        variant="outline"
        // Bilah bawah HP sempit: Ulangi disembunyikan (tetap ada di bagian Menu & harga), Total tidak tertimpa.
        className={cn("rounded-[10px] bg-card p-0", kelas, ringkasDiHp && "max-sm:hidden")}
        disabled={!riwayat.depan.length}
        onClick={ulangi}
        aria-label="Ulangi (⌘⇧Z / Ctrl+Y)"
        title="Ulangi (⌘⇧Z / Ctrl+Y)"
      >
        <Redo2 className="size-[18px]" strokeWidth={1.75} />
      </Button>
    </div>
  );

  const muatan = JSON.stringify({
    id: f.id ?? null,
    customer_id: f.customer_id,
    contact_person: f.contact_person,
    contact_phone: f.contact_phone,
    contact_cc_name: f.contact_cc_name ?? "",
    contact_cc_phone: f.contact_cc_phone ?? "",
    tanggal: f.tanggal,
    tanggal_akhir: f.tanggal_akhir,
    event_dates: f.event_dates.map((b) => b.tanggal).filter((s) => s !== ""),
    event_type: f.event_type,
    event_category: f.event_category || null,
    event_time: f.event_time,
    depart_time: f.depart_time ?? "",
    guest_count: f.guest_count || null,
    fnb_planner: f.fnb_planner,
    venue: f.venue,
    order_type: f.order_type ?? "",
    notes: f.notes,
    catatan_dapur: f.catatan_dapur,
    service_charge_percent: f.service_charge_percent || null,
    service_charge_minimum: f.service_charge_minimum || null,
    service_charge_flat: f.service_charge_flat || null,
    service_charge_label: f.service_charge_label || null,
    delivery_amount: f.delivery_amount || null,
    biaya_tambahan: f.biaya_tambahan.map((b) => ({
      label: b.label,
      amount: b.amount,
    })),
    pb1_enabled: f.pb1_enabled,
    pb1_percent: f.pb1_percent || null,
    ppn_percent: f.ppn_percent || null,
    signatory_id: f.signatory_id || null,
    lead_id: f.lead_id || null,
    order_source: f.order_source || null,
    order_source_note: f.order_source === "langsung" || f.order_source === "relasi" ? f.order_source_note?.trim() || null : null,
    partner_id: f.order_source === "rekanan" ? f.partner_id || null : null,
    partner_fee_pct: f.order_source === "rekanan" ? f.partner_fee_pct?.trim() || null : null,
    po_reference: f.po_reference || null,
    show_payment_terms: f.show_payment_terms,
    payment_terms: f.payment_terms,
    items: itemsSesi.map((b) => ({
      kunci: b.kunci,
      product_id: b.product_id || null,
      package_id: b.package_id || null,
      menu_id: b.menu_id || null,
      day: b.day,
      item_name: b.item_name,
      unit: b.unit || null,
      qty: b.qty,
      pax: b.pax,
      price: b.price,
      is_compliment: b.is_compliment,
      catatan: b.catatan?.trim() || null,
      jenis: b.jenis ?? null,
      equipment_id: b.equipment_id || null,
      charge_service: b.charge_service,
      charge_pb1: b.charge_pb1,
      charge_ppn: b.charge_ppn ?? false,
      sesi_tanggal: b.sesi_tanggal || null,
      sesi_jenis: b.sesi_jenis || null,
      sesi_jam: b.sesi_jam || null,
      children: b.children.map((a) => ({
        kunci: a.kunci,
        item_name: a.item_name,
        unit: a.unit || null,
        day: a.day,
        qty: a.qty,
        pax: a.pax,
        price: a.price,
        menu_id: a.menu_id || null,
        swapped_from_menu_id: a.swapped_from_menu_id || null,
        catatan: a.catatan?.trim() || null,
      })),
    })),
  });

  // Patokan "belum berubah" diambil sesudah efek awal selesai menata isian,
  // supaya membuka builder lalu langsung keluar tidak dianggap mengubah.
  const [muatanAwal, setMuatanAwal] = useState<string | null>(pulih?.patokan ?? null);
  useEffect(() => {
    if (muatanAwal !== null) return;
    const t = setTimeout(() => setMuatanAwal(muatan), 0);
    return () => clearTimeout(t);
  }, [muatan, muatanAwal]);
  const berubah = !sedangKirim && muatanAwal !== null && muatan !== muatanAwal;

  /* ---------- Draft otomatis (D-287) ---------- */
  const jenisDraf = kop?.judul === "Invoice" || pakaiReferensiPo ? "tagihan" : "penawaran";
  const alamatIni = () => location.pathname + location.search;
  const [idDraf] = useState(() => pulih?.draf.id ?? crypto.randomUUID());
  const [statusDraf, setStatusDraf] = useState<{ waktu: number } | "gagal" | null>(null);
  const sudahTersimpan = useRef(false);
  const pernahDraf = useRef(Boolean(pulih));
  const pelangganDraf = pelanggan.find((p) => p.id === f.customer_id)?.nama;
  useEffect(() => {
    setelahTersimpan.current = () => {
      sudahTersimpan.current = true;
      hapusDraf(pemakai, idDraf);
      aturPenunjuk(alamatIni(), null);
      izinkanMuatUlang();
    };
  });
  // Tab yang sama dimuat ulang / kembali ke form ini → isian terakhir langsung terisi lagi.
  useEffect(() => {
    if (muatanAwal === null || pulih) return;
    const id = penunjukDraf(alamatIni());
    const d = id ? daftarDraf<IsiDraf>(pemakai, jenisDraf).find((x) => x.id === id) : undefined;
    if (d) onPulihkan(d, muatanAwal);
    // Sekali saja, begitu patokan form siap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muatanAwal]);
  // Ditulis di setiap perubahan (tanpa jeda): ketikan terakhir ikut selamat walau tab mati saat itu juga.
  useEffect(() => {
    if (muatanAwal === null || sudahTersimpan.current) return;
    if (muatan === muatanAwal) {
      if (!pernahDraf.current) return;
      hapusDraf(pemakai, idDraf);
      aturPenunjuk(alamatIni(), null);
      setStatusDraf(null);
      return;
    }
    const waktu = waktuSekarang();
    const n = f.items.filter((b) => b.item_name.trim()).length;
    const isi: IsiDraf = { f, sesiList, pilihSyarat, layananPersen, ppnAlat, jenisManual, adaCc };
    const ok = simpanDraf(pemakai, {
      id: idDraf,
      jenis: jenisDraf,
      alamat: alamatIni(),
      judul: [kop?.nomor, pelangganDraf || f.event_type.trim() || "Customer belum dipilih"].filter(Boolean).join(" · "),
      ringkas: `${n} baris · ${rupiah(total.grand_total)}`,
      waktu,
      patokan: muatanAwal,
      isi,
    });
    pernahDraf.current = true;
    if (ok) aturPenunjuk(alamatIni(), idDraf);
    // Kabar hasil menulis ke penyimpanan browser (sistem luar).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatusDraf(ok ? { waktu } : "gagal");
    // muatan memuat seluruh isian; nilai lain diturunkan darinya.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muatan, muatanAwal, pilihSyarat, layananPersen, ppnAlat, jenisManual, adaCc]);
  const kabarDraf =
    statusDraf === "gagal" ? (
      <p role="alert" className="text-xs text-destructive">
        Draft otomatis tidak aktif: penyimpanan browser ini penuh atau dimatikan. Simpan secara berkala.
      </p>
    ) : statusDraf ? (
      <p className="text-xs text-muted-foreground">Draft tersimpan di perangkat ini, {waktuDraf(statusDraf.waktu)}</p>
    ) : null;

  return (
    // Form seksi (D-063): bagian-bagian di kiri, ringkasan total menempel di kanan (lg+);
    // di layar sempit ringkasan menjadi bilah di bawah.
    <form
      id="form-dokumen"
      ref={refForm}
      action={kirim}
      onSubmit={(e) => {
        // Form lain di dalam dialog (mis. customer baru) ikut menggelembung lewat
        // pohon React walau berada di portal — bukan urusan builder.
        if (e.target !== e.currentTarget) return;
        if (lolosCek.current) {
          lolosCek.current = false;
          return;
        }
        e.preventDefault();
        setBukaCek(true);
      }}
      // Layar lebar (D-155): panel langkah di kiri (kerangka aplikasi diciutkan otomatis), isi di kanan.
      className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[236px_minmax(0,1fr)]"
    >
      <PanelLangkah
        langkah={aktif}
        selesai={selesai}
        onPilih={lompat}
        judulKedua={retail ? "Pengiriman" : jenis ? "Acara" : "Jenis pesanan"}
        isi={isiPanel}
        kaki={
          // Total & simpan di bawah panel kiri (D-155): tidak lagi bilah melayang di atas isi form.
          <>
            {totalRincian()}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">Salah pencet?</span>
              {tombolRiwayat("size-9")}
            </div>
            <Button type="submit" className="h-11 w-full" disabled={sedangKirim}>
              {sedangKirim ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" />}
              {tombolSimpanLabel}
            </Button>
            {kop ? <TombolPratinjau isi={isiDokumen} className="h-10 w-full" /> : null}
            {kabarDraf}
          </>
        }
      />
      {/* Kanan judul halaman (layar lebar): hanya Batal. Total, Urungkan, Pratinjau, dan Simpan sudah ada di panel
          kiri yang menempel saat menggulir — dulu muncul dua kali berdampingan (audit Q8). */}
      {slotAksi
        ? createPortal(
            <Button type="button" variant="ghost" className="h-11 text-muted-foreground" render={<Link href={istilah.batalHref} />}>
              Batal
            </Button>,
            slotAksi,
          )
        : null}
      <input type="hidden" name="muatan" value={muatan} />
      <JagaTinggalkan berubah={berubah} onTinggalkan={() => aturPenunjuk(alamatIni(), null)} />
      {Object.entries(medanTambahan ?? {}).map(([nama, nilai]) => (
        <input key={nama} type="hidden" name={nama} value={nilai} />
      ))}

      <div className="flex min-w-0 flex-col gap-3.5 lg:col-start-2">

      {pulih ? (
        <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] border border-info-garis bg-info-halus px-4 py-3">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-[0.9375rem] font-medium">Isian terakhir Anda sudah dikembalikan</p>
            <p className="text-sm text-muted-foreground">
              Draft {waktuDraf(pulih.draf.waktu)}, belum disimpan.
              {f.id && pulih.draf.patokan !== pulih.patokan ? ` Setelah draft ini dibuat, ${istilah.kata} aslinya sempat diubah. Periksa lagi sebelum menyimpan.` : ""}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 sm:h-10"
            onClick={() => {
              // Draft-nya tidak dihapus: tetap bisa dilanjutkan dari daftar "belum disimpan".
              aturPenunjuk(alamatIni(), null);
              izinkanMuatUlang();
              location.reload();
            }}
          >
            {f.id ? "Pakai isi yang tersimpan" : "Mulai dari kosong"}
          </Button>
        </div>
      ) : muatanAwal !== null ? (
        <DrafTertunda<IsiDraf>
          pemakai={pemakai}
          jenis={jenisDraf}
          kata={istilah.kata}
          kecuali={idDraf}
          hanyaAlamat={f.id ? alamatIni() : undefined}
          onLanjutkan={(d) => {
            if (d.alamat !== alamatIni()) return false;
            onPulihkan(d, muatanAwal);
            return true;
          }}
        />
      ) : null}
      <div className="empty:hidden lg:hidden">{kabarDraf}</div>

      {keadaan.pesan || rincianGalat.length ? <DaftarGalat pesan={keadaan.pesan} rincian={rincianGalat} onLihat={tunjukGalat} /> : null}

      <Penunjuk
        kelas="lg:hidden"
        langkah={aktif}
        selesai={selesai}
        onPilih={lompat}
        judulKedua={retail ? "Pengiriman" : jenis ? "Acara" : "Jenis pesanan"}
        baris={urutan.map((x, n) => ({ kunci: f.items[x].kunci, nomor: n + 1, nama: f.items[x].item_name.trim(), galat: barisGalat.has(f.items[x].kunci) }))}
        onBaris={sorotBaris}
      />

      <div id="bagian-0" className="flex scroll-mt-32 flex-col gap-3.5">
      {/* ---------- Langkah 1: customer & tanggal ---------- */}
      <BagianForm nomor={1} judul="Customer" keterangan={`Untuk siapa ${istilah.kata} ini, dan sampai kapan berlaku.`}>
        {sumber ? (
          <SumberOrder
            f={f}
            ubah={(u) => setF((lama) => ({ ...lama, ...u }))}
            rekanan={sumber.rekanan}
            feeBawaan={sumber.feeBawaan}
            nilaiMenu={total.subtotal.toNumber()}
          />
        ) : null}
        <Bidang label="Customer" nama="customer_id" galat={keadaan.galat?.customer_id} wajib>
          <PilihCari
            id="customer_id"
            nilai={opsiPelanggan.find((o) => o.id === f.customer_id)}
            pilihan={opsiPelanggan}
            onPilih={(o) => pilihPelanggan(o.id)}
            onTulisBaru={(teks) => setTambahPelanggan(teks)}
            placeholder="Ketik nama atau kode customer…"
          />
          {tambahPelanggan !== null ? (
            <DialogPelanggan
              key={tambahPelanggan}
              terbuka
              onTerbukaChange={(b) => !b && setTambahPelanggan(null)}
              namaAwal={tambahPelanggan}
              opsiRekanan={[]}
              pembanding={pelanggan.map((p) => ({ id: p.id, nama: p.nama, kode: p.kode, hp: p.phone }))}
              onTersimpan={(c) => {
                setPelangganBaru((lama) => [...lama, c]);
                pilihPelanggan(c.id, c);
              }}
            />
          ) : null}
          {/* D-200: alamat tercetak di kepala dokumen — ingatkan sebelum terkirim berisi "-". */}
          {pelangganDipilih && !pelangganDipilih.alamat?.trim() ? (
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-perhatian">Alamat customer ini belum diisi</span> — di dokumen tercetak &quot;-&quot;.{" "}
              <Link href={`/pelanggan/${pelangganDipilih.id}`} target="_blank" className="font-medium text-primary underline-offset-4 hover:underline">
                Lengkapi di halaman customer
              </Link>
            </p>
          ) : null}
          {quotationTerbuka
            .filter((q) => q.idPelanggan === f.customer_id)
            .map((q) => (
              <p key={q.id} className="rounded-xl border border-info-garis bg-info-halus px-3.5 py-2.5 text-sm text-primary-strong">
                <span className="nomor-dokumen font-medium">{q.nomor}</span> ({q.acara}) sudah disetujui customer ini dan belum dibuat invoice.{" "}
                <Link href={`/tagihan/baru?dari=${q.id}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                  Ambil isinya
                </Link>
              </p>
            ))}
        </Bidang>

        <div className="grid gap-4 sm:grid-cols-2">
          <Bidang label="Nama kontak" nama="contact_person">
            <Input
              id="contact_person"
              value={f.contact_person}
              onChange={(e) => ubah("contact_person", e.target.value)}
              placeholder="mis. Ibu Sari"
            />
          </Bidang>
          <Bidang label="Telepon" nama="contact_phone">
            <Input
              id="contact_phone"
              value={f.contact_phone}
              onChange={(e) => ubah("contact_phone", e.target.value)}
              placeholder="0812…"
            />
          </Bidang>
          {/* Kontak CC (D-165): kolom sendiri, bukan "Nama / Cc: Nama2" di satu isian. */}
          {adaCc ? (
            <>
              <Bidang label="Nama CC" nama="contact_cc_name">
                <Input
                  id="contact_cc_name"
                  value={f.contact_cc_name ?? ""}
                  onChange={(e) => ubah("contact_cc_name", e.target.value)}
                  placeholder="Orang yang ikut di-CC, mis. Mbak Aniek"
                  autoFocus={!isiAwal.contact_cc_name}
                />
              </Bidang>
              <Bidang label="Telepon CC" nama="contact_cc_phone">
                <Input
                  id="contact_cc_phone"
                  value={f.contact_cc_phone ?? ""}
                  onChange={(e) => ubah("contact_cc_phone", e.target.value)}
                  placeholder="0812… (boleh kosong)"
                />
              </Bidang>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-mt-2 self-start justify-self-start text-muted-foreground sm:col-span-2"
                onClick={() => {
                  setF((lama) => ({ ...lama, contact_cc_name: "", contact_cc_phone: "" }));
                  setAdaCc(false);
                }}
              >
                <X className="size-4" />
                Hapus kontak CC
              </Button>
            </>
          ) : (
            <Button type="button" variant="ghost" size="sm" className="-mt-1 self-start justify-self-start text-primary sm:col-span-2" onClick={() => setAdaCc(true)}>
              <Plus className="size-4" />
              Tambah kontak CC
            </Button>
          )}
          {/* Customer korporat membayar berdasarkan nomor PO mereka sendiri:
              invoice tanpa nomor itu tertahan di bagian hutang mereka, dan
              yang menagih baru mengetahuinya berminggu-minggu kemudian.

              Invoice dari quotation membiarkannya kosong (contoh di
              placeholder menyebut nomor quotation) sampai PO asli datang — D-252. */}
          {pakaiReferensiPo ? (
            <Bidang label="Referensi PO" nama="po_reference">
              <Input
                id="po_reference"
                value={f.po_reference}
                onChange={(e) => ubah("po_reference", e.target.value)}
                placeholder={referensiPoContoh ?? "Nomor PO dari customer"}
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Ikut tercetak di invoice. Dikosongkan, barisnya tidak muncul sama sekali.
              </p>
            </Bidang>
          ) : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Bidang label={istilah.labelTanggal} nama="tanggal" wajib>
            <PilihTanggal id="tanggal" value={f.tanggal} onChange={(t) => ubah("tanggal", t)} bisaHapus={false} />
          </Bidang>
          <Bidang
            label={istilah.labelTanggalAkhir}
            nama="tanggal_akhir"
            galat={keadaan.galat?.tanggal_akhir}
            wajib
          >
            <PilihTanggal
              id="tanggal_akhir"
              value={f.tanggal_akhir}
              onChange={(t) => ubah("tanggal_akhir", t)}
              bisaHapus={false}
              aria-invalid={Boolean(keadaan.galat?.tanggal_akhir)}
            />
            {hariPelunasan !== undefined && f.tanggal ? (
              <div className="mt-2 flex flex-col gap-1.5">
                <PilihanChip
                  pilihan={pilihanJatuhTempo(f.tanggal, tanggalAcaraIsi[0], hariPelunasan)}
                  nilai={f.tanggal_akhir}
                  onPilih={(t) => ubah("tanggal_akhir", t)}
                  label="Pilihan cepat jatuh tempo"
                  kecil
                />
                {tanggalAcaraIsi[0] && f.tanggal_akhir > tanggalAcaraIsi[0] ? (
                  <p className="text-xs text-perhatian">Jatuh tempo sesudah tanggal acara — biasanya pelunasan H-{hariPelunasan} acara.</p>
                ) : null}
              </div>
            ) : null}
          </Bidang>
        </div>
      </BagianForm>
      </div>

      <div id="bagian-1" className="flex scroll-mt-32 flex-col gap-3.5">
      {/* ---------- Jenis pesanan → acara / pengiriman (D-070) ---------- */}
      <BagianForm
        nomor={2}
        judul={jenis === "retail" ? "Pengiriman" : jenis === "event" ? "Detail acara" : "Jenis pesanan"}
        keterangan={
          jenis === "retail"
            ? "Pesanan dibuat dan dikirim ke alamat customer, tanpa set-up. Ikut tercetak di kepala dokumen."
            : jenis === "event"
              ? "Disajikan di venue dengan set-up buffet/stall dan tim servis. Ikut tercetak di kepala dokumen; boleh dikosongkan bila belum pasti."
              : "Pilih dulu jenis pesanannya. Isian di bawahnya menyesuaikan."
        }
      >
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Jenis pesanan">
          {(
            [
              ["event", JENIS_PESANAN.event, "Set-up buffet/stall, tim servis, disajikan di venue.", PartyPopper],
              ["retail", JENIS_PESANAN.retail, "Nasi/snack box, tumpeng, dll. Dibuat lalu dikirim ke alamat.", Truck],
            ] as const
          ).map(([k, judul, ket, Ikon]) => {
            const dipilih = jenis === k;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={dipilih}
                onClick={() => pilihJenis(k)}
                className={cn(
                  "flex items-start gap-3 rounded-[12px] border p-4 text-left transition-colors",
                  dipilih ? "border-primary bg-accent ring-2 ring-primary/20" : "bg-card hover:border-primary/40",
                )}
              >
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-[10px]", dipilih ? "bg-primary text-primary-foreground" : "bg-secondary text-primary-strong")}>
                  <Ikon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-primary-strong">{judul}</span>
                  <span className="block text-sm text-muted-foreground">{ket}</span>
                </span>
                <span className={cn("ml-auto mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2", dipilih ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                  {dipilih ? <Check className="size-3" strokeWidth={3} /> : null}
                </span>
              </button>
            );
          })}
        </div>

        {jenis ? (
          <>
            {/* Satu grid dua kolom (D-162): tanggal | jam, jenis | tamu, venue | planner — tanpa kolom kosong. */}
            <div className="grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">
          <Bidang
            label={retail ? "Tanggal kirim" : "Tanggal acara"}
            nama="event_dates"
            galat={keadaan.galat?.event_dates}
          >
            <div className="flex flex-col gap-2">
              {f.event_dates.map((baris, i) => (
                <div key={baris.kunci} className="flex items-center gap-2">
                  <PilihTanggal
                    id={i === 0 ? "event_dates" : undefined}
                    value={baris.tanggal}
                    onChange={(t) => ubahTanggal(i, t)}
                    bisaHapus={false}
                    aria-label={`${retail ? "Tanggal kirim" : "Tanggal acara"} ke-${i + 1}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      ubah("event_dates", f.event_dates.filter((_, y) => y !== i))
                    }
                    aria-label={`Hapus tanggal acara ke-${i + 1}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() => ubah("event_dates", [...f.event_dates, tanggalKosong()])}
              >
                <Plus className="size-4" />
                Tambah tanggal
              </Button>
              {/* Jumlah hari DIHITUNG dari tanggalnya, tidak diketik (dokumen "3 hari" dengan 2 tanggal tidak akan ditegur
                  siapa pun). Cukup keterangan kecil (D-162), bukan kolom sendiri yang menyisakan ruang kosong. */}
              <p className="text-xs text-muted-foreground">
                {jumlahHari > 0 ? `${jumlahHari} hari · dihitung dari tanggal yang diisi` : "Belum ada tanggal"}
              </p>
              {/* Mas Reza (10 Des): penjualan acara lintas bulan dibagi ke bulan acaranya per baris — baris tanpa
                  tanggal ikut baris di atasnya, jadi ingatkan sekali di sini. */}
              {new Set(tanggalAcaraIsi.map((t) => t.slice(0, 7))).size > 1 ? (
                <p className="text-xs text-muted-foreground">
                  Acara lintas bulan — pakai tanggal di tiap sesi (atau tulis tanggal di nama baris) supaya penjualan terbagi tepat per bulan.
                </p>
              ) : null}
              {/* Masukan atasan (16 Nov): mengisi awal & akhir (Min 15, Kam 19) lalu mengira terhitung 5 hari. Tanggal
                  yang bercelah → satu tombol mengisi tanggal di antaranya; acara yang memang meloncat cukup diabaikan. */}
              {(() => {
                const penuh = isiTanggalDiAntara(f.event_dates.map((b) => b.tanggal));
                if (!penuh) return null;
                const awal = new Date(`${penuh[0]}T00:00:00`);
                const akhir = new Date(`${penuh[penuh.length - 1]}T00:00:00`);
                return (
                  <div className="flex flex-col gap-2 rounded-[12px] border border-info-garis bg-info-halus px-3 py-2.5 text-sm text-primary-strong">
                    <span>
                      Acaranya setiap hari dari {format(awal, "EEE d MMM", { locale: localeId })} sampai{" "}
                      {format(akhir, "EEE d MMM", { locale: localeId })}?
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="self-start rounded-full bg-card"
                      onClick={() => {
                        const lama = f.event_dates;
                        const ada = new Map(lama.map((b) => [b.tanggal, b]));
                        ubah("event_dates", penuh.map((t) => ada.get(t) ?? tanggalKosong(t)));
                        toast.success(`Tanggal di antaranya diisi — ${penuh.length} hari`, {
                          action: { label: "Batalkan", onClick: () => ubah("event_dates", lama) },
                        });
                      }}
                    >
                      <CalendarRange className="size-4" />
                      Isi tanggal di antaranya ({penuh.length} hari)
                    </Button>
                  </div>
                );
              })()}
            </div>
          </Bidang>

          {retail ? (
            // Rama 22 Des (D-283): dua jam terpisah supaya driver & dapur tidak salah baca — kapan berangkat dari
            // Tiska, kapan harus tiba di customer. Jam tiba yang tercetak di dokumen klien.
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-3">
                <Bidang label="Berangkat dari Tiska" nama="depart_time" galat={keadaan.galat?.depart_time}>
                  <PilihJam value={f.depart_time ?? ""} onChange={(v) => ubah("depart_time", v)} placeholder="Jam berangkat" aria-label="Jam berangkat dari Tiska" />
                </Bidang>
                <Bidang label="Tiba di customer" nama="event_time">
                  <PilihJam
                    value={jamTiba ?? ""}
                    onChange={(v) => ubah("event_time", v)}
                    placeholder="Jam tiba"
                    aria-label="Jam tiba di customer"
                  />
                </Bidang>
              </div>
              {f.depart_time && jamTiba && f.depart_time.padStart(5, "0") >= jamTiba ? (
                <p className="text-sm text-perhatian">Jam berangkat sama atau lewat dari jam tiba — cek lagi.</p>
              ) : (
                <p className="text-xs text-muted-foreground">Jam berangkat jadi patokan driver & dapur (masak selesai sebelum jam ini).</p>
              )}
            </div>
          ) : (
            <Bidang label="Jam" nama="event_time">
              <PilihRentangJam value={f.event_time} onChange={(v) => ubah("event_time", v)} aria-label="Jam acara" />
            </Bidang>
          )}

            {retail ? (
              <div className="sm:col-span-2"><Bidang label="Alamat pengiriman" nama="venue">
                <InputSaran id="venue" value={f.venue} onChange={(v) => ubah("venue", v)} saran={saran.venue} placeholder="Jalan, nomor, kelurahan, patokan…" />
              </Bidang></div>
            ) : null}

              {/* Nama acara ≠ jenis acara (D-163): "BRIN Business Lunch (Guest Visit)" adalah nama (event_type, tercetak
                  di dokumen); jenisnya "Meeting / business lunch" (event_category) — ditebak dari nama, bisa diganti. */}
              <Bidang label={retail ? "Keperluan (opsional)" : "Nama acara"} nama="event_type">
                <InputSaran
                  id="event_type"
                  value={f.event_type}
                  onChange={(v) =>
                    setF((lama) => ({ ...lama, event_type: v, ...(jenisManual ? {} : { event_category: tebakJenisAcara(v) ?? "" }) }))
                  }
                  saran={saranJenis}
                  placeholder={retail ? "Ketik atau pilih…" : "mis. BRIN Business Lunch (Guest Visit)"}
                />
              </Bidang>
              {retail ? null : (
                <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-start gap-3">
                  <Bidang label="Jenis acara" nama="event_category">
                    <PilihDropdown
                      id="event_category"
                      nilai={f.event_category ?? ""}
                      kelompok={[{ opsi: OPSI_JENIS_ACARA }]}
                      onPilih={(v) => {
                        setJenisManual(true);
                        ubah("event_category", v);
                      }}
                      placeholder="Pilih jenis…"
                    />
                  </Bidang>
                  <Bidang label="Jumlah tamu" nama="guest_count">
                    <Input id="guest_count" inputMode="numeric" value={f.guest_count} onChange={(e) => ubah("guest_count", e.target.value)} placeholder="300" />
                  </Bidang>
                </div>
              )}
              {retail ? (
                // Masukan atasan (16 Nov): retail juga butuh jumlah tamu (porsi nasi/snack box mengikuti orangnya).
                <Bidang label="Jumlah tamu" nama="guest_count">
                  <Input id="guest_count" inputMode="numeric" value={f.guest_count} onChange={(e) => ubah("guest_count", e.target.value)} placeholder="50" />
                </Bidang>
              ) : null}
              {retail ? (
                <Bidang label="Sales / PIC" nama="fnb_planner">
                  <InputSaran id="fnb_planner" value={f.fnb_planner} onChange={(v) => ubah("fnb_planner", v)} saran={saran.planner} placeholder="Ketik atau pilih nama…" />
                </Bidang>
              ) : null}

            {retail ? null : (
              <>
                <Bidang label="Venue" nama="venue">
                  <InputSaran id="venue" value={f.venue} onChange={(v) => ubah("venue", v)} saran={saran.venue} placeholder="mis. Gedung Serbaguna, Bogor" />
                </Bidang>
                <Bidang label="F&B planner" nama="fnb_planner">
                  <InputSaran id="fnb_planner" value={f.fnb_planner} onChange={(v) => ubah("fnb_planner", v)} saran={saran.planner} placeholder="Ketik atau pilih nama…" />
                </Bidang>
              </>
            )}
            </div>
          </>
        ) : null}
      </BagianForm>

      </div>

      <div id="bagian-2" className="flex scroll-mt-32 flex-col gap-3.5">
      {/* ---------- Langkah 3: menu & harga ---------- */}
      <BagianForm
        nomor={3}
        judul="Menu & harga"
        keterangan="Ketik nama menu atau kode paket di kotak tambah; harga ikut terisi. Nilai tiap baris = Day × Qty × Pax × Harga Satuan, sama dengan kolom di dokumen."
      >
        {keadaan.galat?.items ? (
          <p role="alert" className="text-sm text-destructive">
            {keadaan.galat.items}
          </p>
        ) : null}

        {/* Sesi dulu, baru menu: tiap sesi (hari + jenis + jam) punya paket & menunya sendiri. */}
        {sesiList.length ? null : (
          <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-info-garis bg-info-halus px-4 py-3">
            <span className="min-w-0 flex-1 text-sm text-primary-strong">Ada beberapa waktu makan, mis. Coffee Break, Lunch, Dinner? Bagi per sesi dulu.</span>
            <Button type="button" variant="outline" size="sm" className="rounded-full bg-card" onClick={tambahSesi}>
              <Plus className="size-4" />
              Bagi per sesi
            </Button>
          </div>
        )}

        {(() => {
          // Paket ber-harga nett (D-083) sudah termasuk pajak & layanan — jangan dikenai dua kali.
          const nett = f.items.filter((b) => b.package_id && paket.find((p) => p.id === b.package_id)?.nett);
          const masihKena = f.pb1_enabled || Boolean(f.service_charge_percent.trim()) || nett.some((b) => b.charge_service);
          if (!nett.length || !masihKena) return null;
          return (
            <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-perhatian-garis bg-perhatian-halus px-4 py-3 text-sm text-perhatian">
              <span className="min-w-0 flex-1">
                <b className="font-semibold">Harga nett</b> (sudah termasuk pajak &amp; layanan): {nett.map((b) => b.item_name).join(", ")}. Dokumen ini masih menambahkan PBJT/layanan.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-full bg-card"
                onClick={() => {
                  catat();
                  setF((lama) => ({
                    ...lama,
                    pb1_enabled: false,
                    service_charge_percent: "",
                    service_charge_minimum: "",
                    items: lama.items.map((b) => (paket.find((p) => p.id === b.package_id)?.nett ? { ...b, charge_service: false } : b)),
                  }));
                  toast.info("PBJT & layanan dimatikan untuk dokumen ini.");
                }}
              >
                Matikan PBJT &amp; layanan
              </Button>
            </div>
          );
        })()}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">
            {f.items.length} baris · salah hapus atau salah tukar? tekan <b className="font-medium text-foreground">Urungkan</b>
          </span>
          <div className="flex gap-1.5">
            <Button type="button" variant="outline" size="sm" disabled={!riwayat.lalu.length} onClick={urungkan} title="Urungkan (⌘Z / Ctrl+Z)">
              <Undo2 className="size-4" />
              Urungkan
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={!riwayat.depan.length} onClick={ulangi} title="Ulangi (⌘⇧Z / Ctrl+Y)">
              <Redo2 className="size-4" />
              Ulangi
            </Button>
          </div>
        </div>

        {sesiList.map((s, k) => (
          <KartuSesi
            key={s.kunci}
            sesi={s}
            nomor={k + 1}
            tanggalAcara={tanggalAcaraIsi}
            onUbah={(ubahan) => setSesiList((l) => l.map((x) => (x.kunci === s.kunci ? { ...x, ...ubahan } : x)))}
            onHapus={() => hapusSesi(s.kunci)}
            bisaNaik={k > 0}
            bisaTurun={k < sesiList.length - 1}
            // Urutan sesi = urutan di dokumen & lembar dapur; menunya ikut pindah bersama sesinya.
            onPindah={(arah) => {
              setSesiList((l) => {
                const x = [...l];
                [x[k], x[k + arah]] = [x[k + arah], x[k]];
                return x;
              });
              sorot(`[data-kunci-sesi="${s.kunci}"]`);
              toast(`${s.jenis || `Sesi ${k + 1}`} sekarang jadi Sesi ${k + arah + 1}`);
            }}
          >
            {daftarBaris(urutanMenu.filter((i) => f.items[i].sesi_kunci === s.kunci))}
            {bilahTambah(s.kunci)}
          </KartuSesi>
        ))}
        {sesiList.length ? (
          <Button type="button" variant="outline" className="self-start rounded-full" onClick={tambahSesi}>
            <Plus className="size-4" />
            Tambah sesi
          </Button>
        ) : null}
        {(() => {
          const tanpa = urutanMenu.filter((i) => posisiSesi(f.items[i]) === sesiList.length);
          if (!sesiList.length) return (
            <>
              {daftarBaris(tanpa)}
              {bilahTambah()}
            </>
          );
          if (!tanpa.length) return null;
          return (
            <div className="flex flex-col gap-3 rounded-[12px] border border-dashed p-4">
              <p className="text-sm">
                <b className="font-semibold">Belum masuk sesi</b>
                <span className="text-muted-foreground"> · pindahkan lewat tombol … di tiap baris</span>
              </p>
              {daftarBaris(tanpa)}
            </div>
          );
        })()}
      </BagianForm>

      </div>

      <div id="bagian-3" className="flex scroll-mt-32 flex-col gap-3.5">
      {/* ---------- Langkah 4 — Sewa alat (D-209): alat Tiska (atau sewaan vendor) yang disewa klien — section sendiri, tidak
           bercampur menu. Tercetak sebagai tabel "Sewa Alat"; lembar dapur menerimanya sebagai alat yang perlu disiapkan. */}
      <BagianForm
        nomor={4}
        judul="Sewa alat"
        keterangan="Alat & dekor yang disewa klien (kursi & cover, skirting, centerpiece, chafing dish, bunga rangkai…). Pilih dari daftar alat sewa — harganya ikut terisi — atau tulis sendiri. Tidak kena PBJT & layanan; PPN dipilih di bawah."
      >
        {urutanAlat.length ? (
          <ul className="flex flex-col divide-y divide-border-row">
            {urutanAlat.map((i, n) => (
              <BarisAlat
                key={f.items[i].kunci}
                baris={f.items[i]}
                nomor={n + 1}
                opsi={opsiAlat}
                galat={barisGalat.has(f.items[i].kunci)}
                onDaftarkan={() => daftarkanAlat(f.items[i].kunci)}
                onUbah={(perubahan, aksi) => ubahBaris(i, perubahan, aksi)}
                onPilih={(o) =>
                  ubahBaris(i, { item_name: o.label, equipment_id: o.id, unit: o.satuan ?? f.items[i].unit, price: o.harga ? Number(o.harga).toLocaleString("id-ID") : f.items[i].price })
                }
                onHapus={() => {
                  catat();
                  setF((lama) => ({ ...lama, items: lama.items.filter((_, x) => x !== i) }));
                  beritahu(`Alat${f.items[i].item_name.trim() ? ` "${f.items[i].item_name.trim()}"` : ""} dihapus`);
                }}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada alat. Lewati bila klien tidak menyewa alat.</p>
        )}
        {/* PPN sewa alat (D-211): seperti saklar PBJT — Kenakan + persen, satu untuk semua alat dokumen ini. */}
        {urutanAlat.length ? (
          <div className="flex flex-col gap-1.5 rounded-[12px] border bg-muted/40 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-medium">PPN sewa alat</span>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox checked={ppnAlat} onCheckedChange={(v) => aturPpnAlat(v === true)} aria-label="Kenakan PPN sewa alat" />
                Kenakan
              </label>
              <Input
                value={f.ppn_percent}
                onChange={(e) => ubah("ppn_percent", e.target.value)}
                disabled={!ppnAlat}
                inputMode="decimal"
                placeholder="11"
                aria-label="Persen PPN sewa alat"
                className="angka w-20 tabular-nums"
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>
            <p className="text-[0.8125rem] text-muted-foreground">Berlaku untuk semua alat di dokumen ini.</p>
          </div>
        ) : null}
        <TambahMenu
          opsi={opsiAlat}
          onPilih={(o, k) => tambahAlat(o, "", k)}
          onBaru={(nama, k) => tambahAlat(undefined, nama, k)}
          judul="Tambah alat sewa"
          placeholder={opsiAlat.length ? "Ketik nama alat, mis. kursi futura, chafing dish…" : "Daftar alat sewa masih kosong — tulis nama alatnya"}
          labelTulis="Tulis alat sendiri"
          baruSebagai="alat baru"
        />
      </BagianForm>

      </div>

      <div id="bagian-4" className="flex scroll-mt-32 flex-col gap-3.5">
      {/* ---------- Langkah 5 — Catatan untuk dapur & tim (D-212): request klien & info operasional, hanya di PO to Kitchen.
           Beda dengan Keterangan menu (D-208) yang tercetak di bawah tiap menu/alat di dokumen klien. */}
      <BagianForm
        nomor={5}
        judul="Catatan untuk dapur & tim"
        keterangan="Request klien (tingkat pedas, kematangan, alergi), pembagian porsi per area, dan info penting untuk tim belakang & lapangan. Hanya tercetak di PO to Kitchen — tidak muncul di quotation/invoice klien."
      >
        <Textarea
          id="catatan_dapur"
          rows={4}
          value={f.catatan_dapur}
          onChange={(e) => ubah("catatan_dapur", e.target.value)}
          placeholder={"mis. 65 pax dibagi 2 area: 55 pax area umum, 10 pax area VIP\nKlien minta tidak terlalu pedas, sambal dipisah\nSayur dimasak lebih empuk"}
          aria-label="Catatan untuk dapur & tim"
        />
        <p className="text-[0.8125rem] text-muted-foreground">
          Beda dengan <b className="font-medium text-foreground">Keterangan menu</b> di bawah tiap menu/alat, yang ikut tercetak di dokumen klien.
        </p>
      </BagianForm>
      </div>

      <div id="bagian-5" className="flex scroll-mt-32 flex-col gap-3.5">
      {/* ---------- Langkah 6: layanan, PBJT & Delivery Fee ---------- */}
      <BagianForm
        nomor={6}
        judul={retail ? `${ISTILAH.pajak} & ${ISTILAH.delivery}` : `${ISTILAH.layanan}, ${ISTILAH.pajak} & ${ISTILAH.delivery}`}
        keterangan={
          retail
            ? "Pilih lokasi pengiriman untuk mengisi Delivery Fee otomatis, lalu ubah bila perlu."
            : `Pilih lokasi acara untuk mengisi angkanya otomatis, lalu ubah bila perlu. Layanan hanya dihitung dari baris buffet & stall yang dicentang "Kena layanan".`
        }
      >
        {aturanZona.length ? (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">{retail ? "Lokasi pengiriman" : "Lokasi acara"}</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Isi otomatis menurut lokasi">
              {aturanZona.map((z) => (
                <button
                  key={z.kunci}
                  type="button"
                  onClick={() => pakaiZona(z)}
                  className="min-h-10 rounded-full border bg-card px-4 text-[0.9375rem] font-medium transition-colors hover:border-primary hover:bg-accent hover:text-accent-foreground"
                >
                  {z.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
          {retail ? (
            <p className="rounded-[10px] bg-muted/60 px-3.5 py-2.5 text-sm text-muted-foreground sm:col-span-2">
              Pesanan retail tidak dikenai {ISTILAH.layanan.toLowerCase()} (tanpa set-up buffet/stall).
            </p>
          ) : (
            <div className="flex flex-col gap-3 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">{ISTILAH.layanan}</span>
                <div className="flex gap-1.5" role="group" aria-label="Cara mengisi layanan">
                  <button type="button" aria-pressed={!layananPersen} onClick={() => layananPersen && aturLayananPersen(false)} className={chipKecil(!layananPersen)}>
                    Nominal
                  </button>
                  <button type="button" aria-pressed={layananPersen} onClick={() => !layananPersen && aturLayananPersen(true)} className={chipKecil(layananPersen)}>
                    Hitung dari persen
                  </button>
                </div>
              </div>
              {layananPersen ? (
              <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
          <Bidang label="Layanan perlengkapan (%)" nama="service_charge_percent">
            <Input
              id="service_charge_percent"
              inputMode="decimal"
              value={f.service_charge_percent}
              onChange={(e) => ubah("service_charge_percent", e.target.value)}
              placeholder="15"
              className="angka tabular-nums"
            />
          </Bidang>
          <Bidang label="Minimum layanan (Rp)" nama="service_charge_minimum">
            <IsianRupiah
              id="service_charge_minimum"
              value={f.service_charge_minimum}
              onChange={(teks) => ubah("service_charge_minimum", teks)}
              placeholder="mis. 1.500.000"
              aria-label="Minimum layanan perlengkapan"
            />
          </Bidang>
              </div>
              ) : (
                // D-215: keterangan tercetak persis seperti ditulis, nominal tetap — tanpa PBJT.
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
                  <InputSaran
                    value={f.service_charge_label}
                    onChange={(v) => ubah("service_charge_label", v)}
                    saran={saranLayanan}
                    placeholder={ISTILAH.layanan}
                    aria-label="Keterangan layanan (tercetak)"
                  />
                  <IsianRupiah id="service_charge_flat" value={f.service_charge_flat} onChange={(teks) => ubah("service_charge_flat", teks)} placeholder="0" aria-label="Nominal layanan" />
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                {layananPersen ? (
                  <>
                    Dihitung dari {rupiah(total.dasar_service_charge)} → layanan <b className="font-mono font-semibold text-foreground">{rupiah(total.service_charge_amount)}</b>
                  </>
                ) : (
                  <>
                    Tercetak “{f.service_charge_label.trim() || ISTILAH.layanan}” <b className="font-mono font-semibold text-foreground">{rupiah(total.service_charge_amount)}</b> · tidak kena {ISTILAH.pajak}. Pilih lokasi di atas untuk mengisi minimum S&amp;K.
                  </>
                )}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="pb1_percent">{ISTILAH.pajak} (%)</Label>
            <div className="flex items-center gap-3">
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm">
                <Checkbox id="pb1_enabled" checked={f.pb1_enabled} onCheckedChange={(v) => ubah("pb1_enabled", v === true)} />
                Kenakan
              </label>
              <Input
                id="pb1_percent"
                inputMode="decimal"
                value={f.pb1_percent}
                onChange={(e) => ubah("pb1_percent", e.target.value)}
                placeholder="10"
                aria-label={`Persen ${ISTILAH.pajak}`}
                disabled={!f.pb1_enabled}
                className="angka tabular-nums"
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {f.pb1_enabled ? (
                <>
                  Dari {rupiah(total.dasar_pb1)} → <b className="font-mono font-semibold text-foreground">{rupiah(total.pb1_amount)}</b>
                </>
              ) : (
                `Tidak dikenakan ${ISTILAH.pajak}.`
              )}
            </p>
            {total.ppn_amount.gt(0) ? (
              <p className="text-sm text-muted-foreground">
                {labelPpn(f.ppn_percent)}: {rupiah(total.ppn_amount)} dari sewa alat {rupiah(total.dasar_ppn)}
              </p>
            ) : null}
          </div>

          <Bidang label={`${ISTILAH.delivery} (Rp)`} nama="delivery_amount" galat={keadaan.galat?.delivery_amount}>
            <IsianRupiah id="delivery_amount" value={f.delivery_amount} onChange={(teks) => ubah("delivery_amount", teks)} placeholder="0" />
            <p className="text-sm text-muted-foreground">Ongkos kirim, di luar layanan &amp; {ISTILAH.pajak}.</p>
          </Bidang>
        </div>
      </BagianForm>

      {/* ---------- Biaya lain bernama — satu langkah dengan layanan & pajak (D-215) ---------- */}
      <BagianForm
        judul="Biaya lain & potongan"
        keterangan="Opsional. Biaya lain di luar menu (mis. “Tim Servis 1 orang”), atau isi angka minus untuk potongan. Boleh dilewati."
      >
        {keadaan.galat?.biaya_tambahan ? (
          <p className="text-sm text-destructive">{keadaan.galat.biaya_tambahan}</p>
        ) : null}

        {f.biaya_tambahan.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {f.biaya_tambahan.map((b, i) => (
              <li key={b.kunci} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <InputSaran
                    value={b.label}
                    onChange={(v) => ubahTambahan(i, { label: v })}
                    saran={saranBiayaLain}
                    placeholder="Nama biaya, mis. Tim servis 1 orang"
                    aria-label={`Nama biaya tambahan ${i + 1}`}
                  />
                </div>
                <IsianRupiah
                  bolehMinus
                  value={b.amount}
                  data-biaya={i}
                  onChange={(teks) => ubahTambahan(i, { amount: teks })}
                  placeholder="0"
                  aria-label={`Jumlah biaya tambahan ${i + 1}`}
                  className="w-40 shrink-0 text-right"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    catat();
                    ubah(
                      "biaya_tambahan",
                      f.biaya_tambahan.filter((_, y) => y !== i),
                    );
                    beritahu(`Biaya tambahan${b.label.trim() ? ` "${b.label.trim()}"` : ""} dihapus`);
                  }}
                  aria-label={`Hapus biaya tambahan ${i + 1}`}
                >
                  <Trash2 className="size-4" />
                </Button>
                </div>
                {/* D-215: layanan yang masih diketik di sini → arahkan ke bagian Layanan, sekali ketuk. */}
                {!retail && /layanan|service/i.test(b.label) && (uraikanRupiah(b.amount)?.gt(0) ?? false) && !f.service_charge_flat.trim() && !f.service_charge_percent.trim() ? (
                  <button
                    type="button"
                    onClick={() => pindahKeLayanan(i)}
                    className="inline-flex w-fit items-center gap-1.5 rounded-full bg-info-halus px-2.5 py-0.5 text-xs font-medium text-primary-strong hover:bg-accent"
                    aria-label={`Pindahkan biaya tambahan ${i + 1} ke Layanan`}
                  >
                    Ini biaya layanan? Pindahkan ke bagian Layanan
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada biaya tambahan.</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Tambah cepat:</span>
          {saranBiayaLain.slice(0, 6).map((nama) => (
            <button
              key={nama}
              type="button"
              onClick={() => {
                const i = f.biaya_tambahan.length;
                catat();
                ubah("biaya_tambahan", [...f.biaya_tambahan, { ...tambahanKosong(), label: nama }]);
                setTimeout(() => document.querySelector<HTMLInputElement>(`[data-biaya="${i}"]`)?.focus(), 60);
              }}
              className="min-h-8 rounded-full border bg-card px-3 text-[0.8125rem] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              + {nama}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              catat();
              ubah("biaya_tambahan", [...f.biaya_tambahan, tambahanKosong()]);
            }}
          >
            <Plus className="size-4" />
            Tambah biaya
          </Button>
          <Button type="button" variant="outline" className="h-auto min-h-10 max-w-full shrink py-2 text-left whitespace-normal" onClick={usulkanPembulatan}>
            <Calculator className="size-4" />
            Bulatkan total ke bawah (kelipatan Rp100.000)
          </Button>
        </div>
      </BagianForm>

      {/* ---------- Penandatangan ---------- */}
      {penandatangan.length > 1 ? (
        <BagianForm
          judul="Penandatangan"
          keterangan="Nama dan tanda tangannya yang tercetak di kaki dokumen."
        >
          <Bidang label="Ditandatangani oleh" nama="signatory_id">
            <div id="signatory_id" className="flex flex-wrap gap-1.5" role="group" aria-label="Ditandatangani oleh">
              {penandatangan.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={f.signatory_id === o.id}
                  onClick={() => ubah("signatory_id", o.id)}
                  className={chip(f.signatory_id === o.id)}
                >
                  {o.nama}
                </button>
              ))}
            </div>
          </Bidang>
        </BagianForm>
      ) : null}

      </div>

      <div id="bagian-6" className="flex scroll-mt-32 flex-col gap-3.5">
      {/* ---------- Syarat & catatan ---------- */}
      <BagianForm nomor={7} judul="Syarat & catatan untuk klien" keterangan="Isi S&K standar sesuai jenis pesanan, tambahkan catatan untuk customer, lalu simpan.">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <Checkbox
            id="show_payment_terms"
            checked={f.show_payment_terms}
            onCheckedChange={(v) => ubah("show_payment_terms", v === true)}
          />
          Cetak syarat pembayaran di dokumen
        </label>
        {syaratInvoice && f.show_payment_terms ? (
          // Rama 22 Des (D-284): S&K lengkap cukup di quotation; invoice bawaannya hanya Termin Pembayaran.
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <Checkbox
              id="sk_lengkap"
              className="mt-0.5"
              checked={banyakBagian(f.payment_terms) > 1}
              onCheckedChange={(v) =>
                setF((lama) => ({
                  ...lama,
                  payment_terms:
                    v === true
                      ? (syaratInvoice.lengkap ?? (syarat.length ? rakitSyarat(syarat, jenisSyarat) : lama.payment_terms))
                      : (terminSaja(lama.payment_terms) ?? syaratInvoice.termin),
                }))
              }
            />
            <span>
              Cetak S&amp;K versi lengkap
              <span className="block text-xs text-muted-foreground">Tanpa centang, invoice hanya memuat bagian Termin Pembayaran.</span>
            </span>
          </label>
        ) : null}


        {syarat.length > 0 && (!syaratInvoice || banyakBagian(f.payment_terms) > 1) ? (
          <div className="flex flex-col gap-2 rounded-xl bg-muted/40 p-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Jenis pesanan untuk S&K">
              <span className="mr-1 text-xs text-muted-foreground">S&amp;K untuk:</span>
              {(
                [
                  ["buffetStall", "Buffet & Stall"],
                  ["box", "Nasi / Snack Box"],
                  ["setMenu", "Set Menu"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={jenisSyarat[k]}
                  onClick={() => {
                    // Rama 22 Des: memilih chip langsung mengganti isi S&K (dulu baru berubah setelah "Isi ulang").
                    const baru = { ...jenisSyarat, [k]: !jenisSyarat[k] };
                    setPilihSyarat((lama) => ({ ...lama, [k]: baru[k] }));
                    if (!baru.buffetStall && !baru.box && !baru.setMenu) return;
                    const lama = f.payment_terms;
                    setF((x) => ({ ...x, show_payment_terms: true, payment_terms: rakitSyarat(syarat, baru) }));
                    toast.success("Isi S&K disesuaikan dengan jenis pesanan.", {
                      action: { label: "Batalkan", onClick: () => ubah("payment_terms", lama) },
                    });
                  }}
                  className={chip(jenisSyarat[k])}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => setF((lama) => ({ ...lama, show_payment_terms: true, payment_terms: rakitSyarat(syarat, jenisSyarat) }))}
              >
                {f.payment_terms.trim() ? "Isi ulang S&K standar" : "Isi S&K standar"}
              </Button>
              <span className="text-xs text-muted-foreground">
                Bagian dipilih otomatis dari rincian; teksnya tetap bisa diubah di bawah.
              </span>
            </div>
          </div>
        ) : null}

        {f.show_payment_terms ? (
          <Bidang label="Syarat pembayaran" nama="payment_terms">
            {/* Tampil rapi seperti di dokumen (butir bernomor, indentasi gantung); teks mentahnya dibuka lewat "Ubah teks" (D-163). */}
            {ubahSyarat || !f.payment_terms.trim() ? (
              <div className="flex flex-col gap-2">
                <Textarea
                  id="payment_terms"
                  rows={Math.min(16, Math.max(4, f.payment_terms.split("\n").length + 1))}
                  value={f.payment_terms}
                  onChange={(e) => ubah("payment_terms", e.target.value)}
                  placeholder={"Termin pembayaran:\n1 Uang muka 50% saat pemesanan\n2 Pelunasan H-3 acara"}
                  autoFocus={ubahSyarat}
                />
                <p className="text-xs text-muted-foreground">Satu butir satu baris, awali dengan nomornya (1, 2, 3…). Nomor otomatis dirapikan di dokumen.</p>
                {f.payment_terms.trim() ? (
                  <Button type="button" size="sm" variant="outline" className="self-start rounded-full" onClick={() => setUbahSyarat(false)}>
                    <Check className="size-4" />
                    Selesai mengubah
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
                <div className={cn("relative", lipatSyarat && "max-h-56 overflow-hidden")}>
                  <TeksSyarat teks={f.payment_terms} lapang className="text-sm leading-relaxed text-foreground" />
                  {lipatSyarat ? (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-card to-transparent" />
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {barisSyarat > 12 ? (
                    <Button type="button" size="sm" variant="outline" className="rounded-full" onClick={() => setLihatSyarat((x) => !x)} aria-expanded={lihatSyarat}>
                      <ChevronDown className={cn("size-4 transition-transform duration-200 ease-out", lihatSyarat && "rotate-180")} />
                      {lihatSyarat ? "Ringkas S&K" : `Lihat semua S&K (${barisSyarat} baris)`}
                    </Button>
                  ) : null}
                  <Button type="button" size="sm" variant="ghost" className="rounded-full text-primary" onClick={() => setUbahSyarat(true)}>
                    <Pencil className="size-3.5" />
                    Ubah teks
                  </Button>
                </div>
              </div>
            )}
          </Bidang>
        ) : null}

        <Bidang label="Catatan untuk klien" nama="notes">
          <Textarea
            id="notes"
            rows={3}
            value={f.notes}
            onChange={(e) => ubah("notes", e.target.value)}
            placeholder="Tercetak di quotation/invoice — catatan untuk dapur ditulis di langkah 5"
          />
        </Bidang>
      </BagianForm>
      </div>

      <CekSebelumSimpan
        tampil
        selesai={selesai}
        onPergi={lompat}
        adaJenis={Boolean(jenis)}
        aksi={
          <>
            {totalRincian()}
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              {kop ? <TombolPratinjau isi={isiDokumen} className="h-11 px-4" /> : null}
              <Button type="submit" className="h-11 px-5" disabled={sedangKirim}>
                {sedangKirim ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" />}
                {sedangKirim ? "Menyimpan…" : istilah.tombolSimpan}
              </Button>
            </div>
          </>
        }
      />

      </div>

      {/* ---------- Bilah simpan (D-142): menempel di bawah layar, selebar form, di semua ukuran ---------- */}
      <div className="sticky bottom-3 z-20 flex items-center gap-3 rounded-[14px] border lg:hidden bg-card/95 px-4 py-2.5 shadow-[0_-6px_24px_-14px_rgba(31,42,92,0.35)] backdrop-blur sm:px-5">
        {totalRincian()}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          {tombolRiwayat("size-10 sm:size-11", true)}
          <Button type="button" variant="ghost" className="hidden h-11 text-muted-foreground sm:inline-flex" render={<Link href={istilah.batalHref} />}>
            Batal
          </Button>
          {kop ? <TombolPratinjau isi={isiDokumen} ringkas className="h-10 px-2.5 sm:h-11 sm:px-4" /> : null}
          <Button type="submit" className="h-11 px-5" disabled={sedangKirim}>
            {sedangKirim ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" />}
            {sedangKirim ? (
              "Menyimpan…"
            ) : (
              <>
                <span className="sm:hidden">Simpan</span>
                <span className="hidden sm:inline">{istilah.tombolSimpan}</span>
              </>
            )}
          </Button>
        </div>
      </div>
      <RekapSimpan
        buka={bukaCek}
        onTutup={() => setBukaCek(false)}
        onSimpan={() => {
          setBukaCek(false);
          lolosCek.current = true;
          refForm.current?.requestSubmit();
        }}
        onPergi={(n, kunci, wajib) => {
          setBukaCek(false);
          if (!kunci) return lompat(n);
          // Tunggu dialog tertutup (fokusnya dilepas) sebelum layar & kursor dibawa ke baris.
          setTimeout(() => (wajib ? tunjukGalat({ pesan: "", kunciBaris: kunci, kolom: "item_name" }) : sorotBaris(kunci)), 220);
        }}
        istilah={istilah}
        f={f}
        items={itemsSesi}
        pelanggan={pelanggan.find((p) => p.id === f.customer_id)}
        sumber={sumber}
        tanggal={tanggalAcaraIsi}
        rincian={rincianTotal}
        subtotal={total.subtotal.toNumber()}
        grandTotal={total.grand_total.toNumber()}
        paket={paket}
        namaPenandatangan={penandatangan.find((p) => p.id === f.signatory_id)?.nama}
      />
    </form>
  );
}

/* -------------------------------------------------------------------------
   Satu baris item, lengkap dengan sub-itemnya
   ------------------------------------------------------------------------- */

function BarisItem({
  baris,
  nomor,
  menu,
  onKategoriMenu,
  onMenuBaru,
  opsiBaris,
  onPilihSaran,
  pilihanSesi,
  bisaHapus,
  bisaNaik,
  bisaTurun,
  onUbah,
  onPindahSesi,
  onHapus,
  onSalin,
  onSisip,
  onPindah,
  saranSatuan,
  jumlahTamu,
  retail,
  paketAsal,
  galat = false,
  isiGalat,
  onJadikanAlat,
  onJadikanCatatan,
  onHariBerikutnya,
}: {
  baris: BarisForm;
  nomor: number;
  /** Baris ini menahan simpan (galat server yang belum dibetulkan) — diberi garis merah. */
  galat?: boolean;
  /** Kunci isi yang menahan simpan. */
  isiGalat?: Set<string>;
  /** Pindahkan baris ini ke section Sewa alat (D-211); kosong = tidak bisa (paket / isi berharga). */
  onJadikanAlat?: () => void;
  /** Baris "NOTED: …" → Catatan untuk dapur & tim (D-212); kosong = bukan baris catatan. */
  onJadikanCatatan?: () => void;
  /** Baris berjudul hari → salin ke hari berikutnya (D-217); kosong = judulnya bukan judul hari. */
  onHariBerikutnya?: () => void;
  menu: PilihanMenu[];
  /** Kategori menu baru diisi dari sub-item (D-159). */
  onKategoriMenu: (idMenu: string, kategori: string) => void;
  /** Isi ketik manual didaftarkan ke data menu (D-159). */
  onMenuBaru: (m: PilihanMenu) => void;
  /** Saran nama baris (D-141): paket, menu dapur, katalog, menu yang pernah dijual. */
  opsiBaris: OpsiMenu[];
  onPilihSaran: (o: OpsiMenu) => void;
  /** Sesi dokumen ini; kosong = form tanpa sesi, pilihan pindah sesi tidak tampil. */
  pilihanSesi: { kunci: string; label: string }[];
  bisaHapus: boolean;
  bisaNaik: boolean;
  bisaTurun: boolean;
  /** aksi: undefined = ketikan, "" = aksi tanpa notifikasi, teks = aksi + notifikasi "Batalkan". */
  onUbah: (perubahan: Partial<BarisForm>, aksi?: string) => void;
  onPindahSesi: (kunci: string | undefined) => void;
  onHapus: () => void;
  onSalin: () => void;
  onSisip: () => void;
  onPindah: (arah: -1 | 1) => void;
  saranSatuan: readonly string[];
  /** Jumlah tamu dari bagian Acara — tombol cepat untuk mengisi porsi. */
  jumlahTamu: string;
  /** Pesanan retail (D-070): tanpa layanan perlengkapan. */
  retail: boolean;
  /** Paket asal baris ini — pembanding isi & harga untuk upgrade/tambah/kurangi (D-070). */
  paketAsal?: PilihanPaket;
}) {
  const nilai = subtotalBaris({
    day: uraikanJumlah(baris.day) ?? 1,
    qty: uraikanJumlah(baris.qty) ?? 0,
    pax: uraikanJumlah(baris.pax) ?? null,
    price: uraikanRupiah(baris.price) ?? 0,
    is_compliment: baris.is_compliment,
  });


  // id dari useId, bukan baris.kunci (UUID acak berbeda di server & browser → hydration mismatch).
  const idBaris = useId();
  // Sub-item yang sedang ditukar menunya (indeks), hanya satu sekaligus.
  const [tukar, setTukar] = useState<number | null>(null);
  // Kartu "Daftarkan ke menu" (D-165): indeks isi yang sedang didaftarkan.
  const [daftar, setDaftar] = useState<number | null>(null);
  const [palet, setPalet] = useState(false);
  const menuPerId = useMemo(() => new Map(menu.map((m) => [m.id, m])), [menu]);

  const dariPaket = Boolean(baris.package_id);
  // Jumlah pesanan belum diisi: Qty dan Pax sama-sama kosong/1 (dokumen Tiska memakai salah satunya).
  const satuAtauKosong = (v: string) => !v.trim() || v.trim() === "1";
  const jumlahBelum = satuAtauKosong(baris.pax) && satuAtauKosong(baris.qty);
  const anakBerharga = (a: BarisForm["children"][number]) => Boolean(a.price.trim() || a.qty.trim() || a.unit.trim() || a.pax.trim() || a.day.trim());
  const [hargaIsi, setHargaIsi] = useState(() => baris.children.some(anakBerharga));
  const [tambahIsi, setTambahIsi] = useState(false);
  const [tulisCatatan, setTulisCatatan] = useState(false);
  // Sub-item yang kotak catatannya sedang dibuka (kunci isi); yang sudah bercatatan selalu tampil.
  const [catatanIsi, setCatatanIsi] = useState<string | null>(null);
  const [bukaHitung, setBukaHitung] = useState(false);
  const sesiLain = pilihanSesi.filter((x) => x.kunci !== baris.sesi_kunci);
  // Isi yang baru ditambah lewat "Tulis isi sendiri" langsung siap diketik.
  const [fokusIsi, setFokusIsi] = useState<string | null>(null);

  /** Mengubah satu sub-item tanpa menyentuh saudaranya. */
  function ubahAnak(j: number, ubahan: Partial<BarisForm["children"][number]>, aksi?: string) {
    onUbah(
      {
        children: baris.children.map((x, y) => (y === j ? { ...x, ...ubahan } : x)),
      },
      aksi,
    );
  }
  // Urutan sajian (D-159): isi baru diselipkan di tempat kategorinya (starter → … → minuman); isi lama tidak diacak.
  const peringkat = (a: Pick<BarisForm["children"][number], "item_name" | "menu_id">) => peringkatIsi(a.item_name, a.menu_id ? menuPerId.get(a.menu_id)?.kategori : null);
  function tambahAnak(isi: Partial<BarisForm["children"][number]>) {
    const kunci = crypto.randomUUID();
    const baru = { kunci, item_name: "", day: "", unit: "", qty: "", pax: "", price: "", ...isi };
    // Isi kosong ("Tulis isi sendiri") di akhir: namanya belum ada, belum bisa ditebak tempatnya.
    const i = baru.item_name.trim() ? posisiSisipIsi(baris.children.map(peringkat), peringkat(baru)) : baris.children.length;
    onUbah({ children: [...baris.children.slice(0, i), baru, ...baris.children.slice(i)] }, "");
    if (!isi.item_name) setFokusIsi(kunci);
    else sorotIsi(kunci);
  }
  /** Pindah isi (tombol naik/turun atau seret-lepas); isi yang dipindah menyala sebentar. */
  function pindahAnak(dari: number, ke: number) {
    if (ke < 0 || ke >= baris.children.length || dari === ke) return;
    const x = [...baris.children];
    const [a] = x.splice(dari, 1);
    x.splice(ke, 0, a);
    onUbah({ children: x }, `"${a.item_name.trim() || "Isi"}" pindah ke urutan ${ke + 1}`);
    sorotIsi(a.kunci);
  }
  /** Isi kategori menu dari sub-item: tersimpan di data menu, isi pindah ke tempat kategorinya. */
  async function isiKategori(j: number, kategori: string) {
    const a = baris.children[j];
    if (!a.menu_id) return;
    const h = await kategoriMenuDariDokumen(a.menu_id, kategori);
    if (!h.ok) return void toast.error(h.pesan);
    onKategoriMenu(a.menu_id, kategori);
    const lain = baris.children.filter((_, y) => y !== j);
    const i = posisiSisipIsi(lain.map(peringkat), peringkatIsi(a.item_name, kategori));
    onUbah({ children: [...lain.slice(0, i), a, ...lain.slice(i)] }, "");
    sorotIsi(a.kunci);
    toast.success(h.pesan);
  }
  /** Isi ketik manual → data menu (baru, atau ditautkan bila namanya sudah ada) + kategori; isi pindah ke tempatnya. */
  /** Tautkan isi ke menu (baru dari kartu, atau yang sudah ada); teks di dokumen tetap. */
  function tautkanIsi(j: number, m: PilihanMenu) {
    const a = baris.children[j];
    const tertaut = { ...a, menu_id: m.id };
    const lain = baris.children.filter((_, y) => y !== j);
    const i = posisiSisipIsi(lain.map(peringkat), peringkatIsi(a.item_name, m.kategori));
    onUbah({ children: [...lain.slice(0, i), tertaut, ...lain.slice(i)] }, "");
    sorotIsi(a.kunci);
  }
  async function daftarkanIsi(j: number, d: DataMenuBaru): Promise<boolean> {
    const a = baris.children[j];
    const h = await daftarkanMenuDariDokumen(d.nama, d.kategori, { namaEn: d.namaEn, keterangan: d.keterangan });
    if (!h.ok || !h.menu) {
      toast.error(h.pesan);
      return false;
    }
    onMenuBaru(h.menu);
    toast.success(h.pesan);
    if (!baris.children[j] || baris.children[j].kunci !== a.kunci) return true;
    const lain = baris.children.filter((_, y) => y !== j);
    const i = posisiSisipIsi(lain.map(peringkat), peringkatIsi(a.item_name, h.menu.kategori));
    onUbah({ children: [...lain.slice(0, i), { ...a, menu_id: h.menu.id }, ...lain.slice(i)] }, "");
    sorotIsi(a.kunci);
    return true;
  }
  const sorotIsi = (kunci: string) =>
    setTimeout(() => {
      document
        .querySelector<HTMLElement>(`[data-kunci-isi="${kunci}"]`)
        ?.animate?.([{ backgroundColor: "color-mix(in oklab, var(--primary) 16%, transparent)" }, { backgroundColor: "transparent" }], { duration: 1600, easing: "ease-out" });
    }, 40);
  const [seretIsi, setSeretIsi] = useState<number | null>(null);
  const [sasaranIsi, setSasaranIsi] = useState<number | null>(null);

  const angka = (s: string, bawaan: string) => (s.trim() ? s.trim() : bawaan);

  // Perubahan terhadap isi asli paket (D-070): ditukar / tambahan / dikurangi.
  // Paket pilihan per kategori tidak punya "isi asli" — isinya dipilih lewat PilihSlot.
  const paketTetap = paketAsal && !paketAsal.slot.length ? paketAsal : undefined;
  const asliIds = new Set(paketTetap?.isi.map((m) => m.id) ?? []);
  const statusIsi = (a: BarisForm["children"][number]): "asli" | "ditukar" | "tambahan" =>
    a.swapped_from_menu_id ? "ditukar" : paketTetap && (!a.menu_id || !asliIds.has(a.menu_id)) ? "tambahan" : "asli";
  const dikurangi = paketTetap ? paketTetap.isi.filter((m) => !baris.children.some((a) => a.menu_id === m.id || a.swapped_from_menu_id === m.id)) : [];
  const adaUbahanPaket = Boolean(paketTetap) && (dikurangi.length > 0 || baris.children.some((a) => statusIsi(a) !== "asli"));
  const hargaDasar = paketAsal ? Number(paketAsal.harga) : null;
  const hargaKini = uraikanRupiah(baris.price)?.toNumber() ?? 0;
  const selisih = hargaDasar === null ? 0 : hargaKini - hargaDasar;
  const geserHarga = (n: number) => onUbah({ price: Math.max(0, hargaKini + n).toLocaleString("id-ID") }, "");
  const label = "text-[0.8125rem] font-medium text-muted-foreground";

  return (
    <li
      data-kunci-baris={baris.kunci}
      data-galat={galat || undefined}
      className={cn(
        "group/baris @container relative -mx-3 flex flex-col gap-3.5 rounded-[12px] px-3 py-5 transition-[background-color,box-shadow] duration-300",
        galat && "bg-destructive/[0.035] shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--destructive)_45%,transparent)]",
      )}
    >
      {/* Kepala baris (D-142): nomor + nama menu (dengan saran) + nilai + urutan + pilihan.
          Nama langsung bisa diketik di sini; tidak ada judul kembar di atas kotak nama. */}
      <div className="flex items-start gap-2.5">
        <span data-nomor-baris className="mt-2 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent font-mono text-sm font-semibold text-primary">{nomor}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <InputMenu
            value={baris.item_name}
            // Diketik ulang = bukan lagi menu yang dipilih dari saran.
            onChange={(v) => onUbah({ item_name: v, ...(baris.menu_id ? { menu_id: undefined } : {}) })}
            opsi={opsiBaris}
            onPilih={onPilihSaran}
            placeholder="Ketik nama menu atau paket…"
            className="text-base font-medium"
            inputProps={{ id: `nama-${idBaris}`, "data-nama-baris": nomor, "aria-label": `Nama menu baris ${nomor}` }}
          />
          {dariPaket || baris.menu_id ? (
            <span className="text-xs text-muted-foreground">{dariPaket ? "Dari paket" : "Tertaut ke menu dapur"}</span>
          ) : null}
          {baris.is_compliment ? (
            <button
              type="button"
              onClick={() => onUbah({ is_compliment: false }, "")}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-lunas-halus px-2.5 py-0.5 text-xs font-medium text-lunas hover:bg-lunas-halus/70"
              title="Ketuk untuk menagihkan baris ini lagi"
              aria-label={`Batalkan compliment baris ${nomor}`}
            >
              <Gift className="size-3.5" strokeWidth={1.75} />
              Compliment · tidak ditagihkan
              <X className="size-3" />
            </button>
          ) : null}
          {/* D-217: judul hari → satu ketuk membuat hari berikutnya dengan nomor & tanggal yang sudah maju. */}
          {onHariBerikutnya ? (
            <button
              type="button"
              onClick={onHariBerikutnya}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-info-halus px-2.5 py-0.5 text-xs font-medium text-primary-strong hover:bg-accent"
              aria-label={`Salin baris ${nomor} ke hari berikutnya`}
            >
              <CalendarPlus className="size-3.5" strokeWidth={1.75} />
              Salin ke hari berikutnya
            </button>
          ) : null}
          {/* D-212: baris catatan ("NOTED: …") diarahkan ke kolom catatannya sendiri. */}
          {onJadikanCatatan ? (
            <button
              type="button"
              onClick={onJadikanCatatan}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-info-halus px-2.5 py-0.5 text-xs font-medium text-primary-strong hover:bg-accent"
              aria-label={`Pindahkan baris ${nomor} ke Catatan untuk dapur & tim`}
            >
              <MessageSquareText className="size-3.5" strokeWidth={1.75} />
              Ini catatan? Pindah ke Catatan dapur &amp; tim
            </button>
          ) : null}
          {/* D-211: nama yang tampak alat/dekor diketik di Menu → arahkan ke tempatnya, sekali ketuk. */}
          {onJadikanAlat && tampakAlat(baris.item_name) ? (
            <button
              type="button"
              onClick={onJadikanAlat}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-info-halus px-2.5 py-0.5 text-xs font-medium text-primary-strong hover:bg-accent"
              aria-label={`Pindahkan baris ${nomor} ke Sewa alat`}
            >
              <Armchair className="size-3.5" strokeWidth={1.75} />
              Alat atau dekor? Pindah ke Sewa alat
            </button>
          ) : null}
        </div>
        <span className={cn("uang mt-2.5 hidden shrink-0 text-base @lg:inline", baris.is_compliment && "text-muted-foreground line-through")}>{rupiah(nilai)}</span>
        {/* Urutan langsung terlihat: naik/turun di kepala baris, bukan tersembunyi di menu "…". */}
        <div className="hidden shrink-0 items-center @lg:flex">
          <Button type="button" variant="ghost" size="icon" className="size-9 text-muted-foreground" disabled={!bisaNaik} onClick={() => onPindah(-1)} aria-label={`Naikkan baris ${nomor}`} title="Naikkan">
            <ArrowUp className="size-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-9 text-muted-foreground" disabled={!bisaTurun} onClick={() => onPindah(1)} aria-label={`Turunkan baris ${nomor}`} title="Turunkan">
            <ArrowDown className="size-4" />
          </Button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button type="button" variant="ghost" size="icon" className="size-9 shrink-0 text-muted-foreground" aria-label={`Pilihan baris ${nomor}`} />}>
            <MoreHorizontal className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={onSisip}>
              <Plus className="size-4" />
              Sisipkan baris di bawah
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onSalin}>
              <Copy className="size-4" />
              Salin baris ini
            </DropdownMenuItem>
            {onHariBerikutnya ? (
              <DropdownMenuItem onClick={onHariBerikutnya}>
                <CalendarPlus className="size-4" />
                Salin ke hari berikutnya
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem disabled={!bisaNaik} onClick={() => onPindah(-1)}>
              <ArrowUp className="size-4" />
              Pindah ke atas
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!bisaTurun} onClick={() => onPindah(1)}>
              <ArrowDown className="size-4" />
              Pindah ke bawah
            </DropdownMenuItem>
            {sesiLain.length ? <DropdownMenuSeparator /> : null}
            {sesiLain.length
              ? sesiLain.map((x) => (
                  <DropdownMenuItem key={x.kunci} onClick={() => onPindahSesi(x.kunci)}>
                    <ArrowLeftRight className="size-4" />
                    Pindah ke {x.label}
                  </DropdownMenuItem>
                ))
              : null}
            {onJadikanCatatan ? (
              <DropdownMenuItem onClick={onJadikanCatatan}>
                <MessageSquareText className="size-4" />
                Pindah ke Catatan dapur &amp; tim
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem disabled={!onJadikanAlat} onClick={onJadikanAlat}>
              <Armchair className="size-4" />
              Pindah ke Sewa alat
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={!bisaHapus} onClick={onHapus} aria-label={`Hapus baris ${nomor}`}>
              <Trash2 className="size-4" />
              Hapus baris
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Isian: nama selebar penuh, lalu angka-angkanya berlabel. Lebar mengikuti
          kartu (container query), bukan layar. */}
      {/* Isian rata dengan nama (sejajar setelah nomor) supaya satu baris terbaca satu kelompok. */}
      <div className="flex flex-col gap-3.5 pl-[2.375rem]">

        {/* Day × Qty × Pax × Vol. × Harga Satuan (D-157): kolom & istilah SAMA dengan tabel quotation/invoice
            cetak, urutan sama. Dipisah, bukan dikalikan sendiri oleh yang mengetik: dokumen yang menulis
            "390 box" menghilangkan keterangan 130 per hari selama tiga hari — angka itu dipakai dapur. */}
        {/* Lebar mengikuti isinya (D-162): angka pendek sempit, Vol. sedang, Harga Satuan paling lebar. */}
        <div className="grid grid-cols-3 gap-3 @xl:grid-cols-[72px_96px_96px_minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="flex flex-col gap-1.5">
            <Label className={label} htmlFor={`hari-${idBaris}`}>
              Day
            </Label>
            <Input
              id={`hari-${idBaris}`}
              aria-label={`Jumlah hari baris ${nomor}`}
              inputMode="decimal"
              value={baris.day}
              onChange={(e) => onUbah({ day: e.target.value })}
              placeholder="1"
              className="angka text-center tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className={label} htmlFor={`qty-${idBaris}`}>
              Qty
            </Label>
            <Input
              id={`qty-${idBaris}`}
              aria-label={`Qty baris ${nomor}`}
              inputMode="decimal"
              value={baris.qty}
              onChange={(e) => onUbah({ qty: e.target.value })}
              placeholder="1"
              className={cn("angka text-center tabular-nums", dariPaket && jumlahBelum && "border-perhatian-garis bg-perhatian-halus")}
            />
          </div>

          {/* Pax membawa banyaknya pesanan (236 box, 150 porsi). Kosong berarti
              satu, bukan nol — itu yang membuat dokumen lama bernilai sama. */}
          <div className="flex flex-col gap-1.5">
            <Label className={label} htmlFor={`pax-${idBaris}`}>
              Pax
            </Label>
            <Input
              id={`pax-${idBaris}`}
              aria-label={`Jumlah pax baris ${nomor}`}
              inputMode="numeric"
              value={baris.pax}
              onChange={(e) => onUbah({ pax: e.target.value })}
              placeholder="1"
              title="Nilai baris = Day × Qty × Pax × Harga Satuan. Kosong berarti 1."
              className={cn("angka text-center tabular-nums", dariPaket && jumlahBelum && "border-perhatian-garis bg-perhatian-halus")}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className={label} htmlFor={`satuan-${idBaris}`}>
              Vol.
            </Label>
            <InputSaran
              id={`satuan-${idBaris}`}
              aria-label={`Satuan baris ${nomor}`}
              value={baris.unit}
              onChange={(v) => onUbah({ unit: v })}
              saran={saranSatuan}
              placeholder="box, porsi…"
            />
          </div>

          <div className="col-span-2 flex flex-col gap-1.5 @xl:col-span-1">
            <Label className={label} htmlFor={`harga-${idBaris}`}>
              {baris.is_compliment ? "Nilai (tidak tercetak)" : "Harga Satuan"}
            </Label>
            <IsianRupiah id={`harga-${idBaris}`} bolehMinus value={baris.price} onChange={(teks) => onUbah({ price: teks })} placeholder="0" className="text-base" />
            {/* D-208: compliment langsung di sebelah harganya — dulu tersembunyi di "Dihitung … Ubah". */}
            <label className="flex w-fit cursor-pointer items-center gap-1.5 text-[0.8125rem] text-muted-foreground">
              <Checkbox checked={baris.is_compliment} onCheckedChange={(v) => onUbah({ is_compliment: v === true }, "")} aria-label={`Compliment baris ${nomor}`} />
              Compliment — gratis, harga & total tidak tercetak
            </label>
          </div>
        </div>

        {(dariPaket && jumlahBelum) || (jumlahTamu.trim() && jumlahBelum) ? (
          <div className="-mt-1 flex flex-wrap items-center gap-2">
            {dariPaket && jumlahBelum ? <p className="text-sm font-medium text-perhatian">Isi Qty atau Pax yang dipesan supaya nilainya benar.</p> : null}
            {/^\d+$/.test(jumlahTamu.trim()) && jumlahTamu.trim() !== baris.pax.trim() ? (
              <button
                type="button"
                onClick={() => onUbah({ pax: jumlahTamu.trim() })}
                className="min-h-8 rounded-full border border-primary/30 bg-accent px-3 text-[0.8125rem] font-medium text-accent-foreground hover:border-primary"
              >
                Pax = jumlah tamu ({Number(jumlahTamu).toLocaleString("id-ID")})
              </button>
            ) : null}
          </div>
        ) : null}


        {/* Rumus & "Dihitung" satu baris (D-162): rumus kiri, pungutan kanan. */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        {/* Rumus terlihat: angka baris selalu bisa dicocokkan pembacanya. */}
        <p className="font-mono text-[0.8125rem] text-muted-foreground">
          {angka(baris.day, "1")} Day × {angka(baris.qty, "1")} Qty × {angka(baris.pax, "1")} Pax{baris.unit.trim() ? ` (${baris.unit.trim()})` : ""} ×{" "}
          {baris.price.trim() ? `Rp ${baris.price.trim()}` : "Rp 0"} ={" "}
          <b className={cn("font-semibold text-foreground", baris.is_compliment && "line-through")}>{rupiah(nilai)}</b>
          {baris.is_compliment ? <span className="font-sans"> · compliment, dihitung nol</span> : null}
        </p>

      {/* Ikut dihitung (D-142): bawaannya sudah benar untuk hampir semua menu, jadi
          ringkas satu baris; centangnya baru dibuka saat memang perlu diubah. */}
      {!bukaHitung ? (
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
          <span>
            Dihitung:{" "}
            <span className="text-foreground">
              {[
                !retail && baris.charge_service ? "layanan" : null,
                baris.charge_pb1 ? ISTILAH.pajak : null,
                baris.charge_ppn ? "PPN sewa alat" : null,
                baris.is_compliment ? "compliment (gratis)" : null,
              ]
                .filter(Boolean)
                .join(" + ") || "tanpa pajak & layanan"}
            </span>
          </span>
          <button type="button" onClick={() => setBukaHitung(true)} className="font-medium text-primary underline-offset-4 hover:underline">
            Ubah
          </button>
        </p>
      ) : (
      <fieldset className="flex basis-full flex-wrap items-center gap-x-5 gap-y-2.5">
        <legend className="sr-only">Ikut dihitung pada baris {nomor}</legend>
        {retail ? null : (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={baris.charge_service} onCheckedChange={(v) => onUbah({ charge_service: v === true }, "")} />
            Kena layanan <span className="text-muted-foreground">(buffet &amp; stall)</span>
          </label>
        )}
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={baris.charge_pb1} onCheckedChange={(v) => onUbah({ charge_pb1: v === true }, "")} />
          Kena {ISTILAH.pajak}
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={baris.charge_ppn ?? false}
            onCheckedChange={(v) =>
              // Sewa alat kena PPN, bukan PBJT maupun layanan (D-015).
              onUbah(v === true ? { charge_ppn: true, charge_pb1: false, charge_service: false } : { charge_ppn: false, charge_pb1: true }, "")
            }
          />
          Sewa alat <span className="text-muted-foreground">(kena PPN)</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={baris.is_compliment} onCheckedChange={(v) => onUbah({ is_compliment: v === true }, "")} />
          Compliment <span className="text-muted-foreground">(gratis)</span>
        </label>
        <button type="button" onClick={() => setBukaHitung(false)} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Selesai
        </button>
      </fieldset>
      )}
        </div>

      {paketAsal?.slot.length ? (
        <PilihSlot
          slot={paketAsal.slot}
          isi={baris.children}
          nomor={nomor}
          onUbah={(children) => onUbah({ children }, "")}
        />
      ) : null}

      {/* Isi paket / rincian: daftar menu yang mudah diubah (tukar, hapus, tambah). */}
      {baris.children.length > 0 || tambahIsi ? (
        <div className="flex flex-col gap-3 rounded-[12px] bg-muted/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">
              {dariPaket ? "Isi paket" : "Rincian isi"} <span className="font-mono font-normal text-muted-foreground">· {baris.children.length}</span>
            </span>
            <button
              type="button"
              onClick={() => setHargaIsi((x) => !x)}
              className="text-sm font-medium text-primary hover:underline"
              aria-pressed={hargaIsi}
            >
              {hargaIsi ? "Sembunyikan harga per isi" : "Beri harga per isi (custom)"}
            </button>
          </div>
          {hargaIsi ? (
            <p className="text-xs text-muted-foreground">
              Isi yang diberi jumlah &amp; harga ikut dijumlahkan; baris induknya jadi judul kelompok dan angkanya boleh dikosongkan.
            </p>
          ) : null}

          <ul className="flex flex-col gap-2">
            {baris.children.map((anak, j) => (
              <li
                key={anak.kunci}
                data-kunci-isi={anak.kunci}
                data-galat={isiGalat?.has(anak.kunci) || undefined}
                // Seret-lepas lewat pegangan ⋮⋮ (D-159); kotak isian tetap bisa diketik/dipilih teksnya.
                onDragOver={(e) => {
                  if (seretIsi === null || seretIsi === j) return;
                  e.preventDefault();
                  setSasaranIsi(j);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (seretIsi !== null) pindahAnak(seretIsi, j);
                  setSeretIsi(null);
                  setSasaranIsi(null);
                }}
                className={cn(
                  "-mx-1.5 flex flex-col gap-2 rounded-[10px] px-1.5 py-0.5",
                  seretIsi === j && "opacity-40",
                  sasaranIsi === j && "ring-2 ring-primary/60",
                  isiGalat?.has(anak.kunci) && "bg-destructive/[0.05] ring-[1.5px] ring-destructive/45",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", anak.kunci);
                      setSeretIsi(j);
                    }}
                    onDragEnd={() => {
                      setSeretIsi(null);
                      setSasaranIsi(null);
                    }}
                    className="hidden cursor-grab text-subtle-foreground active:cursor-grabbing sm:inline-flex"
                    aria-hidden="true"
                  >
                    <GripVertical className="size-4" />
                  </span>
                  <span className="w-5 shrink-0 text-right font-mono text-xs text-subtle-foreground">{j + 1}.</span>
                  <Input
                    value={anak.item_name}
                    onChange={(e) => ubahAnak(j, { item_name: e.target.value })}
                    placeholder="Nama menu / isi"
                    aria-label={`Sub-item ${j + 1} pada baris ${nomor}`}
                    autoFocus={anak.kunci === fokusIsi}
                    className="h-9 min-w-40 flex-1 bg-card"
                  />
                  {statusIsi(anak) === "tambahan" ? (
                    <span className="shrink-0 rounded-full bg-lunas-halus px-2.5 py-0.5 text-xs font-medium text-lunas">tambahan</span>
                  ) : statusIsi(anak) === "ditukar" ? (
                    <span className="shrink-0 rounded-full bg-info-halus px-2.5 py-0.5 text-xs font-medium text-primary">ditukar</span>
                  ) : null}
                  {!anak.menu_id && anak.item_name.trim().length >= 2 ? (
                    <button
                      type="button"
                      onClick={() => setDaftar(j)}
                      className="shrink-0 rounded-full border border-dashed bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-primary/40 hover:text-primary"
                    >
                      {/* HP: label pendek supaya chip + tombol catatan/naik/turun/hapus muat satu baris. */}
                      + Daftarkan<span className="hidden sm:inline"> ke menu</span>
                    </button>
                  ) : anak.menu_id && menuPerId.has(anak.menu_id) && !menuPerId.get(anak.menu_id)?.kategori ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <button
                            type="button"
                            className={cn(
                              "shrink-0 rounded-full border border-dashed border-perhatian-garis bg-perhatian-halus px-2.5 py-1 text-xs font-medium text-perhatian hover:border-perhatian",
                            )}
                          />
                        }
                      >
                        Pilih kategori
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="max-h-80 w-60 overflow-y-auto">
                        {Object.entries(KATEGORI_MENU).map(([k, l]) => (
                          <DropdownMenuItem key={k} onClick={() => isiKategori(j, k)}>
                            {l}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                  {anak.menu_id && menuPerId.get(anak.menu_id)?.kategori ? (
                    <TukarMenu
                      anak={anak}
                      menu={menu}
                      menuPerId={menuPerId}
                      buka={tukar === j}
                      onBuka={() => setTukar(tukar === j ? null : j)}
                      onPilih={(m, asli) => {
                        ubahAnak(j, { item_name: m.nama, menu_id: m.id, swapped_from_menu_id: m.id === asli ? undefined : asli }, `${anak.item_name} ditukar → ${m.nama}`);
                        setTukar(null);
                      }}
                    />
                  ) : null}
                  <div className="flex shrink-0 items-center">
                    {!anak.catatan && catatanIsi !== anak.kunci ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-primary"
                        onClick={() => setCatatanIsi(anak.kunci)}
                        aria-label={`Tambah catatan di bawah sub-item ${j + 1}`}
                        title="Catatan di bawah isi ini"
                      >
                        <MessageSquareText className="size-4" />
                      </Button>
                    ) : null}
                    <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" disabled={j === 0} onClick={() => pindahAnak(j, j - 1)} aria-label={`Naikkan sub-item ${j + 1}`}>
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" disabled={j === baris.children.length - 1} onClick={() => pindahAnak(j, j + 1)} aria-label={`Turunkan sub-item ${j + 1}`}>
                      <ArrowDown className="size-4" />
                    </Button>
                    {/* Hapus satu kelompok dengan catatan & naik/turun: di HP turun baris bersama, tidak tertinggal sendiri. */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => onUbah({ children: baris.children.filter((_, y) => y !== j) }, `"${anak.item_name.trim() || "Isi"}" dihapus`)}
                      aria-label={`Hapus sub-item ${j + 1}`}
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                </div>
                {hargaIsi ? (
                  <div className="ml-7 grid grid-cols-2 gap-2 sm:grid-cols-[70px_80px_100px_70px_minmax(0,1fr)_auto] sm:items-center">
                    <Input value={anak.day} onChange={(e) => ubahAnak(j, { day: e.target.value })} inputMode="numeric" placeholder={`${baris.day || "1"} hr`} aria-label={`Jumlah hari sub-item ${j + 1} pada baris ${nomor}`} title="Kosong = mengikuti hari baris induk" className="angka h-9 bg-card text-sm tabular-nums" />
                    <Input value={anak.qty} onChange={(e) => ubahAnak(j, { qty: e.target.value })} inputMode="numeric" placeholder="Jumlah" aria-label={`Jumlah sub-item ${j + 1} pada baris ${nomor}`} className="angka h-9 bg-card text-sm tabular-nums" />
                    <Input value={anak.unit} onChange={(e) => ubahAnak(j, { unit: e.target.value })} placeholder="Satuan" aria-label={`Satuan sub-item ${j + 1} pada baris ${nomor}`} className="h-9 bg-card text-sm" />
                    <Input value={anak.pax} onChange={(e) => ubahAnak(j, { pax: e.target.value })} inputMode="numeric" placeholder="Pax" aria-label={`Jumlah pax sub-item ${j + 1} pada baris ${nomor}`} title="Banyaknya pesanan. Kosong berarti 1." className="angka h-9 bg-card text-sm tabular-nums" />
                    <IsianRupiah bolehMinus value={anak.price} onChange={(teks) => ubahAnak(j, { price: teks })} placeholder="Harga" aria-label={`Harga sub-item ${j + 1} pada baris ${nomor}`} className="h-9 bg-card text-sm" />
                    <span className="uang text-right text-sm text-muted-foreground">
                      {rupiah(
                        (uraikanJumlah(anak.day) ?? uraikanJumlah(baris.day) ?? d(1))
                          .times(uraikanJumlah(anak.qty) ?? d(0))
                          .times(uraikanJumlah(anak.pax) ?? d(1))
                          .times(uraikanRupiah(anak.price) ?? d(0)),
                      )}
                    </span>
                  </div>
                ) : null}
                {/* Catatan di bawah isi (atasan 20 Nov: "Sajikan dengan selai" di bawah Roti Tawar) — tercetak miring. */}
                {anak.catatan || catatanIsi === anak.kunci ? (
                  <Textarea
                    rows={1}
                    value={anak.catatan ?? ""}
                    onChange={(e) => ubahAnak(j, { catatan: e.target.value })}
                    onBlur={() => setCatatanIsi(null)}
                    autoFocus={catatanIsi === anak.kunci && !anak.catatan}
                    maxLength={500}
                    placeholder="Catatan di bawah isi ini, mis. Sajikan dengan selai strawberry & coklat"
                    aria-label={`Catatan di bawah sub-item ${j + 1} pada baris ${nomor}`}
                    className="ml-7 min-h-9 w-auto bg-card py-1.5 text-sm italic sm:ml-[3.25rem]"
                  />
                ) : null}
              </li>
            ))}
          </ul>

          {dikurangi.length ? (
            <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-dashed bg-card px-3 py-2">
              <span className="text-sm text-muted-foreground">Dikurangi dari paket:</span>
              {dikurangi.map((m) => (
                <span key={m.id} className="flex items-center gap-1.5 rounded-full bg-secondary py-0.5 pr-1 pl-2.5 text-sm">
                  <span className="line-through decoration-muted-foreground/60">{m.nama}</span>
                  <button
                    type="button"
                    onClick={() => tambahAnak({ item_name: m.nama, menu_id: m.id })}
                    className="rounded-full px-2 py-0.5 text-xs font-medium text-primary hover:bg-card"
                  >
                    Kembalikan
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          {paketAsal && (adaUbahanPaket || selisih !== 0) ? (
            <div className="flex flex-col gap-2 rounded-[10px] border border-info-garis bg-info-halus px-3.5 py-3">
              <p className="text-sm text-primary-strong">
                Harga dasar paket <b className="font-mono font-semibold">{rupiah(hargaDasar ?? 0)}</b>/porsi → sekarang{" "}
                <b className="font-mono font-semibold">{rupiah(hargaKini)}</b>
                {selisih !== 0 ? (
                  <span className={cn("ml-1 font-mono font-semibold", selisih > 0 ? "text-lunas" : "text-tempo")}>
                    ({selisih > 0 ? "+" : "−"}
                    {Math.abs(selisih).toLocaleString("id-ID")})
                  </span>
                ) : null}
              </p>
              {adaUbahanPaket ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm text-muted-foreground">Isi diubah. Sesuaikan harga per porsi:</span>
                  {[-5000, -2500, 2500, 5000, 10000].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => geserHarga(n)}
                      className="min-h-8 rounded-full border bg-card px-3 font-mono text-[0.8125rem] hover:border-primary/40"
                    >
                      {n > 0 ? "+" : "−"}
                      {Math.abs(n).toLocaleString("id-ID")}
                    </button>
                  ))}
                  {selisih !== 0 ? (
                    <button type="button" onClick={() => onUbah({ price: (hargaDasar ?? 0).toLocaleString("id-ID") }, "")} className="min-h-8 rounded-full px-3 text-[0.8125rem] font-medium text-primary hover:bg-card">
                      Kembali ke harga dasar
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Satu pintu tambah isi (D-163): cari di daftar menu dulu; nama baru hanya lewat opsi terakhir di bawah hasil cari,
              supaya daftar menu tidak dipenuhi tulisan bebas. */}
          {menu.length ? (
            <>
              {/* Panel cari ala Spotlight (D-167): lega, dikelompokkan, bisa tambah beberapa isi berturut-turut. */}
              <button
                type="button"
                onClick={() => setPalet(true)}
                className="flex h-11 items-center gap-2.5 self-start rounded-[10px] border border-dashed bg-card px-4 text-[0.9375rem] text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary sm:w-96"
              >
                <Search className="size-4" />
                <span className="flex-1 text-left">Tambah isi menu…</span>
                <span className="text-xs">cari dari daftar</span>
              </button>
              <PaletMenu
                buka={palet}
                onTutup={() => setPalet(false)}
                menu={menu}
                sudahAda={baris.children.map((a) => a.item_name)}
                onPilih={(m) => tambahAnak({ item_name: m.nama, menu_id: m.id })}
                onTulisBaru={(t) => tambahAnak({ item_name: t })}
              />
            </>
          ) : (
            <Button type="button" variant="outline" size="sm" className="self-start bg-card" onClick={() => tambahAnak({})}>
              <Plus className="size-4" />
              Tulis isi sendiri
            </Button>
          )}
        </div>
      ) : null}


      {/* Catatan di bawah menu (D-208) — tercetak miring di bawah nama menu, juga di lembar dapur. */}
      {tulisCatatan || baris.catatan ? (
        <div className="flex flex-col gap-1.5">
          <Label className={label} htmlFor={`catatan-${idBaris}`}>
            Keterangan di bawah menu · tercetak di dokumen
          </Label>
          <Textarea
            id={`catatan-${idBaris}`}
            rows={2}
            value={baris.catatan ?? ""}
            onChange={(e) => onUbah({ catatan: e.target.value })}
            autoFocus={tulisCatatan && !baris.catatan}
            placeholder="mis. Afternoon Snack · Completed with Fresh Lemon, Sugar, Brown Sugar & Creamer Sachet"
          />
        </div>
      ) : null}

      {/* Pilihan lanjutan — tertutup sampai dibutuhkan */}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
        {!tulisCatatan && !baris.catatan ? (
          <Button type="button" variant="ghost" size="sm" className="text-primary" onClick={() => setTulisCatatan(true)}>
            <MessageSquareText className="size-4" />
            Keterangan menu
          </Button>
        ) : null}
        {baris.children.length === 0 && !tambahIsi ? (
          <Button type="button" variant="ghost" size="sm" className="text-primary" onClick={() => setTambahIsi(true)}>
            <CornerDownRight className="size-4" />
            Rincian isi / menu
          </Button>
        ) : null}
      </div>
      </div>
      {/* Sisipkan di antara baris: muncul saat kursor di baris (selalu tampil di layar sentuh). */}
      <button
        type="button"
        onClick={onSisip}
        aria-label={`Sisipkan baris di bawah baris ${nomor}`}
        className="absolute -bottom-3.5 left-1/2 z-10 flex h-7 -translate-x-1/2 items-center gap-1 rounded-full border bg-card px-3 text-xs font-medium text-primary opacity-0 shadow-[0_4px_12px_-6px_rgba(31,42,92,0.35)] transition-opacity duration-150 group-hover/baris:opacity-100 focus-visible:opacity-100 active:scale-[0.97] [@media(pointer:coarse)]:opacity-100"
      >
        <Plus className="size-3.5" />
        Sisipkan baris
      </button>
      <KartuDaftarMenu
        teks={daftar !== null && baris.children[daftar] ? baris.children[daftar].item_name : null}
        menu={menu}
        onTutup={() => setDaftar(null)}
        onDaftar={(d) => (daftar === null ? Promise.resolve(false) : daftarkanIsi(daftar, d))}
        onPakai={(m) => {
          if (daftar !== null) tautkanIsi(daftar, m);
          toast.success(`Ditautkan ke menu "${m.nama}"`);
          setDaftar(null);
        }}
      />
    </li>
  );
}

/* ------------------------------------------------------------------------- */

/** Waktu untuk menggabung ketikan beruntun di riwayat urungkan — hanya dipanggil dari aksi pengguna, bukan saat render. */
const waktuSekarang = () => Date.now();

/* ---------- Bagian form (D-068, D-069) ---------- */

/** Pilihan jam cepat untuk acara — tetap bisa diubah lewat pemilih jam. */

const SARAN_KOSONG: SaranDokumen = { jenisAcara: JENIS_ACARA_UMUM, venue: [], planner: [], satuan: SATUAN_UMUM, biaya: BIAYA_UMUM };

const TAHAP = [
  { judul: "Customer", ket: "Untuk siapa" },
  { judul: "Acara", ket: "Tanggal & tempat" },
  { judul: "Menu & harga", ket: "Paket & porsi" },
  { judul: "Sewa alat", ket: "Alat & dekor · opsional" },
  { judul: "Catatan dapur & tim", ket: "Request klien · info tim" },
  { judul: "Layanan & biaya", ket: "Layanan, PBJT, ongkir, biaya lain" },
  { judul: "S&K & catatan klien", ket: "Lalu simpan" },
] as const;

/** Kolom bergalat di dalam satu baris menu → kotak isiannya (tombol "Lihat" menaruh kursor di sana). */
const PEMILIH_BARIS: Record<string, string> = {
  item_name: "[data-nama-baris]",
  day: '[aria-label^="Jumlah hari baris"]',
  qty: '[aria-label^="Qty baris"]',
  pax: '[aria-label^="Jumlah pax baris"]',
  unit: '[aria-label^="Satuan baris"]',
  price: '[id^="harga-"]',
};
/** Sama, untuk isi (sub-item) satu baris. */
const PEMILIH_ISI: Record<string, string> = {
  item_name: "input",
  day: '[aria-label^="Jumlah hari sub-item"]',
  qty: '[aria-label^="Jumlah sub-item"]',
  pax: '[aria-label^="Jumlah pax sub-item"]',
  unit: '[aria-label^="Satuan sub-item"]',
  price: '[aria-label^="Harga sub-item"]',
};

/**
 * Kotak merah "belum bisa disimpan" (16 Nov 2026): tiap isian yang menahan simpan disebut lengkap (baris ke berapa,
 * namanya, kolom apa) dengan tombol "Lihat" yang membawa ke tempatnya. Yang sudah diubah sejak galat muncul ditandai,
 * jadi pengguna tahu sisa yang belum dibetulkan sebelum menekan simpan lagi.
 */
function DaftarGalat({
  pesan,
  rincian,
  onLihat,
}: {
  pesan?: string;
  rincian: (RincianGalat & { masih: boolean })[];
  onLihat: (r: RincianGalat) => void;
}) {
  const [semua, setSemua] = useState(false);
  const tampil = semua ? rincian : rincian.slice(0, 6);
  const sisa = rincian.filter((r) => r.masih).length;
  return (
    <div id="galat-dokumen" role="alert" className="scroll-mt-28 rounded-[14px] border border-destructive/25 bg-destructive/[0.05] px-4 py-3.5 sm:px-5">
      <p className="flex items-start gap-2 font-semibold text-destructive">
        <CircleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} />
        <span>{rincian.length && !sisa ? "Semua yang ditandai sudah diubah — tekan simpan lagi." : (pesan ?? "Belum bisa disimpan.")}</span>
      </p>
      {rincian.length ? (
        <ul className="mt-2 flex flex-col divide-y divide-destructive/10">
          {tampil.map((r, n) => (
            <li key={`${r.kunciIsi ?? r.kunciBaris ?? r.kolom}-${n}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2">
              <span className={cn("min-w-0 flex-1 text-sm", r.masih ? "text-foreground" : "text-muted-foreground line-through decoration-muted-foreground/40")}>{r.pesan}</span>
              {r.masih ? (
                <Button type="button" size="sm" variant="outline" className="rounded-full border-destructive/30 bg-card text-destructive hover:bg-destructive/[0.06]" onClick={() => onLihat(r)}>
                  Lihat
                  <ArrowRight className="size-3.5" />
                </Button>
              ) : (
                <span className="flex items-center gap-1 text-xs font-medium text-lunas">
                  <CircleCheck className="size-3.5" />
                  sudah diubah
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {rincian.length > 6 ? (
        <button type="button" className="mt-1 text-sm font-medium text-destructive underline-offset-4 hover:underline" onClick={() => setSemua((x) => !x)}>
          {semua ? "Ringkas" : `Lihat ${rincian.length - 6} lainnya`}
        </button>
      ) : null}
    </div>
  );
}

/** Isian bergalat → langkah tempat isian itu berada. */
const LANGKAH_GALAT: Record<string, number> = {
  customer_id: 0,
  contact_person: 0,
  contact_phone: 0,
  contact_cc_name: 0,
  contact_cc_phone: 0,
  po_reference: 0,
  tanggal: 0,
  tanggal_akhir: 0,
  event_dates: 1,
  event_time: 1,
  depart_time: 1,
  guest_count: 1,
  venue: 1,
  event_type: 1,
  event_category: 1,
  fnb_planner: 1,
  order_type: 1,
  items: 2,
  catatan_dapur: 4,
  service_charge_percent: 5,
  service_charge_minimum: 5,
  service_charge_flat: 5,
  service_charge_label: 5,
  pb1_percent: 5,
  ppn_percent: 5,
  delivery_amount: 5,
  biaya_tambahan: 5,
  signatory_id: 5,
  payment_terms: 6,
  notes: 6,
};

/**
 * Panel langkah di kiri (layar lebar, D-155): enam bagian berurutan, yang aktif menyala; tiap bagian bisa dibuka
 * untuk melihat ringkasannya (Menu & harga: daftar baris per sesi, klik untuk lompat). Menempel saat menggulir.
 */
/**
 * Daftar baris menu di panel kiri (D-155): baris yang sedang terlihat di layar disorot satu baris (bukan satu blok),
 * dan saat urutan berubah tiap baris meluncur ke posisi barunya (FLIP, ±0,45 dtk; dimatikan bila kurangi gerakan).
 */
type KelompokPanel = { label: string; sesiKunci?: string; baris: { kunci: string; nomor: number; nama: string; galat?: boolean }[] };

function DaftarBarisPanel({
  kelompok,
  aktif,
  onPilih,
  onGeser,
  onSalin,
  onPindahKe,
  onTambah,
}: {
  kelompok: KelompokPanel[];
  aktif: string | null;
  onPilih: (kunci: string) => void;
  onGeser: (kunci: string, arah: -1 | 1) => void;
  onSalin: (kunci: string) => void;
  onPindahKe: (dari: string, ke: string) => void;
  onTambah: (sesiKunci?: string) => void;
}) {
  const elemen = useRef(new Map<string, HTMLElement>());
  const posisiLalu = useRef(new Map<string, number>());
  const [seret, setSeret] = useState<string | null>(null);
  const [sasaran, setSasaran] = useState<string | null>(null);
  useLayoutEffect(() => {
    const kurangi = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const kini = new Map<string, number>();
    elemen.current.forEach((el, k) => kini.set(k, el.offsetTop));
    if (!kurangi)
      kini.forEach((y, k) => {
        const lalu = posisiLalu.current.get(k);
        if (lalu !== undefined && lalu !== y)
          elemen.current.get(k)?.animate?.([{ transform: `translateY(${lalu - y}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      });
    posisiLalu.current = kini;
  });
  const alat = "flex size-7 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-card hover:text-foreground disabled:pointer-events-none disabled:opacity-30";
  return (
    <div className="relative flex flex-col gap-1.5">
      {kelompok.map((k, gi) => (
        <div key={k.sesiKunci ?? `tanpa-${gi}`} className="flex flex-col gap-0.5">
          {k.label ? <span className="px-1 text-xs font-medium text-muted-foreground">{k.label}</span> : null}
          {k.baris.map((b, bi) => {
            const nyala = b.kunci === aktif;
            return (
              <div
                key={b.kunci}
                ref={(el) => {
                  if (el) elemen.current.set(b.kunci, el);
                  else elemen.current.delete(b.kunci);
                }}
                // Seret-lepas (mouse): pegang barisnya, lepas di atas baris lain.
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", b.kunci);
                  setSeret(b.kunci);
                }}
                onDragOver={(e) => {
                  if (!seret || seret === b.kunci) return;
                  e.preventDefault();
                  setSasaran(b.kunci);
                }}
                onDragLeave={() => setSasaran((x) => (x === b.kunci ? null : x))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (seret) onPindahKe(seret, b.kunci);
                  setSeret(null);
                  setSasaran(null);
                }}
                onDragEnd={() => {
                  setSeret(null);
                  setSasaran(null);
                }}
                className={cn(
                  "group/pb relative flex min-h-9 cursor-grab items-center gap-0.5 rounded-[10px] pr-1 transition-colors active:cursor-grabbing",
                  nyala ? "bg-accent" : "hover:bg-muted/70",
                  seret === b.kunci && "opacity-40",
                  sasaran === b.kunci && "ring-2 ring-primary/60",
                )}
              >
                <GripVertical className="size-3.5 shrink-0 text-subtle-foreground opacity-0 transition-opacity group-hover/pb:opacity-100" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => onPilih(b.kunci)}
                  aria-current={nyala ? "true" : undefined}
                  className={cn("flex min-w-0 flex-1 items-center gap-1.5 py-1 pr-1 text-left text-xs", nyala && "font-medium text-primary-strong")}
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[0.6875rem] font-semibold transition-colors",
                      b.galat ? "bg-destructive text-white" : nyala ? "bg-primary text-primary-foreground" : "bg-accent text-primary",
                    )}
                  >
                    {b.nomor}
                  </span>
                  <span className={cn("truncate", b.galat && "font-medium text-destructive", !b.nama && "italic text-muted-foreground")}>
                    {b.nama || "Baris kosong"}
                  </span>
                </button>
                {/* Alat cepat (D-162): muncul hanya saat kursor di baris; nama menyempit rapi, tidak ditimpa gradasi. */}
                <div className="hidden shrink-0 items-center group-focus-within/pb:flex group-hover/pb:flex">
                  <button type="button" className={alat} disabled={bi === 0} onClick={() => onGeser(b.kunci, -1)} aria-label={`Naikkan baris ${b.nomor}`}>
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button type="button" className={alat} disabled={bi === k.baris.length - 1} onClick={() => onGeser(b.kunci, 1)} aria-label={`Turunkan baris ${b.nomor}`}>
                    <ArrowDown className="size-3.5" />
                  </button>
                  <button type="button" className={alat} onClick={() => onSalin(b.kunci)} aria-label={`Duplikat baris ${b.nomor}`}>
                    <Copy className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => onTambah(k.sesiKunci)}
            className="flex min-h-8 items-center gap-2 rounded-[8px] px-1 text-left text-xs font-medium text-primary hover:bg-muted"
          >
            <Plus className="size-4" />
            Tambah baris{k.label ? ` di ${k.label}` : ""}
          </button>
        </div>
      ))}
    </div>
  );
}

function PanelLangkah({
  langkah,
  selesai,
  onPilih,
  judulKedua,
  isi,
  kaki,
}: {
  langkah: number;
  selesai: boolean[];
  onPilih: (n: number) => void;
  judulKedua: string;
  isi: React.ReactNode[];
  /** Total & tombol simpan, selalu terlihat di dasar panel. */
  kaki?: React.ReactNode;
}) {
  // Bagian yang dibuka manual; bagian aktif selalu terbuka.
  const [buka, setBuka] = useState<number[]>([2]);
  return (
    <aside aria-label="Bagian form" className="sticky top-3 hidden max-h-[calc(100dvh-1.5rem)] flex-col kartu lg:flex">
      {/* Daftar langkah bisa digulir sendiri; kaki (total & simpan) tetap di dasar panel. */}
      <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-2 [scrollbar-width:thin]">
      {TAHAP.map((t, i) => {
        const aktif = i === langkah;
        const terbuka = aktif || buka.includes(i);
        return (
          <div key={t.judul} className="flex flex-col">
            {/* Bagian aktif ditandai bulatan nomor terisi + teks primer, tanpa blok latar — supaya sorot baris menu di bawahnya
                tidak menumpuk dengan sorot judul bagian. */}
            <div className="flex items-center rounded-[10px]">
              <button
                type="button"
                onClick={() => {
                  onPilih(i);
                  setBuka((b) => (b.includes(i) ? b : [...b, i]));
                }}
                aria-current={aktif ? "location" : undefined}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] px-2 text-left"
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold",
                    aktif ? "bg-primary text-primary-foreground" : selesai[i] ? "bg-lunas-halus text-lunas" : "bg-secondary text-muted-foreground",
                  )}
                >
                  {selesai[i] && !aktif ? <Check className="size-3.5" strokeWidth={2.5} /> : i + 1}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className={cn("truncate text-sm font-semibold", aktif ? "text-primary-strong" : "text-foreground")}>{i === 1 ? judulKedua : t.judul}</span>
                </span>
              </button>
              {aktif ? null : (
                <button
                  type="button"
                  onClick={() => setBuka((b) => (b.includes(i) ? b.filter((x) => x !== i) : [...b, i]))}
                  aria-expanded={terbuka}
                  aria-label={`${terbuka ? "Tutup" : "Buka"} ringkasan ${t.judul}`}
                  className="flex size-8 shrink-0 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-muted"
                >
                  <ChevronDown className={cn("size-4 transition-transform duration-200", terbuka && "rotate-180")} />
                </button>
              )}
            </div>
            {/* Daftar baris menu hampir rata kiri supaya nama menu tidak banyak terpotong; ringkasan lain sejajar judul. */}
            {terbuka ? <div className={cn("pr-1.5 pb-2.5", i === 2 || i === 3 ? "mt-0.5 pl-1" : "pl-[2.75rem]")}>{isi[i]}</div> : null}
          </div>
        );
      })}
      </div>
      {kaki ? <div className="flex flex-col gap-2 border-t p-3">{kaki}</div> : null}
    </aside>
  );
}

function Penunjuk({
  langkah,
  selesai,
  onPilih,
  judulKedua,
  baris = [],
  onBaris,
  kelas,
}: {
  kelas?: string;
  langkah: number;
  selesai: boolean[];
  onPilih: (n: number) => void;
  /** Bagian 2 berganti nama mengikuti jenis pesanan (D-070). */
  judulKedua: string;
  /** Chip lompat ke baris menu (D-155) — tampil saat berada di bagian Menu & harga. */
  baris?: { kunci: string; nomor: number; nama: string; galat?: boolean }[];
  onBaris?: (kunci: string) => void;
}) {
  const daftar = useRef<HTMLOListElement>(null);
  // Di HP deretannya digeser: langkah aktif selalu terlihat.
  useEffect(() => {
    const el = daftar.current?.querySelector<HTMLElement>('[aria-current="location"]');
    const ol = daftar.current;
    if (!el || !ol) return;
    const kotak = el.getBoundingClientRect();
    const wadah = ol.getBoundingClientRect();
    // ?. — lingkungan tanpa scrollTo (jsdom di tes) cukup dilewati.
    ol.scrollTo?.({ left: ol.scrollLeft + kotak.left - wadah.left - wadah.width / 2 + kotak.width / 2, behavior: "smooth" });
  }, [langkah]);
  const tampilBaris = langkah === 2 && baris.length > 1 && onBaris;
  return (
    // Ramping (D-155): satu baris nomor + nama (±44px), bukan kartu tinggi berketerangan yang menutupi layar.
    <nav
      id="penunjuk-langkah"
      aria-label="Bagian form"
      className={cn("sticky top-[60px] z-20 flex flex-col gap-1 rounded-[20px] border bg-card/95 p-1 shadow-[0_6px_20px_-14px_rgba(31,42,92,0.35)] backdrop-blur lg:top-3", kelas)}
    >
      <ol ref={daftar} className="flex gap-0.5 overflow-x-auto [scrollbar-width:none]">
        {TAHAP.map((t, i) => {
          const aktif = i === langkah;
          return (
            <li key={t.judul} className="flex-1">
              <button
                type="button"
                onClick={() => onPilih(i)}
                aria-current={aktif ? "location" : undefined}
                aria-label={`${i + 1}. ${i === 1 ? judulKedua : t.judul}`}
                title={t.ket}
                className={cn(
                  "flex h-10 w-full items-center justify-center gap-2 rounded-[10px] px-2.5 whitespace-nowrap transition-colors",
                  aktif ? "bg-accent" : "hover:bg-muted/70",
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold",
                    aktif ? "bg-primary text-primary-foreground" : selesai[i] ? "bg-lunas-halus text-lunas" : "bg-secondary text-muted-foreground",
                  )}
                >
                  {selesai[i] && !aktif ? <Check className="size-3.5" strokeWidth={2.5} /> : i + 1}
                </span>
                <span className={cn("text-[0.8125rem] font-semibold", aktif ? "text-primary-strong" : "text-foreground", !aktif && "hidden sm:inline")}>
                  {i === 1 ? judulKedua : t.judul}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {tampilBaris ? (
        <div className="flex items-center gap-1.5 overflow-x-auto border-t px-1.5 pt-1.5 pb-0.5 [scrollbar-width:none]" role="group" aria-label="Lompat ke baris menu">
          <span className="shrink-0 text-xs text-muted-foreground">Baris</span>
          {baris.map((b) => (
            <button
              key={b.kunci}
              type="button"
              onClick={() => onBaris(b.kunci)}
              className="flex h-8 max-w-[15rem] shrink-0 items-center gap-1.5 rounded-full border bg-card pr-3 pl-1 text-[0.8125rem] transition-colors hover:border-primary/40 hover:bg-accent active:scale-[0.97]"
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold",
                  b.galat ? "bg-destructive text-white" : "bg-accent text-primary",
                )}
              >
                {b.nomor}
              </span>
              <span className={cn("truncate", b.galat && "font-medium text-destructive", !b.nama && "italic text-muted-foreground")}>{b.nama || "Baris kosong"}</span>
            </button>
          ))}
        </div>
      ) : null}
    </nav>
  );
}

/** Langkah terakhir: apa yang masih kurang, dengan tombol ke langkahnya. */
function CekSebelumSimpan({
  tampil,
  selesai,
  onPergi,
  adaJenis,
  aksi,
}: {
  tampil: boolean;
  selesai: boolean[];
  onPergi: (n: number) => void;
  adaJenis: boolean;
  /** Total + Pratinjau + Simpan langsung di kartu ini, supaya langkah terakhirnya jelas dan bisa diklik (D-163). */
  aksi?: React.ReactNode;
}) {
  if (!tampil) return null;
  const wajib = (
    [
      [0, "Customer & tanggal dokumen belum lengkap", !selesai[0]],
      [1, "Jenis pesanan (event / retail) belum dipilih", !adaJenis],
      [2, "Belum ada menu yang berharga", !selesai[2]],
    ] as const
  ).filter(([, , kurang]) => kurang);
  if (wajib.length) {
    return (
      <div role="alert" className="flex flex-col gap-2 rounded-[14px] border border-perhatian-garis bg-perhatian-halus px-5 py-4 text-perhatian">
        <p className="flex items-center gap-2 font-semibold">
          <CircleAlert className="size-5" /> Masih ada yang perlu dilengkapi
        </p>
        <ul className="flex flex-col gap-1.5">
          {wajib.map(([i, teks]) => (
            <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {teks}
              <Button type="button" size="sm" variant="outline" className="rounded-full border-perhatian-garis bg-card text-perhatian" onClick={() => onPergi(i)}>
                Lengkapi di bagian {i + 1}
                <ArrowRight className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-info-garis bg-info-halus px-5 py-4 text-primary-strong">
      <p className="flex items-start gap-3">
        <CircleCheck className="mt-0.5 size-5 shrink-0" />
        <span>
          <b className="font-semibold">Semua sudah lengkap.</b> Cek totalnya (klik untuk lihat rincian), lihat dulu tampilannya lewat Pratinjau
          kalau perlu, lalu tekan simpan.{selesai[1] ? "" : " Tanggal acara belum diisi, boleh menyusul."}
        </span>
      </p>
      {aksi ? <div className="flex flex-col gap-3 border-t border-info-garis pt-3 sm:flex-row sm:items-center">{aksi}</div> : null}
    </div>
  );
}

function Bidang({
  label,
  nama,
  galat,
  wajib,
  children,
}: {
  label: string;
  nama: string;
  galat?: string;
  wajib?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={nama}>
        {label}
        {wajib ? <span className="text-muted-foreground"> *</span> : null}
      </Label>
      {children}
      {galat ? <p className="text-xs text-destructive">{galat}</p> : null}
    </div>
  );
}

/**
 * "Tukar" satu isi paket dengan menu lain BERKATEGORI SAMA (01-SPEC C/E,
 * D-040). Harga baris tidak berubah — custom dihargai manual oleh sales
 * (02-ATURAN-BISNIS); HPP dihitung ulang di server dari menu penggantinya.
 */
/**
 * Pilih menu paket per kategori (D-082): chip per opsi — "pilih 1" bergantian,
 * "pilih 2" dibatasi, "termasuk" tampil sebagai teks, menu tambahan opsional.
 * Hasilnya langsung menjadi isi baris ("Soup: Sup Pelangi") — format PO Kitchen.
 */
function PilihSlot({
  slot,
  isi,
  nomor,
  onUbah,
}: {
  slot: SlotPaket[];
  isi: BarisForm["children"];
  nomor: number;
  onUbah: (isi: BarisForm["children"]) => void;
}) {
  const pilihan = bacaPilihan(
    isi.map((a) => a.item_name),
    slot,
  );
  const kurang = kategoriKurang(slot, pilihan);
  const wajib = slot.filter((s) => s.pilih > 0 && !s.tambahan).length;
  const ubah = (s: SlotPaket, nama: string) => {
    const baru = new Map(pilihan);
    baru.set(s.label, togglePilihan(s, pilihan.get(s.label) ?? [], nama));
    onUbah(susunIsi(isi, slot, baru, (item_name) => ({ kunci: crypto.randomUUID(), item_name, day: "", unit: "", qty: "", pax: "", price: "" })));
  };

  return (
    <div className="flex flex-col gap-4 rounded-[12px] border border-info-garis bg-info-halus/50 p-4" role="group" aria-label={`Pilih menu paket baris ${nomor}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-primary-strong">Pilih menu paket</span>
        <span className={cn("text-sm", kurang.length ? "font-medium text-perhatian" : "text-lunas")}>
          {kurang.length ? `Belum lengkap: ${kurang.join(", ")}` : `✓ ${wajib} kategori lengkap`}
        </span>
      </div>
      {slot.map((s) => {
        const dipilih = pilihan.get(s.label) ?? [];
        const termasuk = s.pilih === 0 && !s.tambahan;
        const penuh = s.pilih > 1 && dipilih.length >= s.pilih;
        return (
          <div key={s.label} className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-sm font-medium">{s.label}</span>
              <span className="text-xs text-muted-foreground">
                {termasuk
                  ? "termasuk"
                  : s.tambahan
                    ? "menu tambahan · biaya tambahan, opsional"
                    : s.pilih === 1
                      ? "pilih 1"
                      : `pilih ${s.pilih} · ${dipilih.length}/${s.pilih}`}
                {s.catatan && !s.tambahan && !termasuk && !/pilih/i.test(s.catatan) ? ` · ${s.catatan}` : ""}
              </span>
            </div>
            {termasuk ? (
              <p className="text-sm text-muted-foreground">{s.opsi.map((o) => o.nama).join(" · ")}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {s.opsi.map((o) => {
                  const aktif = dipilih.includes(o.nama);
                  return (
                    <button
                      key={o.nama}
                      type="button"
                      aria-pressed={aktif}
                      disabled={!aktif && penuh}
                      onClick={() => ubah(s, o.nama)}
                      className={cn(
                        "min-h-8 rounded-full border px-3 text-[0.8125rem] transition-colors disabled:opacity-40",
                        aktif ? "border-primary bg-primary font-medium text-primary-foreground" : "bg-card hover:border-primary/40",
                      )}
                    >
                      {o.nama}
                      {o.hargaTambahan ? <span className="ml-1 font-mono opacity-75">+{o.hargaTambahan.toLocaleString("id-ID")}</span> : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TukarMenu({
  anak,
  menu,
  menuPerId,
  buka,
  onBuka,
  onPilih,
}: {
  anak: BarisForm["children"][number];
  menu: PilihanMenu[];
  menuPerId: Map<string, PilihanMenu>;
  buka: boolean;
  onBuka: () => void;
  onPilih: (m: PilihanMenu, asli: string) => void;
}) {
  const asli = anak.swapped_from_menu_id ?? anak.menu_id!;
  const kategori = menuPerId.get(anak.menu_id!)?.kategori;
  // Sekategori dulu (tukar biasa), lalu kategori lain (upgrade, mis. ayam → udang; D-070).
  const pilihan = useMemo(() => {
    const opsi = (m: PilihanMenu) => ({
      id: m.id,
      label: m.nama,
      sub: m.id === asli ? "menu asli paket" : m.kategori !== kategori ? (KATEGORI_MENU[m.kategori as KategoriMenu] ?? m.kategori ?? undefined) : undefined,
    });
    const lain = menu.filter((m) => m.id !== anak.menu_id);
    return [...lain.filter((m) => m.kategori === kategori).map(opsi), ...lain.filter((m) => m.kategori !== kategori).map(opsi)];
  }, [menu, kategori, anak.menu_id, asli]);
  return (
    <>
      <Button
        type="button"
        variant={buka ? "secondary" : "outline"}
        size="icon"
        className="size-8 shrink-0 rounded-full"
        onClick={onBuka}
        title={buka ? "Batal tukar" : "Tukar dengan menu sekategori"}
        aria-label={`${buka ? "Batal tukar" : "Tukar"} ${anak.item_name}`}
        aria-expanded={buka}
      >
        <ArrowLeftRight className="size-3.5" />
      </Button>
      {anak.swapped_from_menu_id || buka ? (
        <div className="flex basis-full flex-col gap-1.5">
          {anak.swapped_from_menu_id ? (
            <span className="text-xs text-muted-foreground">
              ditukar dari {menuPerId.get(anak.swapped_from_menu_id)?.nama ?? "menu paket"}
            </span>
          ) : null}
          {buka ? (
            <PilihCari
          pilihan={pilihan}
          semuaSaatKosong
          autoFocus
          placeholder={`Pilih pengganti ${KATEGORI_MENU[kategori as KategoriMenu] ?? kategori}…`}
              onPilih={(o) => onPilih(menuPerId.get(o.id)!, asli)}
            />
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/** Ikon sumber order (senada kartu Jenis pesanan). */
const IKON_SUMBER = { langsung: MessageCircle, rekanan: Handshake, relasi: Users, repeat: Repeat2 } as const;

const chip = (aktif: boolean) =>
  `min-h-9 rounded-full border px-3.5 text-sm transition-colors ${aktif ? "border-primary bg-primary font-medium text-primary-foreground" : "bg-card hover:bg-accent"}`;
const chipKecil = (aktif: boolean) =>
  `inline-flex min-h-8 items-center rounded-full border px-3 text-[0.8125rem] transition-colors ${aktif ? "border-primary bg-primary font-medium text-primary-foreground" : "bg-card hover:bg-accent"}`;

/**
 * Satu sesi acara (01-SPEC E.2, D-041): hari + jenis + jam di kepala kartu,
 * lalu paket & menu sesi itu di dalamnya — sesi dulu, baru menu.
 */
function KartuSesi({
  sesi,
  nomor,
  tanggalAcara,
  onUbah,
  onHapus,
  bisaNaik,
  bisaTurun,
  onPindah,
  children,
}: {
  sesi: SesiForm;
  nomor: number;
  tanggalAcara: string[];
  onUbah: (ubahan: Partial<SesiForm>) => void;
  onHapus: () => void;
  bisaNaik: boolean;
  bisaTurun: boolean;
  onPindah: (arah: -1 | 1) => void;
  children: React.ReactNode;
}) {
  // Jenis yang sudah dipilih cukup tampil sendiri; daftar lengkap dibuka lewat "Ganti" (D-142).
  const [gantiJenis, setGantiJenis] = useState(false);
  const semuaJenis = !sesi.jenis || gantiJenis;
  return (
    <section data-kunci-sesi={sesi.kunci} className="flex scroll-mt-40 flex-col gap-3 rounded-[12px] border-t pt-5 first:border-t-0 first:pt-0" aria-label={`Sesi ${nomor}`}>
      {/* Kepala sesi: satu pita lembut berisi nama, pengaturan, urutan. Bukan kartu di dalam kartu. */}
      <div className="flex flex-col gap-2.5 rounded-[12px] bg-muted/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-[0.9375rem] font-semibold">Sesi {nomor}</span>
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{[sesi.jenis, sesi.jam].filter(Boolean).join(", ")}</span>
          <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" disabled={!bisaNaik} onClick={() => onPindah(-1)} aria-label={`Naikkan sesi ${nomor}`} title="Naikkan sesi">
            <ArrowUp className="size-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-8 text-muted-foreground" disabled={!bisaTurun} onClick={() => onPindah(1)} aria-label={`Turunkan sesi ${nomor}`} title="Turunkan sesi">
            <ArrowDown className="size-4" />
          </Button>
          <Button type="button" variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground" onClick={onHapus}>
            Hapus
          </Button>
        </div>
        {tanggalAcara.length > 1 ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Tanggal sesi ${nomor}`}>
            {tanggalAcara.map((t) => (
              <button key={t} type="button" aria-pressed={sesi.tanggal === t} onClick={() => onUbah({ tanggal: sesi.tanggal === t ? "" : t })} className={chipKecil(sesi.tanggal === t)}>
                {tanggalSesiPendek(t)}
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Jenis sesi ${nomor}`}>
          {semuaJenis ? (
            JENIS_SESI.map((j) => (
              <button
                key={j}
                type="button"
                aria-pressed={sesi.jenis === j}
                onClick={() => {
                  onUbah({ jenis: sesi.jenis === j ? "" : j });
                  setGantiJenis(false);
                }}
                className={chipKecil(sesi.jenis === j)}
              >
                {j}
              </button>
            ))
          ) : (
            <>
              <span className={chipKecil(true)}>{sesi.jenis}</span>
              <button type="button" onClick={() => setGantiJenis(true)} className="px-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline">
                Ganti
              </button>
            </>
          )}
          <div className="w-full sm:ml-1 sm:w-64">
            <PilihRentangJam value={sesi.jam} onChange={(v) => onUbah({ jam: v })} aria-label={`Jam sesi ${nomor}`} />
          </div>
        </div>
      </div>
      {children}
    </section>
  );
}

/**
 * "Order ini dari mana?" (D-137) di awal form quotation, dengan isian lanjutan
 * per sumber. Partner Fee rekanan dihitung langsung dari nilai menu dan masuk
 * ke perkiraan biaya Margin saat disimpan — TIDAK tercetak di quotation.
 */
function SumberOrder({
  f,
  ubah,
  rekanan,
  feeBawaan,
  nilaiMenu,
}: {
  f: IsiAwal;
  ubah: (u: Partial<IsiAwal>) => void;
  rekanan: OpsiRekanan[];
  feeBawaan: number;
  nilaiMenu: number;
}) {
  const dipilih = rekanan.find((r) => r.id === f.partner_id);
  const pctBawaan = dipilih?.pct ?? feeBawaan;
  // Persen ditulis "2,5" atau "2.5" — bukan rupiah (uraikanRupiah membaca titik sebagai ribuan).
  const pctIsi = Number((f.partner_fee_pct ?? "").trim().replace(",", "."));
  const pct = (f.partner_fee_pct ?? "").trim() && Number.isFinite(pctIsi) ? pctIsi : pctBawaan;
  const fee = Number(partnerFee(nilaiMenu, pct));
  return (
    <div className="flex flex-col gap-3 rounded-[12px] border border-info-garis bg-info-halus p-4">
      <span className="text-sm font-medium text-primary-strong">Order ini dari mana?</span>
      {/* Senada dengan pilihan Jenis pesanan di Detail acara: ikon + label + lingkaran centang (Rama). Ketuk lagi = batal pilih. */}
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" role="radiogroup" aria-label="Sumber order">
        {(Object.entries(SUMBER_ORDER) as [keyof typeof SUMBER_ORDER, string][]).map(([k, label]) => {
          const Ikon = IKON_SUMBER[k];
          const aktif = f.order_source === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={aktif}
              onClick={() => ubah({ order_source: aktif ? "" : k })}
              className={cn(
                "flex min-h-12 items-center gap-2.5 rounded-[12px] border px-3 py-2 text-left transition-colors",
                aktif ? "border-primary bg-accent ring-2 ring-primary/20" : "bg-card hover:border-primary/40",
              )}
            >
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[8px]", aktif ? "bg-primary text-primary-foreground" : "bg-secondary text-primary-strong")}>
                <Ikon className="size-4" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1 text-sm font-medium text-primary-strong">{label}</span>
              <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2", aktif ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                {aktif ? <Check className="size-3" strokeWidth={3} /> : null}
              </span>
            </button>
          );
        })}
      </div>
      {f.order_source === "langsung" ? (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kanal">
          {KANAL_LANGSUNG.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={f.order_source_note === k}
              onClick={() => ubah({ order_source_note: f.order_source_note === k ? "" : k })}
              className={cn(chip(f.order_source_note === k), "inline-flex items-center gap-1.5")}
            >
              {f.order_source_note === k ? <Check className="size-3.5" strokeWidth={2.5} /> : null}
              {k}
            </button>
          ))}
        </div>
      ) : null}
      {f.order_source === "relasi" ? (
        <Input value={f.order_source_note ?? ""} onChange={(e) => ubah({ order_source_note: e.target.value })} placeholder="Nama relasi yang mengenalkan, mis. Pak Budi (teman owner)" aria-label="Nama relasi" />
      ) : null}
      {f.order_source === "rekanan" ? (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[0.8125rem] font-medium text-muted-foreground">Rekanan</span>
            <PilihCari
              nilai={dipilih}
              pilihan={rekanan}
              onPilih={(o) => ubah({ partner_id: o.id })}
              placeholder={rekanan.length ? "Ketik nama EO / WO / vendor…" : "Belum ada rekanan"}
            />
            <Link href="/rekanan" target="_blank" className="text-xs text-primary underline-offset-2 hover:underline">
              Rekanan belum terdaftar? Tambah di Data Induk → Rekanan
            </Link>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[0.8125rem] font-medium text-muted-foreground">Partner Fee (%)</span>
            <Input
              inputMode="decimal"
              value={f.partner_fee_pct ?? ""}
              onChange={(e) => ubah({ partner_fee_pct: e.target.value.replace(/[^\d.,]/g, "") })}
              placeholder={String(pctBawaan).replace(".", ",")}
              aria-label="Partner Fee persen"
            />
          </div>
          <p className="text-sm sm:col-span-2">
            Partner Fee <b className="uang font-semibold">{rupiah(fee)}</b>
            <span className="text-muted-foreground">
              {" "}
              = {String(pct).replace(".", ",")}% × nilai menu {rupiah(nilaiMenu)} · masuk biaya &amp; margin, <b className="font-medium">tidak tercetak</b> di quotation
            </span>
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** Satu baris Sewa alat (D-209): ringkas — tanpa pax, paket, sesi, atau isi menu. */
function BarisAlat({
  baris,
  nomor,
  opsi,
  galat,
  onUbah,
  onPilih,
  onHapus,
  onDaftarkan,
}: {
  baris: BarisForm;
  nomor: number;
  opsi: OpsiMenu[];
  galat: boolean;
  /** Simpan alat tulis sendiri ke daftar alat (D-218). */
  onDaftarkan: () => Promise<void>;
  onUbah: (perubahan: Partial<BarisForm>, aksi?: string) => void;
  onPilih: (o: OpsiMenu) => void;
  onHapus: () => void;
}) {
  const [tulisCatatan, setTulisCatatan] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const nilai = subtotalBaris({ day: uraikanJumlah(baris.day) ?? 1, qty: uraikanJumlah(baris.qty) ?? 0, pax: null, price: uraikanRupiah(baris.price) ?? 0, is_compliment: baris.is_compliment });
  const id = `alat-${baris.kunci}`;
  const label = "text-[0.8125rem] font-medium text-muted-foreground";
  return (
    <li data-kunci-baris={baris.kunci} className={cn("flex flex-col gap-3 py-4", galat && "rounded-[12px] bg-destructive/5 px-3")}>
      <div className="flex items-start gap-3">
        <span className="mt-2 flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 font-mono text-xs font-semibold text-primary">A{nomor}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <InputMenu
            value={baris.item_name}
            onChange={(v) => onUbah({ item_name: v, ...(baris.equipment_id ? { equipment_id: undefined } : {}) })}
            opsi={opsi}
            onPilih={onPilih}
            placeholder="Nama alat…"
            className="text-base font-medium"
            inputProps={{ id: `nama-${id}`, "data-nama-baris": `A${nomor}`, "aria-label": `Nama alat ${nomor}` }}
          />
          <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {baris.equipment_id ? "Dari daftar alat sewa" : "Ditulis sendiri"}
            {!baris.equipment_id && baris.item_name.trim().length >= 2 ? (
              <button
                type="button"
                disabled={menyimpan}
                onClick={async () => {
                  setMenyimpan(true);
                  await onDaftarkan().finally(() => setMenyimpan(false));
                }}
                className="inline-flex items-center gap-1 font-medium text-primary disabled:opacity-60"
                aria-label={`Simpan alat ${nomor} ke daftar alat`}
              >
                {menyimpan ? <LoaderCircle className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                Simpan ke daftar alat
              </button>
            ) : null}
            {baris.is_compliment ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-lunas-halus px-2 py-0.5 font-medium text-lunas">
                <Gift className="size-3.5" strokeWidth={1.75} />
                Compliment · tidak ditagihkan
              </span>
            ) : null}
          </span>
        </div>
        <span className={cn("uang mt-2.5 hidden shrink-0 text-base sm:inline", baris.is_compliment && "text-muted-foreground line-through")}>{rupiah(nilai)}</span>
        <Button type="button" variant="ghost" size="icon" className="mt-0.5 size-9 text-muted-foreground hover:text-destructive" onClick={onHapus} aria-label={`Hapus alat ${nomor}`}>
          <Trash2 className="size-4" />
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-3 pl-10 sm:grid-cols-[5rem_6rem_7rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-1.5">
          <Label className={label} htmlFor={`hari-${id}`}>
            Day
          </Label>
          <Input id={`hari-${id}`} inputMode="decimal" value={baris.day} onChange={(e) => onUbah({ day: e.target.value })} placeholder="1" className="angka text-center tabular-nums" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className={label} htmlFor={`qty-${id}`}>
            Qty
          </Label>
          <Input id={`qty-${id}`} aria-label={`Qty alat ${nomor}`} inputMode="decimal" value={baris.qty} onChange={(e) => onUbah({ qty: e.target.value })} placeholder="1" className="angka text-center tabular-nums" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className={label} htmlFor={`satuan-${id}`}>
            Vol.
          </Label>
          <Input id={`satuan-${id}`} value={baris.unit} onChange={(e) => onUbah({ unit: e.target.value })} placeholder="pcs, set…" />
        </div>
        <div className="col-span-3 flex flex-col gap-1.5 sm:col-span-1">
          <Label className={label} htmlFor={`harga-${id}`}>
            {baris.is_compliment ? "Nilai (tidak tercetak)" : "Harga sewa"}
          </Label>
          <IsianRupiah id={`harga-${id}`} value={baris.price} onChange={(teks) => onUbah({ price: teks })} placeholder="0" className="text-base" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pl-10 text-[0.8125rem] text-muted-foreground">
        <label className="flex cursor-pointer items-center gap-1.5">
          <Checkbox checked={baris.is_compliment} onCheckedChange={(v) => onUbah({ is_compliment: v === true }, "")} aria-label={`Compliment alat ${nomor}`} />
          Compliment — gratis, harga &amp; total tidak tercetak
        </label>
        {!tulisCatatan && !baris.catatan ? (
          <button type="button" className="inline-flex items-center gap-1.5 font-medium text-primary" onClick={() => setTulisCatatan(true)}>
            <MessageSquareText className="size-4" />
            Keterangan
          </button>
        ) : null}
      </div>
      {tulisCatatan || baris.catatan ? (
        <div className="flex flex-col gap-1.5 pl-10">
          <Label className={label} htmlFor={`catatan-${id}`}>
            Keterangan di bawah alat · tercetak di dokumen
          </Label>
          <Textarea id={`catatan-${id}`} rows={2} value={baris.catatan ?? ""} onChange={(e) => onUbah({ catatan: e.target.value })} autoFocus={tulisCatatan && !baris.catatan} placeholder="mis. 2 meja (uk P 180 × L 70 × T 75 cm) · untuk meja ceremony & registrasi" />
        </div>
      ) : null}
    </li>
  );
}

/**
 * Kotak tambah di BAWAH daftar baris (D-141): satu kotak untuk menu & paket —
 * ketik, pilih saran (harga ikut terisi), atau tulis menu baru.
 */
function TambahMenu({
  opsi,
  onPilih,
  onBaru,
  judul = "Tambah menu atau paket",
  placeholder = "Ketik nama menu atau kode paket, mis. ayam bakar, CB-01…",
  labelTulis = "Tulis menu sendiri",
  baruSebagai,
}: {
  opsi: OpsiMenu[];
  onPilih: (o: OpsiMenu, komplimen: boolean) => void;
  onBaru: (nama: string, komplimen: boolean) => void;
  /** Dipakai ulang untuk section Sewa alat (D-209). */
  judul?: string;
  placeholder?: string;
  labelTulis?: string;
  /** Teks pilihan tambah baru di saran (mis. "alat baru"). */
  baruSebagai?: string;
}) {
  const [teks, setTeks] = useState("");
  // Compliment (D-197, permintaan atasan): menu apa pun, qty diisi, tidak ditagihkan. Dilepas lagi sesudah
  // satu baris ditambahkan supaya menu berikutnya tidak ikut gratis tanpa sengaja.
  const [komplimen, setKomplimen] = useState(false);
  const selesai = () => {
    setTeks("");
    setKomplimen(false);
  };
  return (
    <div className={cn("flex flex-col gap-3 rounded-[12px] border p-4 transition-colors sm:flex-row sm:items-end", komplimen ? "border-lunas/30 bg-lunas-halus" : "border-info-garis bg-info-halus")}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-sm font-medium text-primary-strong">{komplimen ? "Tambah compliment (gratis)" : judul}</span>
        <InputMenu
          value={teks}
          onChange={setTeks}
          opsi={opsi}
          onPilih={(o) => {
            onPilih(o, komplimen);
            selesai();
          }}
          onBaru={(nama) => {
            onBaru(nama, komplimen);
            selesai();
          }}
          placeholder={placeholder}
          baruSebagai={baruSebagai}
          inputProps={{ "aria-label": judul }}
        />
        <label className="flex w-fit cursor-pointer items-center gap-2 pt-1 text-sm">
          <Checkbox checked={komplimen} onCheckedChange={(v) => setKomplimen(v === true)} />
          <Gift className="size-4 text-lunas" strokeWidth={1.75} />
          Sebagai compliment <span className="text-muted-foreground">— gratis, harga &amp; total tidak tercetak</span>
        </label>
      </div>
      <Button
        type="button"
        variant="outline"
        className="bg-card"
        onClick={() => {
          onBaru(teks.trim(), komplimen);
          selesai();
        }}
      >
        <Plus className="size-4" />
        {labelTulis}
      </Button>
    </div>
  );
}

/**
 * Rekap sebelum simpan (D-143, permintaan Rama): satu layar untuk memeriksa customer, asal order,
 * acara, menu per sesi, dan angka. Yang wajib belum lengkap menahan tombol simpan; yang janggal
 * (harga nol, porsi belum diisi, sesi tanpa jam) hanya diingatkan.
 */
function RekapSimpan({
  buka,
  onTutup,
  onSimpan,
  onPergi,
  istilah,
  f,
  items,
  pelanggan,
  sumber,
  tanggal,
  rincian,
  subtotal,
  grandTotal,
  paket,
  namaPenandatangan,
}: {
  buka: boolean;
  onTutup: () => void;
  onSimpan: () => void;
  /** Ke bagian n; bila ada `kunci`, langsung ke barisnya (`wajib` = baris yang menahan simpan). */
  onPergi: (bagian: number, kunci?: string, wajib?: boolean) => void;
  istilah: IstilahDokumen;
  f: IsiAwal;
  items: BarisForm[];
  pelanggan?: PilihanPelanggan;
  sumber?: { rekanan: OpsiRekanan[]; feeBawaan: number };
  tanggal: string[];
  rincian: [string, string][];
  subtotal: number;
  grandTotal: number;
  paket: PilihanPaket[];
  namaPenandatangan?: string;
}) {
  const refSimpan = useRef<HTMLButtonElement>(null);
  const isi = items.filter((b) => b.item_name.trim() || b.price.trim());
  const nilai = (b: BarisForm) =>
    subtotalBaris({ day: uraikanJumlah(b.day) ?? 1, qty: uraikanJumlah(b.qty) ?? 0, pax: uraikanJumlah(b.pax) ?? null, price: uraikanRupiah(b.price) ?? 0, is_compliment: b.is_compliment });
  const angka = (s: string, bawaan: string) => (s.trim() ? s.trim() : bawaan);

  // Asal order & Partner Fee (rumus sama dengan isian di langkah 1).
  const rekanan = sumber?.rekanan.find((r) => r.id === f.partner_id);
  const pctIsi = Number((f.partner_fee_pct ?? "").trim().replace(",", "."));
  const pct = (f.partner_fee_pct ?? "").trim() && Number.isFinite(pctIsi) ? pctIsi : (rekanan?.pct ?? sumber?.feeBawaan ?? 0);
  const asal = !f.order_source
    ? null
    : f.order_source === "rekanan"
      ? `Rekanan: ${rekanan?.label ?? "belum dipilih"}`
      : `${SUMBER_ORDER[f.order_source as keyof typeof SUMBER_ORDER] ?? f.order_source}${f.order_source_note?.trim() ? ` (${f.order_source_note.trim()})` : ""}`;

  // Nomor baris = nomor di formulir & panel kiri (bukan urutan setelah disaring), plus kunci untuk tombol ke baris itu.
  const nomorBaris = (b: BarisForm) => items.indexOf(b) + 1;
  const wajib: [number, string, string?][] = [];
  if (!f.customer_id) wajib.push([0, "Customer belum dipilih"]);
  if (!f.tanggal || !f.tanggal_akhir) wajib.push([0, "Tanggal dokumen belum lengkap"]);
  if (!f.order_type) wajib.push([1, "Jenis pesanan (event / retail) belum dipilih"]);
  if (f.order_source === "rekanan" && !f.partner_id) wajib.push([0, "Rekanan pembawa order belum dipilih"]);
  if (!isi.length || subtotal <= 0) wajib.push([2, "Belum ada menu yang berharga"]);
  // Sama dengan server: baris tanpa nama yang masih punya harga/isi/tautan menahan simpan; yang kosong total dibuang.
  items.forEach((b) => {
    if (!b.item_name.trim() && !barisBenarKosong(b)) wajib.push([2, `Baris ${nomorBaris(b)}: nama menu belum diisi`, b.kunci]);
  });

  const ingat: [number, string, string?][] = [];
  const kosongTotal = items.filter((b) => barisBenarKosong(b));
  if (kosongTotal.length)
    ingat.push([
      2,
      kosongTotal.length === 1 ? `Baris ${nomorBaris(kosongTotal[0])} kosong — tidak ikut disimpan` : `${kosongTotal.length} baris kosong — tidak ikut disimpan`,
      kosongTotal[0].kunci,
    ]);
  if (!tanggal.length) ingat.push([1, "Tanggal acara belum diisi"]);
  if (f.order_type === "retail" && !f.depart_time) ingat.push([1, "Jam berangkat dari Tiska belum diisi — driver & dapur memakainya"]);
  if (f.order_type === "retail" && !f.event_time.trim()) ingat.push([1, "Jam tiba di customer belum diisi"]);
  isi.forEach((b) => {
    const nama = b.item_name.trim() || `Baris ${nomorBaris(b)}`;
    const harga = uraikanRupiah(b.price);
    if (!b.is_compliment && !(harga?.gt(0) ?? false)) ingat.push([2, `${nama}: harga masih Rp 0`, b.kunci]);
    // "85rb"/"1,5jt" yang terketik tanpa singkatannya terbaca Rp85 / Rp1 (audit 7 Des 2026) — ditanya, bukan ditebak.
    else if (!b.is_compliment && harga?.gt(0) && harga.lt(1000)) ingat.push([2, `${nama}: harga Rp ${b.price.trim()} — terlalu kecil? Contoh: 85.000 atau 85rb`, b.kunci]);
    if (satuanBerupaAngka(b.unit)) ingat.push([2, `${nama}: Vol. berisi angka "${b.unit.trim()}" — maksudnya Qty?`, b.kunci]);
    const satu = (v: string) => !v.trim() || v.trim() === "1";
    if (b.package_id && satu(b.pax) && satu(b.qty)) ingat.push([2, `${nama}: Qty / Pax belum diisi`, b.kunci]);
    const p = b.package_id ? paket.find((x) => x.id === b.package_id) : undefined;
    // Sama dengan penanda "Belum lengkap" di kotak Pilih menu paket.
    const kurang = p?.slot.length ? kategoriKurang(p.slot, bacaPilihan(b.children.map((a) => a.item_name), p.slot)) : [];
    if (kurang.length) ingat.push([2, `${nama}: pilihan menu paket belum lengkap (${kurang.join(", ")})`, b.kunci]);
  });
  const sesiTanpaJam = [...new Set(isi.filter((b) => b.sesi_jenis && !b.sesi_jam).map((b) => b.sesi_jenis!))];
  for (const j of sesiTanpaJam) ingat.push([2, `Sesi ${j}: jam belum diisi`]);

  // Menu dikelompokkan per sesi, urut seperti dokumen.
  const kelompok: { label: string; baris: BarisForm[] }[] = [];
  for (const b of isi) {
    const label = labelSesi({ tanggal: b.sesi_tanggal || null, jenis: b.sesi_jenis || null, jam: b.sesi_jam || null });
    const k = kelompok.at(-1);
    if (k && k.label === label) k.baris.push(b);
    else kelompok.push({ label, baris: [b] });
  }

  const kosong = (t: string) => <span className="text-muted-foreground">{t}</span>;
  // Pasangan label–nilai bergaris putus-putus, gaya halaman kwitansi (D-164).
  const pasang = (label: string, isiNilai: React.ReactNode) => (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 border-b border-dashed border-border-row py-2 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{isiNilai}</dd>
    </div>
  );
  const bagian = (judul: string, ke: number, isiBagian: React.ReactNode, kanan?: React.ReactNode) => (
    <section className="border-t px-6 py-5">
      <div className="mb-3 flex items-center gap-3">
        <h3 className="text-[0.9375rem] font-semibold text-primary-strong">{judul}</h3>
        {kanan}
        <button type="button" onClick={() => onPergi(ke)} className="ml-auto rounded-full px-2.5 py-1 text-xs font-medium text-primary hover:bg-accent">
          Ubah
        </button>
      </div>
      {isiBagian}
    </section>
  );
  const subjudul = (t: string) => <p className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t}</p>;
  const jam = f.event_time?.trim();

  return (
    <Dialog open={buka} onOpenChange={(o) => (o ? null : onTutup())}>
      <DialogContent initialFocus={refSimpan} className="flex max-h-[92dvh] sm:max-h-[min(calc(100dvh-6rem),900px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(64rem,calc(100vw-2rem))]">
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3 px-6 pt-5 pb-4">
          <div className="min-w-[min(100%,18rem)] flex-1 pr-8 sm:pr-0">
            <DialogTitle className="text-lg font-semibold">Cek dulu sebelum disimpan</DialogTitle>
            <DialogDescription className="mt-1">
              Baca dari atas ke bawah. Ada yang salah? Tekan <b className="font-medium text-foreground">Ubah</b> di bagian itu. Setelah disimpan, {istilah.kata} tetap bisa diubah.
            </DialogDescription>
          </div>
          <div className="flex flex-col rounded-[12px] border bg-card px-4 py-2 sm:mr-8 sm:items-end">
            <span className="text-xs text-muted-foreground">Total {istilah.kata}</span>
            <span className="uang text-xl font-semibold">{rupiah(grandTotal)}</span>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto text-sm">
          {wajib.length || ingat.length ? (
            <div className="flex flex-col gap-2 px-6 pb-4">
              {wajib.length ? (
                <div role="alert" className="rounded-[12px] border border-perhatian-garis bg-perhatian-halus px-4 py-3 text-perhatian">
                  <p className="mb-1.5 flex items-center gap-2 font-semibold">
                    <CircleAlert className="size-4" /> Belum bisa disimpan — lengkapi dulu
                  </p>
                  <ul className="flex flex-col divide-y divide-perhatian-garis/60">
                    {wajib.map(([n, t, kunci], i) => (
                      <li key={i} className="flex items-center justify-between gap-3 py-1.5">
                        {t}
                        <Button type="button" size="sm" variant="outline" className="shrink-0 rounded-full bg-card" onClick={() => onPergi(n, kunci, true)}>
                          {kunci ? "Lihat baris" : "Lengkapi"} <ArrowRight className="size-3.5" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {ingat.length ? (
                <div className="rounded-[12px] border bg-muted/50 px-4 py-3">
                  <p className="mb-1.5 font-semibold">Perlu dicek ({ingat.length}) — boleh tetap disimpan</p>
                  <ul className="flex flex-col divide-y divide-border-row">
                    {ingat.map(([n, t, kunci], i) => (
                      <li key={i} className="flex items-center justify-between gap-3 py-1.5 text-muted-foreground">
                        {t}
                        <button type="button" onClick={() => onPergi(n, kunci)} className="shrink-0 text-xs font-medium text-primary hover:underline">
                          Lihat
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          {bagian(
            "Customer & acara",
            0,
            <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
              <div>
                {subjudul("Customer")}
                <dl>
                  {pasang("Nama", pelanggan ? <span className="font-medium">{pelanggan.nama}</span> : kosong("belum dipilih"))}
                  {pasang("Kontak", f.contact_person.trim() || kosong("—"))}
                  {pasang("No. HP", f.contact_phone.trim() ? <span className="font-mono">{f.contact_phone.trim()}</span> : kosong("—"))}
                  {f.contact_cc_name?.trim() || f.contact_cc_phone?.trim()
                    ? pasang(
                        "CC",
                        <span>
                          {f.contact_cc_name?.trim() || kosong("tanpa nama")}
                          {f.contact_cc_phone?.trim() ? <span className="block font-mono">{f.contact_cc_phone.trim()}</span> : null}
                        </span>,
                      )
                    : null}
                  {asal ? pasang("Asal order", asal) : null}
                  {f.order_source === "rekanan" && rekanan
                    ? pasang(
                        "Partner Fee",
                        <span>
                          <span className="font-mono">{rupiah(Number(partnerFee(subtotal, pct)))}</span>
                          <span className="block text-xs text-muted-foreground">{String(pct).replace(".", ",")}% · internal, tidak tercetak</span>
                        </span>,
                      )
                    : null}
                  {pasang(istilah.labelTanggal, f.tanggal ? labelSesi({ tanggal: f.tanggal }) : kosong("belum diisi"))}
                  {pasang(istilah.labelTanggalAkhir, f.tanggal_akhir ? labelSesi({ tanggal: f.tanggal_akhir }) : kosong("belum diisi"))}
                  {f.po_reference?.trim() ? pasang("Referensi PO", f.po_reference.trim()) : null}
                </dl>
              </div>
              <div>
                {subjudul(f.order_type === "retail" ? "Pengiriman" : "Acara")}
                <dl>
                  {f.order_type !== "retail" ? pasang("Nama acara", f.event_type.trim() || kosong("—")) : null}
                  {f.order_type !== "retail" ? pasang("Jenis acara", f.event_category ? (JENIS_ACARA[f.event_category as keyof typeof JENIS_ACARA] ?? f.event_category) : kosong("—")) : null}
                  {pasang(
                    "Tanggal",
                    tanggal.length ? (
                      <span className="flex flex-col">
                        {tanggal.map((t) => (
                          <span key={t}>{labelSesi({ tanggal: t })}</span>
                        ))}
                      </span>
                    ) : (
                      kosong("belum diisi")
                    ),
                  )}
                  {f.order_type === "retail" && f.depart_time ? pasang("Berangkat dari Tiska", f.depart_time) : null}
                  {jam ? pasang(f.order_type === "retail" ? "Tiba di customer" : "Jam", jam) : null}
                  {pasang(f.order_type === "retail" ? "Alamat kirim" : "Venue", f.venue.trim() || kosong("—"))}
                  {pasang("Jumlah tamu", f.guest_count.trim() ? `${f.guest_count.trim()} orang` : kosong("—"))}
                </dl>
              </div>
            </div>,
          )}

          {bagian(
            "Menu & harga",
            2,
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="w-px py-2 pr-3 font-medium">No</th>
                    <th className="w-full py-2 pr-3 font-medium">Menu</th>
                    <th className="hidden w-px px-2 py-2 text-right font-medium sm:table-cell">Day</th>
                    <th className="hidden w-px px-2 py-2 text-right font-medium sm:table-cell">Qty</th>
                    <th className="hidden w-px px-2 py-2 text-right font-medium sm:table-cell">Pax</th>
                    <th className="hidden w-px px-2 py-2 text-right font-medium whitespace-nowrap sm:table-cell">Harga</th>
                    <th className="w-px py-2 pl-3 text-right font-medium">Jumlah</th>
                  </tr>
                </thead>
                {kelompok.map((k, gi) => (
                  <tbody key={gi}>
                    {k.label ? (
                      <tr>
                        <td colSpan={7} className="bg-muted/50 px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                          {k.label}
                        </td>
                      </tr>
                    ) : null}
                    {k.baris.map((b) => {
                      const no = isi.indexOf(b) + 1;
                      const anak = b.children.filter((a) => a.item_name.trim());
                      return (
                        <tr key={b.kunci} className="border-b border-border-row align-top last:border-b-0">
                          <td className="py-2.5 pr-3 font-mono text-xs text-muted-foreground">{no}</td>
                          <td className="max-w-0 py-2.5 pr-3">
                            <span className="font-medium">{b.item_name.trim() || kosong("tanpa nama")}</span>
                            {b.is_compliment ? <span className="ml-2 rounded-full bg-lunas-halus px-2 py-0.5 text-xs text-lunas">Gratis</span> : null}
                            {/* HP: kolom angka dilipat jadi satu baris rumus. */}
                            <span className="mt-0.5 block font-mono text-xs text-muted-foreground sm:hidden">
                              {angka(b.day, "1")} day × {angka(b.qty, "1")} qty × {angka(b.pax, "1")} {b.unit.trim() || "pax"} × {b.price.trim() ? `Rp ${b.price.trim()}` : "Rp 0"}
                            </span>
                            {anak.length ? (
                              <ol className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                                {anak.map((a, k2) => (
                                  <li key={a.kunci} className="flex gap-1.5">
                                    <span className="w-4 shrink-0 text-right tabular-nums">{k2 + 1}.</span>
                                    <span className="min-w-0">
                                      {namaIsiBersih(a.item_name)}
                                      {a.catatan?.trim() ? <span className="block italic">{a.catatan.trim()}</span> : null}
                                    </span>
                                  </li>
                                ))}
                              </ol>
                            ) : null}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right font-mono sm:table-cell">{angka(b.day, "1")}</td>
                          <td className="hidden px-2 py-2.5 text-right font-mono sm:table-cell">{angka(b.qty, "1")}</td>
                          <td className="hidden px-2 py-2.5 text-right font-mono whitespace-nowrap sm:table-cell">
                            {angka(b.pax, "1")}
                            {b.unit.trim() ? <span className="block font-sans text-xs text-muted-foreground">{b.unit.trim()}</span> : null}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right font-mono whitespace-nowrap sm:table-cell">{b.price.trim() ? `Rp ${b.price.trim()}` : "Rp 0"}</td>
                          <td className={cn("py-2.5 pl-3 text-right font-mono font-semibold whitespace-nowrap", b.is_compliment && "font-normal text-muted-foreground line-through")}>
                            {rupiah(nilai(b))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                ))}
              </table>
            </div>,
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{isi.length} baris</span>,
          )}

          {bagian(
            "Total & syarat",
            5,
            <div className="grid gap-x-10 gap-y-5 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
              <dl className="order-2 md:order-1">
                {pasang("S&K", f.show_payment_terms && f.payment_terms.trim() ? "Ikut tercetak" : kosong("Tidak dicetak"))}
                {pasang("Penandatangan", namaPenandatangan ?? kosong("belum dipilih"))}
                {pasang("Catatan", f.notes.trim() ? <span className="whitespace-pre-line">{f.notes.trim()}</span> : kosong("—"))}
              </dl>
              <dl className="order-1 rounded-[12px] border bg-muted/30 px-4 py-3 md:order-2">
                {rincian.map(([label, n]) => (
                  <div key={label} className="flex items-baseline justify-between gap-3 border-b border-dashed border-border-row py-1.5">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-mono">{n}</dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-3 pt-2.5">
                  <dt className="font-semibold">Total</dt>
                  <dd className="uang text-lg font-semibold">{rupiah(grandTotal)}</dd>
                </div>
              </dl>
            </div>,
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t bg-muted/40 px-6 py-3.5 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="h-11" onClick={onTutup}>
            Kembali ubah
          </Button>
          <Button ref={refSimpan} type="button" className="h-11 px-6" disabled={wajib.length > 0} onClick={onSimpan}>
            <Check className="size-4" />
            {ingat.length ? "Sudah dicek, simpan" : "Ya, simpan"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Tempat tombol Simpan/Pratinjau/Total di kanan judul halaman form dokumen (layar lebar), diisi oleh FormDokumen. */
export function SlotAksiDokumen() {
  return <div id="aksi-dokumen" className="hidden items-center gap-2 lg:flex" />;
}

const OPSI_JENIS_ACARA = Object.entries(JENIS_ACARA).map(([id, label]) => ({ id, label }));

