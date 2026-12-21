import { aksesPenuh, LABEL_PERAN, type Peran } from "./peran";

/**
 * Peta menu — satu-satunya sumber kebenaran untuk navigasi DAN hak akses.
 *
 * Hak akses di sini mencerminkan persis middleware `role:` di routes/web.php
 * milik Laravel. Admin selalu boleh masuk ke mana saja, jadi tidak perlu
 * ditulis berulang di setiap baris.
 */

export type ButirMenu = {
  /**
   * Kunci izin. Dipakai tabel role_permissions DAN penjaga di tiap halaman,
   * jadi menyembunyikan menu dan menolak membuka halamannya tidak bisa
   * menyimpang — keduanya membaca kunci yang sama.
   *
   * TIDAK BOLEH BERUBAH setelah dipakai: ia tersimpan di database.
   */
  kunci: KunciMenu;
  label: string;
  href: string;
  /**
   * Peran non-admin yang boleh membuka, SEBELUM pengaturan admin.
   *
   * Hanya dipakai sebagai semai awal tabel izin dan sebagai cadangan kalau
   * barisnya belum ada. Yang berlaku sehari-hari adalah isi tabelnya.
   */
  peran: Exclude<Peran, "admin">[];
  /**
   * Halaman yang izinnya TIDAK BOLEH diberikan ke peran lain.
   *
   * Halaman User bisa membuat admin baru, dan admin baru bisa membuka
   * seluruh halaman lain — memberikannya ke peran lain diam-diam membatalkan
   * setiap pembatasan yang lain. Kalau memang perlu, jadikan orangnya admin:
   * itu terlihat di daftar user, sedangkan jalan belakang tidak.
   */
  hanyaAdmin?: boolean;
  /**
   * Dilewati saat mencari halaman awal peran (D-171): urutan menu
   * menentukan halaman awal, dan menu yang dinaikkan demi kemudahan tidak
   * boleh diam-diam mengubah halaman pertama sesudah login.
   */
  bukanAwal?: boolean;
};

/** Kunci izin. Tersimpan di database, jadi tidak boleh berubah. */
export type KunciMenu =
  | "dasbor"
  | "event"
  | "pengiriman"
  | "ikut-menu-pesta"
  | "kebutuhan-bahan"
  | "stok"
  | "belanja"
  | "uang-muka"
  | "po"
  | "supplier"
  | "hutang-supplier"
  | "pengingat-bayar"
  | "biaya-sewa"
  | "kendaraan"
  | "peralatan"
  | "honor"
  | "layar-dapur"
  | "kontrol-dapur"
  | "jadwal-masak"
  | "pesan-grup"
  | "lead"
  | "operasional"
  | "tim"
  | "penawaran"
  | "tagihan"
  | "pembayaran"
  | "laporan-penjualan"
  | "laporan-piutang"
  | "laporan-margin"
  | "pelanggan"
  | "rekanan"
  | "produk"
  | "paket"
  | "pricelist"
  | "resep"
  | "menu"
  | "foto-menu"
  | "aset"
  | "cetakan"
  | "bahan"
  | "angka-bisnis"
  | "syarat"
  | "pengguna"
  | "perusahaan"
  | "alur"
  | "ulang-tahun"
  | "cuti"
  | "cari"
  | "tanya"
  | "seo-geo"
  | "artikel-website";

export type KelompokMenu = {
  judul: string;
  butir: ButirMenu[];
};

