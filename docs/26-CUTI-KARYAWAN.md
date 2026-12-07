# 26 — Cuti Karyawan (riset & rancangan, menunggu jawaban Mas Reza)

Permintaan Mas Reza (7 Des 2026, lewat Rama): fitur untuk mengatur, mencatat, dan memantau cuti karyawan. Jatah 12 hari
berkurang otomatis setiap kali cuti dipakai. Karyawan kantor, tim kitchen, dan tim captain dipisah.

Status: **riset & rancangan, belum ada kode**. Aturan perusahaan di bagian 5 perlu dijawab Mas Reza dulu, karena
menentukan cara sistem menghitung.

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
  lewat perjanjian kerja atau peraturan perusahaan. Karena itu bagian 5 perlu dijawab.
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
- Untuk catering, tanggal merah dan musim Lebaran justru sering ramai pesanan. Kemungkinan kantor libur sementara
  kitchen dan captain tetap jalan. Ini salah satu alasan aturan tiap kelompok harus bisa berbeda.

## 3. Yang dipelajari dari aplikasi HR yang umum dipakai (Talenta, Gadjian)

- Jatah dihitung otomatis dari tanggal masuk kerja, sisa terlihat langsung oleh karyawan.
- Aturan bisa diatur: jenis cuti, jumlah jatah, sisa dibawa ke periode berikutnya (contoh umum: maksimal 3 hari,
  berlaku 3 bulan), prorata untuk karyawan baru.
- Cuti setengah hari, alur persetujuan, dan "simulasi" (cek sisa cuti kalau mengambil tanggal tertentu).
- Tukar shift diajukan dan disetujui di aplikasi.

Yang **tidak** kita tiru: absensi sidik jari/GPS, slip gaji, dan BPJS. Itu wilayah lain dan tidak diminta.

## 4. Rancangan fitur

### 4a. Tiga kelompok karyawan, aturan masing-masing

| Kelompok | Isi (usulan, menunggu Mas Reza) | Kenapa dipisah |
|---|---|---|
| **Kantor** | admin, cost/finance, sales, bizdev, gudang | Jam kerja tetap, kemungkinan ikut cuti bersama |
| **Kitchen** | kepala dapur, dapur | Libur bergilir, jumlah koki minimal tiap hari harus terjaga |
| **Captain** | captain, field, driver | Ikut jadwal acara (sering akhir pekan & tanggal merah) |

Owner dan direksi tidak ikut. Tiap kelompok punya setelan sendiri: hari kerja/libur mingguan, ikut cuti bersama atau
tidak, siapa yang menyetujui, dan maksimal berapa orang boleh cuti di hari yang sama.

### 4b. Saldo cuti otomatis
- Tiap karyawan punya kartu saldo: **Jatah 12 · Terpakai · Sisa**, plus tanggal mulai berhak dan kapan jatah diperbarui.
- Saat cuti tahunan **disetujui**, sisa langsung berkurang. Yang dihitung hanya **hari kerja orang itu**: hari libur
  mingguannya dan tanggal merah tidak ikut terpotong. Contoh: koki yang libur tiap Selasa mengajukan Senin–Rabu =
  terpotong 2 hari, bukan 3.
- Cuti dibatalkan → saldo kembali. Setiap perubahan saldo tercatat (siapa, kapan, kenapa), termasuk koreksi manual
  oleh Mas Reza.
- Jenis lain (sakit, izin Pasal 93, melahirkan) tercatat tapi **tidak memotong** jatah. Izin tanpa keterangan
  atau izin tidak dibayar dicatat terpisah supaya Finance tahu.

### 4c. Mencatat & mengajukan
- **Tahap awal: Mas Reza/admin yang mencatat** atas nama karyawan (banyak tim dapur & lapangan belum biasa
  mengisi aplikasi). Satu halaman: pilih orang → jenis → tanggal di kalender → sistem langsung menunjukkan
  "terpotong X hari, sisa jadi Y" sebelum disimpan.
- **Tahap berikutnya: karyawan mengajukan sendiri dari HP** dengan pola halaman tim (`08-TIM-PWA-LAYAR-DAPUR.md`):
  tombol besar, pilih jenis lewat ikon, ketuk tanggal, tanpa mengetik panjang. Penyetuju dapat notifikasi HP, sekali
  ketuk Setujui/Tolak, karyawan dikabari.
