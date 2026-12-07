# 26 — Cuti Karyawan Kantor (sudah dibangun, aturan menunggu konfirmasi Mas Reza)

Permintaan Mas Reza (7 Des 2026, lewat Rama): fitur untuk mengatur, mencatat, dan memantau cuti karyawan. Jatah 12 hari
berkurang otomatis setiap kali cuti dipakai. Karyawan kantor, tim kitchen, dan tim captain dipisah.

Status: **sudah dibangun (D-259, 7 Des 2026)** — lihat bagian 8. Aturan di bagian 6 berjalan dengan usulan bawaan dan bisa
diubah Mas Reza di menu Cuti → tab Setelan tanpa ubah kode. Data asli (NIK, tanggal masuk, dll.) diisi langsung di aplikasi,
bukan lewat Excel (keputusan Rama: supaya tidak kerja dua kali).

**Pembaruan 7 Des 2026 (Rama): fokus karyawan kantor dulu** — lihat bagian 4. Kitchen & captain belum ikut.

---

## 1. Kondisi aplikasi sekarang (dicek 7 Des 2026)

- **26 akun aktif**: owner 2, direksi 1, admin 3, cost 1, gudang 1, kepala dapur 1, dapur 8, captain 3, field
  (anggota lapangan) 3, driver 3. Semuanya tercatat karyawan tetap. DW/freelance tidak punya akun dan **tidak ikut
  fitur cuti** (dibayar per acara, lihat menu Honor & DW).
- Sudah ada kelompok menu **Karyawan** (isinya baru Ulang Tahun, D-109). Fitur cuti masuk ke kelompok ini.
- **Belum ada data tanggal masuk kerja**. Padahal tanggal ini menentukan kapan karyawan berhak cuti (lihat 2a).
  Harus diisi sekali untuk tiap karyawan.
- Belum ada data hari libur mingguan, shift, atau tanggal merah di aplikasi.
- Yang sudah ada dan bisa disambungkan: penugasan tim di Event (captain, field, driver per kloter), jadwal masak &
  persiapan acara besar (dapur), notifikasi HP, cron pagi 06.00 WIB, dan kartu Dashboard.

## 2. Aturan hukum yang jadi patokan minimal

Perusahaan boleh memberi **lebih** dari aturan ini, tidak boleh kurang.

### 2a. Cuti tahunan
- **Paling sedikit 12 hari kerja**, setelah karyawan bekerja **12 bulan terus-menerus** (UU 13/2003 Pasal 79,
  diubah UU 6/2023 Cipta Kerja). Karyawan yang belum genap 12 bulan belum wajib diberi; banyak perusahaan tetap
  memberi jatah prorata (dihitung sebanding masa kerja) sebagai kebijakan.
- Cara pelaksanaannya (periode, boleh dibawa ke tahun depan atau hangus, prosedur pengajuan) **diatur perusahaan**
  lewat perjanjian kerja atau peraturan perusahaan. Karena itu bagian 6 perlu dijawab.
- Pekerja paruh waktu: undang-undang tidak membedakan, jadi besaran jatahnya (penuh atau sebanding hari kerja)
  ditetapkan perusahaan.
- **Cuti panjang** (dulu wajib setelah 6 tahun) sekarang tidak wajib, tergantung kebijakan perusahaan.
- Karyawan berhenti/resign dengan sisa cuti yang belum diambil dan belum hangus: sisa itu **diganti uang**
  (uang penggantian hak, PP 35/2021).

### 2b. Izin yang tetap dibayar dan TIDAK memotong jatah 12 hari
Dari UU Ketenagakerjaan Pasal 93:

| Keperluan | Lama |
|---|---|
| Karyawan menikah | 3 hari |
| Menikahkan anak | 2 hari |
| Mengkhitankan / membaptis anak | 2 hari |
| Istri melahirkan atau keguguran | 2 hari (UU KIA: bisa ditambah 3 hari sesuai kesepakatan) |
| Suami/istri, orang tua/mertua, anak/menantu meninggal | 2 hari |
| Anggota keluarga serumah meninggal | 1 hari |

