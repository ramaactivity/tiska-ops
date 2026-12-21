# Dekor & perlengkapan event (D-276, D-278)

Permintaan Rama, 21 Des 2026: "kalau soal dekorasi dan peralatan enaknya gimana ya biar lebih canggih… lebih mudah
mengatur2nya"; "setiap event yang kita pasang buffet atau food stall pasti ada dekorasinya, jadi pengen di detailnya ada
juga"; "pengen ada juga buat upload denah / floor plan"; "gas M1".

## Kondisi sebelum (data 21 Des 2026)

- Menu Peralatan: 66 alat (11 dekor), **stok semuanya belum dihitung**. Peralatan per event (`event_equipment`): 0 baris.
  Biaya Sewa (`rental_costs`): 0 baris. Vendor terdaftar: 1 (Oke Print).
- Kenyataannya dekor diurus Mbak Ari lewat WA: PO ke **Melati Florist (Bp. Tharmin)** dan catatan di pesan Loading
  ("📌 Catatan Perlengkapan Alat", "Catatan Serving Stall", "Pinjem alat: Sangkar Burung").

## Pola PO florist (dua PO asli, 11 & 17 Des 2026)

- Dekor disusun **per area**: Area VIP · Area Reg. Buffet · Stall/ Gubukan & Dessert (+ meja tamu, panggung, dll).
- Baris: nama = jumlah set (@harga) = subtotal; **warna bunga** per event ("Putih-Hijau-Kuning" / "BEBAS").
- Satu PO bisa memuat **beberapa event** dengan tanggal ambil yang sama; ditutup total + rekening vendor.
- Harga vendor ≠ harga ke klien (bunga buffet 200rb vs 350rb di S&K; RT 50rb vs 75rb) → harga vendor = **biaya**,
  hanya `bolehLihatBiaya` (owner, admin, finance, cost), disaring di server.

## M1 — sudah dibangun

Tab **Dekor & denah** di halaman event (`/event/<id>?tab=dekor`):

1. **Dekor & perlengkapan per area** — tema/warna bunga, tanggal & jam bunga diambil, lalu per area: barang, jumlah +
   satuan, sumber (Vendor / Milik Tiska / Beli putus), vendor, harga vendor per satuan (hanya peran biaya), catatan.
   Nama barang memakai saran dari daftar harga vendor + alat milik Tiska (kategori dekor/meja/napkin/kursi/penghangat);
   memilih saran mengisi vendor, satuan, dan harga.
2. **Isi dekor standar** dari isi pesanan (`saranDekor`, lib/dekor.ts): ada VIP → bunga VIP buffet + centerpiece RT
   (pax VIP ÷ 10); ada buffet → bunga buffet; stall = baris di bawah judul STALL/GUBUKAN sampai total/bonus/kru →
   bunga sudut gawangan; ada dessert → area dessert. Diuji dengan pesanan Resepsi Ibu Usi (7 stall, VIP 50 pax → 5 RT,
   sama dengan PO aslinya). Usulan, bukan simpan otomatis.
3. **PO ke vendor** (hanya peran biaya): satu PO per vendor × tanggal ambil, menggabungkan semua event yang ambil di
   vendor & tanggal itu, format persis PO Mbak Ari (`teksPoVendor`). Tombol Salin + Kirim ke WhatsApp (wa.me; tanpa nomor
   vendor = pilih kontak). Aplikasi tidak mengirim apa pun sendiri. "Pesanan an" = orang yang membuka PO (nama panggilan +
   nomor WA resmi Tiska, D-282); nomor HP pribadi & rekening tidak ditulis di kode.
4. **Daftar harga vendor** (`supplier_items`) terisi sendiri: harga yang diketik peran biaya disimpan sebagai harga
   terbaru barang itu. Peran tanpa izin biaya (sales) tetap bisa menyusun dekor; harganya diambil dari daftar harga /
   harga lama di server.
5. **Pesan Loading & service** (Pesan Grup / halaman event) memuat blok `💐 *Dekor (tema):*` per area + "Dekor diambil di
   Melati Florist: <tanggal jam>" — tanpa harga, di pesan pertama event.