export const MENU: KelompokMenu[] = [
  /* Urutan kelompok (permintaan atasan lewat Rama, 18 Nov 2026): Dashboard → Transaksi (Customer, Quotation, Invoice,
     Payment) → Pesanan & Event → Operasional → Laporan → dst. Lead keluar dari Transaksi (ke Data Induk).
     Urutan sidebar TIDAK lagi menentukan halaman awal — lihat URUTAN_AWAL di bawah. */
  {
    judul: "Ringkasan",
    butir: [
      // Cost TIDAK termasuk: dasbor memperlihatkan piutang dan omzet
      // seluruh perusahaan, sedangkan pekerjaannya mengisi biaya.
      { kunci: "dasbor", label: "Dashboard", href: "/dasbor", peran: ["sales", "finance"] },
    ],
  },
  {
    // Alur uang ke customer berurutan: siapa customernya → penawaran → tagihan → pembayaran.
    judul: "Transaksi",
    butir: [
      {
        kunci: "pelanggan",
        label: "Customer",
        href: "/pelanggan",
        peran: ["sales", "finance", "bizdev"],
      },
      {
        kunci: "penawaran",
        label: "Quotation",
        href: "/penawaran",
        peran: ["sales", "finance", "bizdev"],
      },
      { kunci: "tagihan", label: "Invoice", href: "/tagihan", peran: ["sales", "finance"] },
      { kunci: "pembayaran", label: "Payment", href: "/pembayaran", peran: ["finance"] },
    ],
  },
  {
    // Pusat operasional (D-171): satu tempat melihat semua pesanan jadi,
    // progresnya, dan dokumennya.
    judul: "Pesanan",
    butir: [
      {
        kunci: "event",
        label: "Pesanan & Event",
        href: "/event",
        peran: ["sales", "finance", "bizdev", "kepala_dapur", "gudang"],
        // Posisinya di atas, tapi halaman awal tiap peran tidak ikut berubah.
        bukanAwal: true,
      },
      // Pusat Pesan Grup WA (docs/28): semua pesan ke grup tim dari satu tempat, template bisa diubah.
      { kunci: "pesan-grup", label: "Pesan Grup", href: "/pesan-grup", peran: ["sales", "finance", "bizdev", "kepala_dapur"], bukanAwal: true },
    ],
  },
  {
    // Dinaikkan ke bawah Pesanan (18 Nov 2026). Captain & tim lapangan memakai
    // halaman tim (PWA, Fase 3.4), bukan halaman kantor.
    judul: "Operasional",
    butir: [
      { kunci: "operasional", label: "Operasional Hari Ini", href: "/operasional", peran: [], hanyaAdmin: true },
      { kunci: "tim", label: "Tim", href: "/tim", peran: [], hanyaAdmin: true },
      { kunci: "pengiriman", label: "Pengiriman", href: "/pengiriman", peran: ["sales", "finance", "bizdev", "kepala_dapur"] },
      // Program retail dari menu acara besar (D-115): Tiya (gudang) & sales mengusulkan, Finance/owner cek HPP, bizdev baca bahan flyer.
      { kunci: "ikut-menu-pesta", label: "Ikut Menu Pesta", href: "/ikut-menu-pesta", peran: ["sales", "finance", "bizdev", "gudang"] },
      // Jadwal produksi per pesanan (docs/24): masak, nata, kloter — tampil di TV & tersalin ke grup WA dapur.
      { kunci: "jadwal-masak", label: "Jadwal Masak", href: "/jadwal-masak", peran: ["kepala_dapur"] },
      { kunci: "layar-dapur", label: "Layar Dapur", href: "/layar-dapur", peran: ["kepala_dapur", "dapur"] },
      // Ruang kontrol layar dapur (docs/23): tayangan, pengumuman, running text, status TV. Owner/admin otomatis.
      { kunci: "kontrol-dapur", label: "Kontrol Dapur", href: "/kontrol-dapur", peran: ["kepala_dapur"] },
      { kunci: "kendaraan", label: "Kendaraan", href: "/kendaraan", peran: [], hanyaAdmin: true },
      // Peralatan milik & sewaan + keluar–kembali per event (D-089).
      { kunci: "peralatan", label: "Peralatan", href: "/peralatan", peran: ["gudang", "finance"] },
      // Honor tim & DW (D-091): tarif, kunci fee, tandai dibayar.
      { kunci: "honor", label: "Honor & DW", href: "/honor", peran: ["finance"] },
    ],
  },
  {
    judul: "Laporan",
    butir: [
      {
        kunci: "laporan-penjualan",
        label: "Penjualan",
        href: "/laporan/penjualan",
        peran: ["sales", "finance"],
      },
      {
        kunci: "laporan-piutang",
        label: "Kartu Piutang",
        href: "/laporan/piutang",
        peran: ["sales", "finance"],
      },
      {
        kunci: "laporan-margin",
        label: "Margin",
        href: "/laporan/margin",
        peran: ["finance", "cost"],
      },
    ],
  },
  {
    // Website tiskacatering.com (D-248): pantau SEO & GEO + kalender panduan. Rama (bizdev) + owner/admin otomatis.
    judul: "Website",
    butir: [
      { kunci: "seo-geo", label: "SEO & GEO", href: "/seo-geo", peran: ["bizdev"], bukanAwal: true },
      { kunci: "artikel-website", label: "Artikel Website", href: "/artikel-website", peran: ["bizdev"], bukanAwal: true },
    ],
  },
  {
    judul: "Data Induk",
    butir: [
      // Lead (calon customer) dikeluarkan dari Transaksi (18 Nov 2026) — daftar prospek, bukan langkah transaksi.
      { kunci: "lead", label: "Lead", href: "/lead", peran: ["sales", "bizdev"] },
      // Rekanan pembawa klien (EO, WO, MC, venue…) + statistik + Partner Fee (D-132).
      { kunci: "rekanan", label: "Rekanan", href: "/rekanan", peran: ["sales", "finance", "bizdev"] },
      {
        kunci: "produk",
        label: "Product",
        href: "/produk",
        peran: ["sales", "finance", "bizdev"],
      },
      {
        kunci: "paket",
        label: "Paket",
        href: "/paket",
        peran: ["sales", "finance", "bizdev"],
      },
      {
        kunci: "pricelist",
        label: "Pricelist",
        href: "/pricelist",
        peran: ["sales", "finance", "bizdev"],
      },
      // Tautan Drive/Canva/dokumen + dokumentasi acara (D-127).
      { kunci: "aset", label: "Aset Digital", href: "/aset", peran: ["sales", "finance", "bizdev"] },
    ],
  },
  {
    // Harga bahan & HPP hanya tampil untuk yang boleh melihat biaya
    // (lib/peran.ts); dapur & gudang melihat resep dan bahan tanpa harga.
    judul: "Dapur & Bahan",
    butir: [
      {
        kunci: "resep",
        label: "Resep",
        href: "/resep",
        peran: ["finance", "kepala_dapur", "dapur"],
      },
      {
        kunci: "menu",
        label: "Menu",
        href: "/menu",
        peran: ["finance", "kepala_dapur"],
      },
      {
        // Galeri foto menu & paket untuk dikirim ke klien (D-124) — tanpa harga.
        kunci: "foto-menu",
        label: "Foto Menu",
        href: "/foto-menu",
        peran: ["sales", "finance", "bizdev", "kepala_dapur"],
      },
      {
        kunci: "bahan",
        label: "Bahan",
        href: "/bahan",
        peran: ["finance", "kepala_dapur", "gudang"],
      },
      {
        kunci: "kebutuhan-bahan",
        label: "Kebutuhan Bahan",
        href: "/kebutuhan-bahan",
        peran: ["finance", "kepala_dapur", "gudang"],
      },
      // Stok bahan & packaging (D-087): tanpa harga.
      { kunci: "stok", label: "Stok Bahan", href: "/stok", peran: ["finance", "kepala_dapur", "gudang"] },
      // Cetakan (D-182/D-183, docs/19): katalog + stok + "Minta cetak". Dapur & sales meminta (tanpa harga);
      // admin/owner menyetujui & memesan ke percetakan. Peran lain bisa diberi lewat halaman Hak akses.
      { kunci: "cetakan", label: "Cetakan", href: "/cetakan", peran: ["kepala_dapur", "dapur", "sales"] },
    ],
  },
  {
    // Purchasing (09-PURCHASING): PR → uang muka (pasar, 80%) atau PO tempo (supplier, 20%) → hutang.
    judul: "Pembelian",
    butir: [
      // Daftar belanja (PR, D-075): gudang/purchasing menyusun, Finance menyetujui.
      { kunci: "belanja", label: "Belanja (PR)", href: "/belanja", peran: ["finance", "gudang"] },
      // Uang muka belanja / Daily Market (D-081): saldo pemegang, nota belanja, top up Finance.
      { kunci: "uang-muka", label: "Uang Muka Belanja", href: "/uang-muka", peran: ["finance", "gudang"] },
      // Sewa per event langsung ke Margin (D-147) — Tiya (Cost) & Finance.
      { kunci: "biaya-sewa", label: "Biaya Sewa", href: "/biaya-sewa", peran: ["finance", "cost"] },
      // PO supplier tempo + penerimaan barang (D-083).
      { kunci: "po", label: "PO Supplier", href: "/po", peran: ["finance", "gudang"] },
      // Vendor & supplier (D-083, D-133): bahan baku, roti, sewa mobil, sewa alat, venue, dekorasi…
      { kunci: "supplier", label: "Vendor & Supplier", href: "/supplier", peran: ["finance", "gudang"] },
      // Hutang dagang: hanya yang mengurus uang.
      { kunci: "hutang-supplier", label: "Hutang Supplier", href: "/hutang-supplier", peran: ["finance"] },
      // Tagihan kantor rutin & sekali bayar + pengingat push (D-128).
      { kunci: "pengingat-bayar", label: "Pengingat Bayar", href: "/pengingat-bayar", peran: ["finance"] },
    ],
  },
  {
    judul: "Pengaturan",
    butir: [
      {
        kunci: "angka-bisnis",
        label: "Angka Bisnis",
        href: "/angka-bisnis",
        peran: ["finance"],
      },
      { kunci: "syarat", label: "Syarat & Ketentuan", href: "/syarat", peran: [], hanyaAdmin: true },
      { kunci: "pengguna", label: "User", href: "/pengguna", peran: [], hanyaAdmin: true },
      { kunci: "perusahaan", label: "Company", href: "/perusahaan", peran: [], hanyaAdmin: true },
    ],
  },
  {
    // Di bawah: urutan menu menentukan halaman awal — tidak boleh jadi halaman awal siapa pun.
    judul: "Karyawan",
    butir: [
      // Owner & admin (selalu lolos); admin bisa mencentangnya untuk peran lain.
      { kunci: "ulang-tahun", label: "Ulang Tahun", href: "/ulang-tahun", peran: [] },
      // Cuti karyawan kantor (D-259): kelola & setujui. Pengajuan pribadi lewat menu akun → Cuti saya.
      { kunci: "cuti", label: "Cuti", href: "/cuti", peran: [] },
    ],
  },
  {
    // Cari Cepat & Tanya Tiska (D-135). Di bawah supaya tidak jadi halaman awal siapa pun; jalan pintasnya
    // ada di bilah atas (tombol Cari / Tanya Tiska, tombol "/").
    judul: "Cari & Tanya",
    butir: [
      { kunci: "cari", label: "Cari Cepat", href: "/cari", peran: ["sales", "finance", "bizdev", "kepala_dapur", "gudang"] },
      { kunci: "tanya", label: "Tanya Tiska", href: "/tanya", peran: ["sales", "finance", "bizdev", "kepala_dapur", "gudang"] },
    ],
  },
  {
    // Paling bawah: urutan menu menentukan halaman awal, peta alur tidak boleh jadi halaman awal siapa pun.
    judul: "Panduan",
    butir: [
      {
        kunci: "alur",
        label: "Peta Alur",
        href: "/alur",
        peran: ["sales", "finance", "bizdev", "kepala_dapur", "dapur", "gudang"],
      },
    ],
  },
];