- **Sakit dengan surat dokter**: tetap dibayar, tidak memotong cuti tahunan.
- **Haid hari 1–2** bila merasakan sakit (Pasal 81), caranya diatur perusahaan.
- **Melahirkan** (UU 4/2024 KIA): paling singkat 3 bulan, bisa sampai 6 bulan bila ada kondisi khusus dengan surat
  dokter. Upah penuh 4 bulan pertama, 75% bulan ke-5 dan ke-6. **Keguguran**: 1,5 bulan.

### 2c. Cuti bersama pemerintah
- Untuk perusahaan swasta **tidak wajib**. Perusahaan memilih: meliburkan karyawan (umumnya memotong jatah cuti
  tahunan) atau tetap bekerja (jatah tidak terpotong).
- Cuti bersama 2027 (SKB 3 Menteri, ditandatangani 15 Sep 2026, 8 tanggal): 5 Feb, 9 Mar, 12 Mar, 15 Mar, 25 Mar,
  18 Mei, 19 Mei, 24 Des. Antarsumber berita ada sedikit perbedaan, jadi tanggalnya dicocokkan ke teks resmi SKB saat
  dimasukkan ke aplikasi.

## 3. Yang dipelajari dari aplikasi HR yang umum dipakai (Talenta, Gadjian)

- Jatah dihitung otomatis dari tanggal masuk kerja, sisa terlihat langsung oleh karyawan.
- Aturan bisa diatur: jenis cuti, jumlah jatah, sisa dibawa ke periode berikutnya (contoh umum: maksimal 3 hari,
  berlaku 3 bulan), prorata untuk karyawan baru.
- Cuti setengah hari, alur persetujuan, dan "simulasi" (cek sisa cuti kalau mengambil tanggal tertentu).
- Tukar shift diajukan dan disetujui di aplikasi.

Yang **tidak** kita tiru: absensi sidik jari/GPS, slip gaji, dan BPJS. Itu wilayah lain dan tidak diminta.

## 3b. Excel "Jatah Cuti TC" buatan Mas Reza (dibedah 7 Des 2026)

Salinan asli: repo arsip `lampiran/excel/Jatah Cuti TC.xlsx`. Isinya masih **templat dengan satu contoh**
(HR001 Budi, divisi HRD, masuk 20 Jan 2026, cuti 24–31 Des 2026 "Pergi keluar negeri"). Aplikasi berangkat dari
struktur ini: istilah dan kolomnya dipakai apa adanya supaya Mas Reza langsung kenal.

**Struktur yang dipertahankan**

| Sheet Excel | Kolom | Di aplikasi |
|---|---|---|
| **Saldo Cuti** (data karyawan & saldo, 26 baris) | NIK · Nama · Divisi · Tgl Masuk · Jatah Cuti Tahunan · Pemakaian Cuti · Cuti terpakai · Sisa Cuti | Tab **Saldo Cuti**: satu baris per karyawan, kolom sama |
| **Keterangan** (catatan cuti, 53 baris) | Tgl Mulai · Tgl Selesai · NIK · Nama (otomatis dari NIK) · Jenis Cuti · Jumlah Hari (otomatis) · Keterangan | Tab **Catatan Cuti**: form isian dengan kolom sama, nama dipilih dari daftar |

Yang langsung dipakai dari Excel: **NIK** (nomor karyawan, belum ada di aplikasi → kolom baru), **Divisi**,
**Tgl Masuk**, **Jatah 12**, dan pola "isi catatan → saldo terhitung sendiri".

**Kelemahan rumus Excel yang diperbaiki di aplikasi** (dicek dari rumusnya, bukan ditebak)