- Lampiran surat dokter (foto) untuk sakit.

### 4d. Kalender tim & peringatan bentrok
- Kalender per kelompok: siapa cuti hari apa. Kartu Dashboard **"Hari ini tidak masuk"**.
- Peringatan, **bukan larangan** (keputusan tetap di penyetuju):
  - Captain/field/driver mengajukan cuti di tanggal ia sudah ditugaskan di kloter Event.
  - Jumlah koki yang cuti di satu hari melewati batas, atau tanggalnya jatuh di persiapan acara besar.
  - Tanggal yang ditandai Mas Reza sebagai "sebaiknya tidak cuti" (mis. H-7 Lebaran, puncak musim nikah).
- Karyawan yang sedang cuti diberi tanda saat dipilih di penugasan Event atau pengiriman.

### 4e. Pengingat & rekap
- Notifikasi pagi ke Mas Reza: pengajuan yang menunggu, siapa cuti hari ini & besok.
- Pengingat **sisa cuti akan hangus** (mis. sebulan sebelum periode berganti) ke karyawan dan Mas Reza.
- Rekap per bulan per kelompok + unduhan Excel untuk keperluan gaji. Riwayat per karyawan.
- Saat karyawan dinonaktifkan/resign: tampilkan sisa cuti yang wajib diganti uang.

### 4f. Siapa melihat apa
- Karyawan: hanya saldo & riwayatnya sendiri.
- Kepala dapur / captain: kalender timnya (siapa tidak masuk), **tanpa** alasan sakit atau surat dokter.
- Mas Reza & owner: semuanya.

### 4g. Usulan tambahan: libur pengganti
Tim kitchen dan captain sering bekerja di tanggal merah atau hari liburnya karena ada acara. Usul: catat "kerja di
hari libur" → jadi saldo **libur pengganti** terpisah dari jatah 12 hari, bisa diambil kemudian. Ini kebutuhan nyata
di catering, tapi **tidak diminta**, jadi menunggu Mas Reza mau atau tidak.

## 5. Pertanyaan untuk Mas Reza (menentukan cara hitung)

1. **Pembagian kelompok**: driver dan gudang masuk kelompok mana? Ada yang lain di luar tabel 4a?
2. **Hari kerja & libur mingguan** tiap kelompok: kantor Senin–Jumat atau Senin–Sabtu? Kitchen dan captain libur
   bergilir? Kalau iya, tiap orang punya hari libur tetap atau berubah tiap minggu?
3. **Periode jatah**: diperbarui tiap 1 Januari (semua sama) atau tiap tanggal masuk kerja masing-masing? Karyawan
   yang belum genap 12 bulan: belum dapat, atau prorata?
4. **Sisa cuti akhir periode**: hangus, dibawa ke periode berikutnya (maksimal berapa hari, sampai kapan), atau
   diuangkan?
5. **Cuti bersama**: kantor libur dan memotong jatah? Kitchen dan captain tetap bekerja?
6. **Siapa menyetujui** tiap kelompok? Kitchen lewat Mbak Sarinah dulu baru Mas Reza? Tahap awal cukup Mas Reza/admin
   yang mencatat, atau langsung karyawan mengajukan dari HP?
7. **Aturan pengajuan**: minimal berapa hari sebelumnya? Maksimal berapa orang cuti bersamaan per kelompok? Tanggal
   yang sebaiknya tidak cuti?
8. **Sakit & bolos**: surat dokter wajib mulai hari ke berapa? Tidak masuk tanpa keterangan memotong jatah cuti atau
   memotong gaji? Ada cuti setengah hari?
9. **Data awal**: tanggal masuk kerja tiap karyawan, dan cuti yang sudah dipakai sepanjang 2026 (ada catatan di Excel
   atau buku?).
10. **Libur pengganti** (4g): mau dipakai?

## 6. Urutan pengerjaan setelah dijawab

1. **Tahap 1, bisa langsung dicoba Mas Reza**: data karyawan (kelompok, tanggal masuk, hari libur, saldo awal),
   catat cuti, saldo terpotong otomatis, kalender tim, riwayat, kartu Dashboard.
2. **Tahap 2**: pengajuan dari HP + persetujuan + notifikasi, peringatan bentrok dengan Event & jadwal dapur.
3. **Tahap 3**: cuti bersama otomatis, pengingat sisa hangus, rekap & Excel, libur pengganti (kalau disetujui).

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