6. **Denah / floor plan**: unggah gambar (JPG/PNG/WEBP) atau PDF, ≤ 20 MB, banyak sekaligus, langsung ke R2
   (`denah/<event>/<acak>`). Semua yang membuka event bisa melihat; hapus lewat dialog.

Data awal: Melati Florist (kontak Bp. Tharmin, rekening dari PO) + 6 harga dari dua PO; dekor Resepsi Ibu Usi (event 75)
dari PO 11 Des.

**Tidak otomatis jadi biaya event.** Biaya bunga selama ini bisa masuk lewat RAB Pak Sur (kategori "Bunga & Dekorasi",
D-146) atau Biaya Sewa (D-147); menulisnya otomatis dari dekor berisiko dobel. Total biaya vendor tampil di tab Dekor
untuk peran biaya; pencatatan biaya tetap lewat jalur yang ada.

## M2 — perlengkapan sewa & stok (D-278)

Kondisi data 21 Des 2026: 66 alat terdaftar di **Peralatan** tetapi **belum ada yang dihitung** (`owned_qty` kosong);
alat per event (D-089) belum pernah dipakai; perlengkapan tidak ditulis per barang di invoice (masuk persentase Layanan
Penyediaan Perlengkapan), baris "Sewa alat" baru 5. Karena itu M2 menyambung modul Peralatan yang sudah ada, bukan
membuat stok baru.

1. **Baris "Milik Tiska" tertaut ke alat** (`event_decor.equipment_id`): pilih nama dari daftar alat Tiska → stoknya
   dicek per tanggal acara: milik − rusak − dipakai event lain hari itu (`lib/stok-alat.ts`, dipakai juga bagian
   Peralatan di tab Tim — satu hitungan). Status di bawah baris: **Stok cukup · sisa n**, **Kurang n · tersedia m** +
   tombol **Sewa kekurangan** (baris dipecah: yang tersedia tetap milik, kekurangannya jadi baris sewa ke vendor sewa
   alat, catatan "Sewa kekurangan stok"), atau **Stok belum dihitung · Hitung di Peralatan**.
2. **Dekor standar ikut mengusulkan perlengkapan milik**: set meja round table (pax VIP ÷ 10), kursi futura & napkin
   (= pax VIP), set meja gubukan/stall (= jumlah stall). Dicari per pola nama di Peralatan; bunga tetap ke florist.
3. **Vendor sewa J&C Equipment** (kategori sewa alat, alamat & nomor dari pricelist) + **57 harga sewa & ganti rugi**
   dari `data/vendor-sewa-alat/jc-equipment.csv` (`supplier_items.replacement_price`) — `scripts/tambah-sewa-perlengkapan.mjs`.
   PO-nya otomatis berjudul **SEWA PERLENGKAPAN**; PO tanpa harga sama sekali tidak menulis baris Total.
4. Label "Bunga diambil tanggal" → **Diambil dari vendor** (satu tanggal ambil per event untuk semua vendor).
5. PO ke vendor: "Pesanan an" = nama panggilan pembuka PO dibuat resmi (Mbak → Ibu, Mas → Bapak) + **nomor WA resmi
   Tiska** (`WA_ADMIN`, sama dengan link pricelist), bukan HP pribadi pembuat PO (Rama 21 Des, D-282).

Dilewati: peringatan "dekor tambahan belum ditagih" — perlengkapan selama ini tidak ditagih per barang, jadi
pembandingnya belum ada.

**Supaya cek stok berguna, stok alat harus dihitung dulu** di menu Peralatan → Hitung awal (gudang / Mas Reza).

## M3 — checklist muat & pulang (D-280)

Kondisi data 21 Des 2026: belum ada event yang punya kloter dan belum ada akun yang punya PIN, jadi kapten belum bisa
diandalkan login ke aplikasi. Checklist karena itu dibuka **tanpa login lewat link per event**.