1. **Jumlah hari salah.** Rumusnya `DAYS(Tgl Selesai, Tgl Mulai)`:
   - Cuti **1 hari** (mulai = selesai) terhitung **0 hari**. Cuti 2 hari terhitung 1. Selalu kurang 1.
   - Sabtu, Minggu, dan tanggal merah ikut terhitung. Contoh di Excel 24–31 Des 2026 terhitung **7**, padahal hari kerja
     Senin–Jumat di rentang itu (tanpa Natal 25 Des) hanya **5**: 24, 28, 29, 30, 31.
   - Aplikasi: hitung hari kerja orang itu saja (Senin–Jumat, atau Senin–Rabu untuk Mbak Rakhma), tanpa tanggal merah.
2. **Catatan lama bisa tidak terhitung.** Rumus `SUMIF` di sheet Saldo bergeser satu baris tiap karyawan (baris 4
   membaca Keterangan baris 3–55, baris 10 membaca 9–61, dst.). Karyawan ke-7 tidak menghitung 6 catatan pertama;
   karyawan terakhir tidak menghitung 25 catatan pertama. **Sisa cuti jadi lebih besar dari seharusnya.**
3. **Semua jenis cuti memotong jatah.** `SUMIF` hanya melihat NIK, tidak melihat Jenis Cuti. Sakit atau izin menikah
   ikut mengurangi 12 hari, padahal menurut aturan (bagian 2b) tidak.
4. **Tidak ada pergantian tahun.** Catatan 2027 akan ditumpuk dengan 2026; jatah tidak pernah diperbarui.
5. **Nama bisa tertukar.** `MATCH` tanpa angka 0 di ujung mencari "yang mendekati" dan hanya benar kalau NIK tersusun
   urut. Kalau NIK diisi acak, nama yang muncul bisa milik orang lain.
6. **Tanpa pilihan baku.** Jenis Cuti diketik bebas (tidak ada daftar pilihan), jadi "Cuti Tahunan" vs "cuti tahunan"
   vs "Tahunan" dianggap beda. Kapasitas terbatas 26 karyawan & 53 catatan.
7. **Jatah tetap 12 walau baru masuk.** Budi (masuk 20 Jan 2026) menurut aturan baru berhak cuti setelah 20 Jan 2027.
   Kolom "Cuti terpakai" sama persis dengan "Pemakaian Cuti" (`=G4`), kemungkinan disiapkan untuk saldo awal/koreksi →
   di aplikasi jadi kolom **Penyesuaian** (saldo awal, sisa tahun lalu, koreksi) dengan alasan wajib diisi.

## 4. Ruang lingkup: karyawan kantor dulu (keputusan Rama, 7 Des 2026)

- **Kantor** masuk Senin–Jumat. Ada juga karyawan kantor yang masuknya hanya beberapa hari, misalnya **Mbak Rakhma
  (Ariz Rakhma, freelance) masuk Senin–Rabu**. Jadi hari kerja diatur **per orang**: bawaannya Senin–Jumat, bisa diubah.
- **Kitchen & captain belum ikut.** Libur mereka tidak menentu dan mengikuti orderan: saat sepi diliburkan beberapa
  hari untuk istirahat, saat ramai bisa lebih dari seminggu masuk tanpa libur. Jatah cuti tetap 12 hari tidak cocok
  dengan pola ini. Nanti, kalau dibutuhkan, yang lebih cocok untuk mereka adalah catatan "diliburkan / masuk di hari
  libur" (saldo libur pengganti), dirancang terpisah.
- Akun kantor yang ada sekarang: Mbak Rakhma, Rama, Mas Reza, Tya (cost), Pak Sur (gudang). Owner & direksi tidak ikut.

## 5. Rancangan fitur (kantor)

### 5a. Saldo cuti otomatis
- Tiap karyawan kantor punya kartu: **Jatah · Terpakai · Sisa**, tanggal mulai berhak, dan kapan jatah diperbarui.
- Saat cuti tahunan **disetujui**, sisa langsung berkurang. Yang dihitung hanya **hari kerja orang itu** dan bukan
  tanggal merah. Contoh: Mbak Rakhma mengajukan Senin–Jumat = terpotong 3 hari (Senin–Rabu), bukan 5.