export function bolehAkses(peran: Peran, butir: ButirMenu): boolean {
  if (aksesPenuh(peran)) return true;
  return butir.peran.includes(peran as Exclude<Peran, "admin">);
}

/** Menu yang sudah disaring sesuai peran — dipakai untuk menggambar sidebar. */
export function menuUntuk(peran: Peran): KelompokMenu[] {
  return MENU.map((kelompok) => ({
    ...kelompok,
    butir: kelompok.butir.filter((butir) => bolehAkses(peran, butir)),
  })).filter((kelompok) => kelompok.butir.length > 0);
}

// Diteruskan supaya layar yang sudah mengimpornya dari sini tidak berubah.
export { LABEL_PERAN };

/* ==========================================================================
   SIAPA BOLEH MEMBUKA APA

   Aturannya murni, tanpa menyentuh database — supaya bisa diuji sebagai
   satuan. Pembacaan tabelnya ada di lib/izin.ts.

   TIGA ATURAN YANG TIDAK BISA DIUBAH SIAPA PUN:

   1. ADMIN (DAN OWNER) SELALU LOLOS. Tanpa ini, satu centang yang terlepas bisa
      mengunci pemiliknya keluar dari halaman yang justru dipakai untuk
      memperbaikinya — dan tidak ada jalan masuk lain.

   2. HALAMAN PENGATURAN MILIK ADMIN SAJA. Halaman User bisa membuat admin
      baru, dan admin baru bisa membuka seluruh halaman lain; memberikannya
      ke peran lain diam-diam membatalkan setiap pembatasan yang lain. Kalau
      memang perlu, jadikan orangnya admin — itu terlihat di daftar user,
      sedangkan jalan belakang tidak.

   3. BARIS YANG BELUM ADA MEMAKAI ATURAN BAWAAN, bukan ditolak. Menambah
      halaman baru lalu lupa menyemai izinnya akan menutup halaman itu untuk
      semua orang kecuali admin, tanpa sebab yang bisa dijelaskan.
   ========================================================================== */