1. **Link checklist** `https://tiska-ops.vercel.app/muat/<token>`: token acak 32 karakter (`events.crew_token`), dibuat
   otomatis saat dekor event pertama kali disimpan. Ikut di pesan **Loading** tim ("✅ Checklist muat & pulang: …") dan ada
   di kartu **Checklist muat & pulang** tab Dekor (Salin link / Kirim ke WA). Berlaku sampai **3 hari setelah acara**;
   link kedaluwarsa atau event batal → pesan "Link checklist ini sudah tidak berlaku". Token salah → 404.
2. **Siapa yang mengisi**: pilih nama dari daftar captain / field / driver / gudang aktif, atau "Nama lain"; nama diingat
   di HP itu. Tanpa nama, simpan ditolak.
3. **Muat** (berangkat): ketuk barang yang sudah naik ke mobil (semua sumber, tanpa harga/vendor); "Yang dibawa kurang
   dari n?" membuka tombol − / +. Tercatat jumlah dibawa + nama + jam.
4. **Pulang**: hanya barang vendor & milik Tiska yang dimuat (beli putus tidak kembali). Per barang **Kembali semua**
   atau **Rusak / hilang** (− / + rusak & hilang, maksimal sejumlah yang dibawa) + **foto** dari kamera (dikecilkan,
   ≤ 3 MB, ke R2 `muat/<event>/`). Foto yang dihapus ikut dihapus dari R2.
5. **Stok alat (D-089)**: baris Milik Tiska yang tertaut ke alat yang **sudah dihitung** → hilang mengurangi stok milik,
   rusak menambah stok rusak (selisih terhadap isian sebelumnya, jadi aman diisi ulang). Ada rusak/hilang baru →
   notifikasi HP ke gudang & finance.
6. Kartu di tab Dekor merangkum: dimuat n dari m · dicek pulang · rusak · hilang, per barang siapa & kapan, foto.
7. Simpan dekor kini mengubah baris di tempat (bukan hapus-buat ulang), jadi isian checklist tidak hilang saat dekor
   diedit; baris yang dihapus dari dekor ikut hilang checklistnya.

Risiko yang diterima: siapa pun yang memegang link bisa mengisi atas nama orang di daftar (link hanya di grup WA tim,
hanya mengubah isian checklist event itu, tanpa harga). Kalau kloter & PIN sudah dipakai, checklist bisa pindah ke
beranda kapten.

## M4 — foto hasil setup & pakai dekor event lain (D-281)

1. **Foto hasil setup per area**: link checklist kapten kini tiga langkah **Muat → Setup → Pulang**. Di Setup ada satu
   kotak **Foto** per area dekor (Area VIP, Area Reg. Buffet, Stall, …); tiap foto dikecilkan di HP (1600 px) lalu langsung
   tersimpan ke R2 `setup/<event>/` (tanpa tombol Simpan). Nama pengisi wajib dipilih dulu. Halaman terbuka di Setup bila
   barang sudah dimuat tapi belum ada foto.
2. Tab Dekor punya kartu **Foto hasil setup** (per area, berdampingan di laptop): kantor bisa menambah foto (mis. kiriman
   WA kapten) dan menghapus. Tabel `event_setup_photos` (`scripts/tambah-foto-setup.mjs`), maks 60 foto per event.
3. **Pakai dekor event lain** (tombol di Dekor & perlengkapan, juga saat dekor masih kosong): daftar 60 event terakhir yang
   punya dekor, dengan 3 foto setup, tanggal, tema, dan jumlah barang per area; bisa dicari (klien, acara, tema, barang).
   Dipilih → daftar barang, jumlah, sumber, vendor, alat milik, catatan, dan tema disalin ke form **belum tersimpan**
   (ganti isi yang ada). Harga vendor memakai daftar harga terbaru vendor bila ada; harga hanya terkirim ke peran biaya.
   Isian checklist & foto tidak ikut disalin.

## Berikutnya

- Tenda, panggung, pager: tinggal tambah vendornya di Vendor & Supplier (kategori sewa alat) — daftar harganya terisi
  sendiri saat harga diketik di tab Dekor.