- Cuti dibatalkan → saldo kembali. Setiap perubahan saldo tercatat (siapa, kapan, kenapa), termasuk koreksi manual
  Mas Reza (mis. saldo awal).
- Jenis lain (sakit, izin Pasal 93, melahirkan) tercatat tapi **tidak memotong** jatah. Izin tidak dibayar / tanpa
  keterangan dicatat terpisah supaya Finance tahu.
- Cuti setengah hari (kalau Mas Reza setuju): memotong 0,5.

### 5b. Mengajukan & menyetujui
- Karyawan kantor sudah terbiasa memakai aplikasi, jadi **langsung mengajukan sendiri** (HP atau laptop): pilih jenis →
  pilih tanggal di kalender → sebelum dikirim, sistem menunjukkan "terpotong X hari, sisa jadi Y".
- Penyetuju dapat notifikasi HP, sekali ketuk **Setujui / Tolak** (bisa dengan catatan). Karyawan dikabari.
- Mas Reza juga bisa mencatat atas nama karyawan (mis. sakit mendadak yang dikabari lewat WA).
- Sakit: foto surat dokter bisa dilampirkan.

### 5c. Kalender & peringatan
- Kalender kantor: siapa cuti hari apa. Kartu Dashboard **"Hari ini tidak masuk"**.
- Peringatan, **bukan larangan**: dua orang kantor cuti di hari yang sama, atau tanggal yang ditandai Mas Reza
  "sebaiknya tidak cuti" (mis. H-7 Lebaran, akhir bulan tutup buku).

### 5d. Pengingat & rekap
- Notifikasi ke penyetuju saat ada pengajuan; ringkasan pagi siapa cuti hari ini & besok.
- Pengingat **sisa cuti akan hangus** sebulan sebelum periode berganti.
- Riwayat per karyawan, rekap per bulan + unduhan Excel untuk gaji.
- Karyawan dinonaktifkan/resign: tampilkan sisa cuti yang wajib diganti uang.

### 5e. Siapa melihat apa
- Karyawan: saldo & riwayatnya sendiri, plus kalender kantor (siapa tidak masuk, **tanpa** alasan).
- Mas Reza & owner: semuanya, termasuk alasan dan surat dokter.

## 6. Pertanyaan untuk Mas Reza (dengan usulan bawaan)

Kalau Mas Reza setuju dengan usulannya, cukup jawab "ikut usulan". Semua angka ini nanti jadi setelan yang bisa diubah,
bukan tertanam di aplikasi.

| # | Pertanyaan | Usulan bawaan |
|---|---|---|
| 1 | Siapa saja yang ikut? Pak Sur (gudang) termasuk kantor? Ada karyawan kantor yang belum punya akun? | Mbak Rakhma, Rama, Mas Reza, Tya, Pak Sur |
| 2 | Mbak Rakhma (freelance, Senin–Rabu) dapat cuti? Jatah penuh 12 atau sebanding hari kerja? | Sebanding: 12 × 3/5 = **7 hari** (sama-sama ±2,5 minggu libur dengan karyawan penuh) |
| 3 | Jatah diperbarui tiap 1 Januari atau tiap tanggal masuk kerja? Karyawan yang belum genap 12 bulan? | 1 Januari. Belum genap 12 bulan belum dapat; setelah genap, dapat jatah sebanding sisa bulan tahun itu |
| 4 | Sisa cuti akhir tahun: hangus, dibawa, atau diuangkan? | Dibawa maksimal 3 hari, habis 31 Maret |
| 5 | Cuti bersama: kantor libur dan memotong jatah? **2027 ada 8 tanggal; kalau semua diliburkan & memotong, jatah tinggal 4.** | Ditentukan per tanggal oleh Mas Reza (libur-potong jatah / libur-tidak potong / tetap masuk) |
| 6 | Siapa menyetujui? Cuti Mas Reza sendiri disetujui siapa? | Mas Reza untuk semua; cuti Mas Reza disetujui owner |
| 7 | Minimal mengajukan berapa hari sebelumnya? | 3 hari kerja (sakit & duka dikecualikan), hanya peringatan |
| 8 | Surat dokter wajib mulai hari ke berapa? Tidak masuk tanpa keterangan memotong jatah atau gaji? Ada cuti setengah hari? | Surat dokter mulai hari ke-2; tanpa keterangan dicatat "tidak dibayar" (keputusan potong gaji di Finance); setengah hari boleh |
| 9 | Tanggal masuk kerja, **NIK**, dan divisi tiap orang, plus cuti yang sudah dipakai 2026? (Excel masih berisi contoh Budi) | Mas Reza isi Excel-nya lalu kami impor, atau isi langsung di halaman Cuti |
| 10 | Jenis cuti apa saja yang dipakai di kolom Jenis Cuti? | Cuti Tahunan (potong jatah) · Sakit · Izin khusus (menikah, duka, dll.) · Melahirkan · Izin tidak dibayar. Hanya Cuti Tahunan yang memotong |