/** Izin yang tersimpan, dikunci "peran:kunci". */
export type PetaIzin = Map<string, boolean>;

export const kunciIzin = (peran: string, kunci: string) => `${peran}:${kunci}`;

/** Butir menu menurut kuncinya. */
export function butirMenu(kunci: KunciMenu): ButirMenu | undefined {
  for (const kelompok of MENU) {
    const ketemu = kelompok.butir.find((b) => b.kunci === kunci);
    if (ketemu) return ketemu;
  }
  return undefined;
}

export function bolehBuka(peran: Peran, kunci: KunciMenu, izin: PetaIzin): boolean {
  if (aksesPenuh(peran)) return true;

  const butir = butirMenu(kunci);
  if (butir?.hanyaAdmin) return false;

  const tersimpan = izin.get(kunciIzin(peran, kunci));
  if (tersimpan !== undefined) return tersimpan;

  return butir?.peran.includes(peran as Exclude<Peran, "admin">) ?? false;
}

/**
 * Halaman pertama yang dibuka seseorang setelah masuk.
 *
 * Dulu semua peran dilempar ke /dasbor. Bagian Cost hanya boleh membuka
 * laporan Margin, jadi ia mendarat di halaman yang menu-nya pun tidak ia
 * punya — memperlihatkan piutang dan omzet seluruh perusahaan, padahal
 * pekerjaannya mengisi biaya.
 *
 * Diambil dari MENU, bukan ditulis per peran: halaman pertama yang BOLEH
 * ia buka. Dengan begitu peran baru, dan perubahan centang oleh admin,
 * tidak perlu diingat di tempat kedua.
 *
 * Yang dikembalikan SELALU halaman yang boleh dibuka peran itu. Kalau tidak,
 * halaman tujuannya akan melempar balik ke sini dan berputar tanpa henti.
 * "/beranda" dipakai sebagai hentian terakhir ketika tidak ada satu pun
 * halaman yang terbuka. Dulu hentiannya "/dasbor" — dan dasbor sengaja
 * dibiarkan terbuka dalam keadaan itu supaya tidak berputar, sehingga peran
 * tanpa menu (captain, driver, dapur) justru melihat piutang dan omzet
 * seluruh perusahaan. Beranda hanya menuntut sesi dan tidak memuat angka.
 */