## 7. Urutan pengerjaan

1. **Tahap 1, bisa langsung dicoba**: setelan (jatah, periode, sisa dibawa), data karyawan kantor (tanggal masuk, hari
   kerja, saldo awal), ajukan → setujui → saldo terpotong otomatis, kalender, riwayat, notifikasi, kartu Dashboard.
2. **Tahap 2**: tanggal merah & cuti bersama per tanggal, pengingat sisa hangus, rekap & Excel.
3. **Nanti, kalau dibutuhkan**: catatan libur kitchen & captain (diliburkan / masuk di hari libur), dirancang terpisah.

## 8. Yang sudah dibangun (D-259, 7 Des 2026)

**Data karyawan lengkap — menu Tim → klik nama orang (`/tim/[id]`)**
- Identitas: nama panggilan, NIK karyawan, No. KTP (16 angka), tanggal lahir (tersambung ke menu Ulang Tahun).
- Pekerjaan & cuti: jabatan, status kerja (tetap/freelance, sama dengan tarif Honor & DW), tanggal masuk, hari kerja per orang,
  centang "Ikut jatah cuti tahunan", jatah pribadi (kosong = jatah bawaan; ada usulan sebanding untuk yang hari kerjanya lebih sedikit).
- Kontak (HP, alamat, kontak darurat) dan rekening (bank, nomor, atas nama) + catatan. KTP & rekening hanya terlihat oleh pemegang menu Tim.
- Tab Cuti (saldo, catat cuti, riwayat, penyesuaian saldo) dan tab Tugas event (30 hari terakhir + mendatang).
- Kartu di halaman Tim: masa kerja, chip "cuti hari ini", jabatan; "n data kurang" sampai datanya lengkap.

**Menu Cuti (`/cuti`, pemegang menu Cuti)** — tab Perlu disetujui · Saldo · Kalender · Catatan · Setelan.
- Setujui satu ketukan; Tolak dengan alasan. Tidak bisa menyetujui cuti sendiri.
- "Catat cuti" oleh pengelola untuk orang lain langsung disetujui (untuk cuti yang dilaporkan lewat WA).
- Setelan: jatah bawaan, sisa yang dibawa + batas hangus, minimal pengajuan (peringatan saja), tanggal merah & cuti bersama 2026–2027
  (dari SKB resmi), dan pilihan per tanggal cuti bersama: potong jatah / tidak memotong / belum ditentukan.

**Cuti saya (`/cuti-saya`, menu akun di pojok kiri bawah)** — sisa cuti besar, ajukan cuti dengan pratinjau "hari terpotong, sisa
sekarang → sesudah", riwayat, batalkan selama belum mulai.

**Notifikasi HP**: pengajuan baru → penyetuju; diputuskan → pemohon; dicatatkan pengelola → orangnya; tiap pagi pengingat yang masih
menunggu; 14 hari sebelum sisa bawaan hangus dan tiap 1 Desember → pengingat sisa ke orangnya. Banner di Dashboard: siapa yang tidak masuk
hari ini/besok + jumlah yang menunggu.