export function halamanAwal(peran: Peran, izin: PetaIzin): string {
  const urut = [...URUTAN_AWAL, ...MENU.flatMap((k) => k.butir.map((b) => b.kunci)).filter((k) => !URUTAN_AWAL.includes(k))];
  for (const kunci of urut) {
    const butir = butirMenu(kunci);
    if (butir && !butir.bukanAwal && bolehBuka(peran, kunci, izin)) return butir.href;
  }
  return "/beranda";
}

/**
 * Urutan pencarian halaman awal — TERPISAH dari urutan sidebar (18 Nov 2026).
 *
 * Dulu halaman awal = butir pertama di MENU yang boleh dibuka. Atasan meminta Customer & Operasional naik di
 * sidebar; tanpa daftar ini kepala dapur akan mendarat di Pengiriman (bukan Resep, D-049), gudang di Ikut Menu
 * Pesta (bukan Bahan), dan sales yang dasbornya dimatikan di Customer (bukan Quotation, D-047). Ini urutan MENU
 * sebelum penataan ulang, dan dikunci tes (lib/navigasi.test.ts) untuk ribuan susunan centang. Menu baru yang
 * belum tercantum diperiksa sesudahnya, menurut urutan sidebar.
 */
export const URUTAN_AWAL: KunciMenu[] = [
  "dasbor",
  "event",
  "penawaran",
  "lead",
  "tagihan",
  "pembayaran",
  "laporan-penjualan",
  "laporan-piutang",
  "laporan-margin",
  "pelanggan",
  "rekanan",
  "produk",
  "paket",
  "pricelist",
  "aset",
  "resep",
  "menu",
  "foto-menu",
  "bahan",
  "kebutuhan-bahan",
  "stok",
  "cetakan",
  "belanja",
  "uang-muka",
  "biaya-sewa",
  "po",
  "supplier",
  "hutang-supplier",
  "pengingat-bayar",
  "operasional",
  "tim",
  "pengiriman",
  "ikut-menu-pesta",
  "layar-dapur",
  "kontrol-dapur",
  "jadwal-masak",
  "kendaraan",
  "peralatan",
  "honor",
  "angka-bisnis",
  "syarat",
  "pengguna",
  "perusahaan",
  "ulang-tahun",
  "cuti",
  "cari",
  "tanya",
  "alur",
  "seo-geo",
  "artikel-website",
  "pesan-grup",
];

/** Menu yang sudah disaring sesuai izin yang berlaku. */
export function menuUntukIzin(peran: Peran, izin: PetaIzin): KelompokMenu[] {
  return MENU.map((kelompok) => ({
    ...kelompok,
    butir: kelompok.butir.filter((b) => bolehBuka(peran, b.kunci, izin)),
  })).filter((kelompok) => kelompok.butir.length > 0);
}

/**
 * Peran yang izinnya boleh diatur di tabel hak akses. Admin & owner tidak
 * termasuk — keduanya selalu lolos. Captain, driver, tim lapangan, direksi
 * belum punya halaman; halaman tim mereka menyusul.
 */
export const PERAN_DIATUR: Exclude<Peran, "admin">[] = [
  "sales",
  "finance",
  "cost",
  "bizdev",
  "kepala_dapur",
  "dapur",
  "gudang",
];