**Cara hitung** (`web/lib/hitung/cuti.ts`, 17 tes): hanya hari kerja orang itu, tanpa tanggal merah; setengah hari 0,5; hanya Cuti Tahunan
memotong jatah; berhak setelah genap 12 bulan, tahun pertama sebanding sisa bulan. Saldo dihitung berantai mulai tahun pertama yang punya
catatan — tahun sebelum aplikasi dipakai **tidak** dianggap utuh, jadi sisa/pemakaian sebelum aplikasi dimasukkan lewat **Penyesuaian saldo**.

**Sudah diaktifkan**: Mas Reza, Mbak Rakhma (hari kerja Senin–Rabu), Rama, Tya. **Belum**: Pak Sur (gudang) — tunggu keputusan Mas Reza
(tinggal centang di profilnya).

**Menunggu Mas Reza** (aplikasi sudah jalan dengan usulan bawaan): jatah Mbak Rakhma (sekarang 12; usulan sebanding 7), cuti bersama
2026–2027 potong jatah atau tidak (sekarang "belum ditentukan" = libur tanpa memotong), siapa penyetuju (sekarang semua akun Admin & Owner.
Hak akses diatur per peran dan admin selalu lolos, jadi "hanya Mas Reza" butuh perubahan kode: penyetuju khusus per orang), isi data diri tiap orang + cuti yang sudah terpakai 2026 (lewat Penyesuaian saldo).

**Belum dibangun (tahap berikutnya)**: unduh rekap Excel, lampiran surat dokter, rekening otomatis di Honor & DW, catatan libur kitchen & captain.

## Sumber
- Cuti tahunan: [Hukumonline — kapan pekerja bisa menikmati hak cuti tahunan](https://www.hukumonline.com/klinik/a/kapan-pekerja-bisa-menikmati-hak-cuti-tahunan--lt4f1e22e54ef9d/),
  [Katadata — aturan cuti setelah putusan MK](https://katadata.co.id/amp/berita/nasional/67296d993f0f0/aturan-cuti-karyawan-terbaru-usai-putusan-uu-ciptaker-mk-akomodir-cuti-panjang/),
  [Hukumonline — cuti khusus](https://www.hukumonline.com/berita/a/mengenal-cuti-khusus-dalam-uu-ketenagakerjaan-lt66edb313e75c9/?page=all),
  [Hukumonline — cuti sakit & cuti tahunan](https://www.hukumonline.com/klinik/a/apakah-cuti-sakit-mengurangi-cuti-tahunan-lt679bc0e6340a2)
- UU KIA: [Katadata](https://katadata.co.id/amp/berita/nasional/665fc28ec77fe/6-aturan-cuti-melahirkan-berdasar-uu-kia-suami-dapat-tambahan-libur),
  [Gadjian](https://www.gadjian.com/blog/2024/06/11/aturan-cuti-melahirkan-terbaru-karyawan-uu-kia/)
- Cuti bersama 2027: [Kompas](https://cahaya.kompas.com/aktual/26J30084847090/skb-3-menteri-tetapkan-17-hari-libur-nasional-dan-cuti-bersama-2027-ini-daftarnya),
  [Liputan6](https://www.liputan6.com/hot/read/8348435/skb-3-menteri-cuti-bersama-2027-ini-daftar-lengkap-tanggal-merah-dan-libur-nasional),
  [detik](https://www.detik.com/jogja/berita/d-8663540/daftar-libur-nasional-cuti-bersama-di-skb-3-menteri-2027-lebaran-berapa-hari)
- Aplikasi pembanding: [Talenta — cuti](https://www.talenta.co/fitur/attendance-management/aplikasi-sistem-informasi-cuti-pegawai/),
  [Gadjian — cuti, izin, sakit](https://gadjian.com/features/aplikasi-cuti-izin-sakit),
  [FAQ cuti Gadjian](https://intercom.help/GadjianHQ/id/articles/12728078-faq-cuti-di-gadjian)
