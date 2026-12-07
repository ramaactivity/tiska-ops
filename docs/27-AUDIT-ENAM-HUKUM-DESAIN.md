# Audit Tiska Ops dengan Enam Hukum Desain (7 Des 2026)

Permintaan Rama: audit seluruh sistem end to end memakai enam hukum desain (`~/.claude/HUKUM-DESAIN.md`,
PROFIL-RAMA §10b): Jakob, Hick, Miller, Postel, Fitts, Peak-End.

**Cara audit.** Kode dibaca per area: kerangka & pengaturan, transaksi, pesanan & operasional, dapur & pembelian,
serta halaman tim & publik (±130 halaman). Temuan berat dicek ulang langsung ke kode dan, kalau perlu, ke DB
produksi (hanya baca). **Belum ada uji visual halaman dalam aplikasi**: membuat akun uji sementara di DB produksi
diblok pengaman otomatis, jadi yang dipotret hanya halaman `/masuk`. Semua soal ukuran/jarak di layar masih
berstatus "perlu cek visual".

Status: ✅ = sudah dicek ulang ke kode/DB · 🔎 = dari baca kode, belum dicek ulang · 👁 = perlu screenshot.

---

## 1. Sepuluh perbaikan paling berdampak (urut prioritas)

| # | Hukum | Masalah | Siapa yang kena | Status |
|---|---|---|---|---|
| 1 | Postel (tegas di fakta) | **Angka desimal dibaca beda-beda.** Resep, bahan, dan cetakan membuang semua titik: takaran "0.5" tersimpan **5**, isi kemasan "33.25" jadi 3325 (`lib/uang.ts:598` lewat `resep/actions.ts:93`, `bahan/actions.ts:41`). Nota, opname, PO, PR, dan stok justru membaca titik sebagai desimal: "1.250" gram jadi 1,25 (5 salinan `Number(t.replace(",", "."))`). HPP bisa salah 10×, stok bisa salah 1000×. | Cost, kepala dapur, Tiya | ✅ kode |
| 2 | Peak-End / Postel | **Tidak ada satu pun halaman galat, 404, atau tanda memuat** (`error.tsx`/`not-found.tsx`/`loading.tsx` = 0 dari ±130 halaman). Server gagal atau link salah memunculkan layar bawaan Next berbahasa Inggris. Pindah halaman di 3G tidak memberi tanda apa pun. Form pesan publik (`pesan/[slug]/form-online.tsx:63`) tanpa try/catch: sinyal putus saat Kirim, isian hilang. | Semua, paling parah tim lapangan & klien | ✅ kode |
| 3 | Peak-End | **Simpan quotation, invoice, atau payment tidak memberi tanda selesai.** Ketiganya redirect ke `?tersimpan=1` (`penawaran/simpan.ts:192`, `tagihan/simpan.ts:213`, `pembayaran/simpan.ts:223`), tapi parameter itu tidak dibaca di mana pun. Tidak ada toast, tidak ada "langkah berikutnya". | Sales, finance, Mas Reza | ✅ kode |
| 4 | Postel | **Catatan internal payment tercetak di kwitansi klien.** Isian "Catatan" (placeholder "Nomor giro, nama pengirim…") menggantikan baris "Untuk pembayaran" di kwitansi (`lib/kwitansi.ts:76`). Di produksi **10 dari 124 payment** punya catatan; kwitansinya perlu dicek satu per satu. | Finance, klien | ✅ kode + DB |
| 5 | Hick / Postel | **Peringatan kuning tidak pernah hilang.** Produksi punya **0 kloter dan 0 kendaraan** (8 event 30 hari terakhir). "Belum ada kloter & tim" muncul di setiap event, termasuk pesanan ambil sendiri (`lib/hitung/operasional.ts:21`, tanpa cek `service_mode`). Progres "Tim ditugaskan/Terkirim" macet, dan "Perlu tindakan" kuning terus, sehingga alarm yang beneran ikut tenggelam. | Mas Reza, owner | ✅ kode + DB |
| 6 | Peak-End / Postel / Fitts-mata | **TV dapur tidak pernah menutup pesanan.** Lewat jam, statusnya tetap "Sedang berjalan" (`lib/dapur-layar.ts:62`). Pesanan selesai ikut berputar, dan tidak ada layar "semua beres hari ini". Teks penting dipotong (`line-clamp`/`truncate` di `layar-tv.tsx:231,376,390,437`, termasuk catatan dapur 5 baris), padahal aturannya tidak boleh terpotong. 69 dari 83 ukuran huruf di bawah target file itu sendiri (5,6vh). | Tim dapur 50+ | ✅ kode, 👁 ukuran |
| 7 | Postel | **Absen kloter tanpa sinyal pura-pura berhasil.** Tombol Hadir langsung berubah, server dipanggil tanpa antrean. Kalau gagal, "✅ Hadir" tetap tampil dan toast-nya "Failed to fetch" (`beranda/absen/[kloter]/absen-kloter.tsx`). Service worker hanya menyimpan `/beranda`. Antrean offline untuk "Siap 👍" sudah ada (`lib/antrian-tim.ts`), tinggal dipakai juga. | Captain di venue/basement | 🔎 |
| 8 | Hick / Miller | **Sidebar admin: 49 menu dalam 13 kelompok, semuanya terbuka.** Empat kelompok cuma berisi 1 menu, Operasional berisi 10. Scrollbar disembunyikan, jadi tidak kelihatan masih ada menu di bawah (`lib/navigasi.ts`, `kerangka-aplikasi.tsx:193,351`). | Mas Reza, owner | ✅ kode |
| 9 | Postel | **Ketikan gaya chat salah dibaca tanpa teguran.** Jumlah tamu "300 pax" atau "±300" tersimpan kosong tanpa galat (`lib/dokumen.ts:266`). Harga "85rb" terbaca Rp85 dan "1,5jt" terbaca Rp1 (`ketikRupiah`, `lib/uang.ts:614`). Dialog cek hanya menegur harga Rp0. | Sales | ✅ kode |
| 10 | Hick / Fitts | **Persetujuan owner tersembunyi.** "Setujui harga ini" ada di dalam kartu Status tab Ringkasan, sementara tombol utama header tetap "Tandai terkirim" walau perlu persetujuan. Kartu KPI "Menunggu owner" tidak bisa diklik (`penawaran/[id]/page.tsx:357`, `aksi-status.tsx:56`, `penawaran/page.tsx:124`). | Owner 55 th | 🔎 |

---

## 2. Temuan per hukum

### Jakob — kebiasaan dari tempat lain & dari aplikasi ini sendiri
- 🔎 **Satu status punya banyak nama dan warna**: tiba = "✅ Sudah sampai" / "Sampai" / "Di lokasi" / "Tiba". "Siap" abu-abu di Operasional berarti *belum mulai*, bertabrakan dengan "✅ Siap angkut". "Batal" berwarna netral. "DP/Terkunci" manual menduplikasi langkah hitungan. Perbaikan: satu peta label+warna di `lib/tim.ts`.
- 🔎 Dua pesan berbeda berjudul sama "JADWAL PERSIAPAN ORDER BESOK" (`lib/brief.ts:234` vs `lib/rencana-masak.ts:96`) dengan rumus jam berbeda. Operasional membaca Event, sementara TV & Jadwal Masak membaca invoice. Perbaikan: Operasional memakai teks Jadwal Masak.
- 🔎 Pola tombol antarhalaman belum seragam: tombol utama pill di resep/menu/paket, kotak di uang-muka/belanja/po/stok. Cara "buat baru" campur: tombol header, form selalu terbuka, atau dialog. Tab pill hanya di detail event; 5 halaman lain memakai tab garis bawah.
- 🔎 Form payment beda sendiri dari builder: judul eyebrow (melanggar ui-lega-bertab), komponen `Bidang` salinan lokal, bilah bawah sempit di tengah.
- 🔎 Kategori bahan berbahasa Inggris ("Groceries", "Spices") di opname, padahal tim biasa pakai bahasa Indonesia.
- 🔎 Label Inggris (Customer/Quotation/Invoice) memang kebiasaan tim, jadi **tidak dipersoalkan**; yang perlu dirapikan hanya ketidakkonsistenannya ("Pengaturan company", "Close" di tombol tutup dialog).

### Hick — pilihan banyak = lambat memutuskan
- ✅ Sidebar 49 menu (lihat #8). Perbaikan: lipat semua kelompok kecuali yang aktif, gabungkan kelompok 1-menu jadi "Lainnya", pindahkan Jadwal Masak/Layar/Kontrol Dapur ke "Dapur & Bahan".
- 🔎 **Builder quotation menampilkan tombol dobel** di layar lebar: 2× Simpan, 2× Pratinjau, 2× Total, 4× urungkan/ulangi (`form-dokumen.tsx:1352-1385`). Langkah 1 dibuka dengan kotak biru "Order ini dari mana?" (opsional, internal) di atas Customer.
- 🔎 Header detail quotation/invoice berisi 7–9 tombol outline berbobot sama. Excel + Dapur cukup masuk menu "Lainnya".
- 🔎 Kirim WA quotation hanya ada di tab cetak, dan di sana tidak ada "Tandai terkirim". Akibatnya quotation tertinggal berstatus Draft dan angka KPI Draft salah.
- 🔎 "Tanya Tiska" berupa tombol indigo penuh di setiap halaman, berebut perhatian dengan aksi utama halaman. Cukup pil outline.
- 🔎 Detail PR: "Catat belanja" (80% kasus) setara dengan "Buat PO", sementara satu-satunya tombol penuh justru "Tandai selesai".
- 🔎 Kartu tugas captain di hari-H: 7 tombol per kartu, padahal MOBILE.md membatasi 2–3. Status berikutnya ber-outline sama dengan Dengarkan/Maps.
- 🔎 Halaman User: matriks hak akses 49 × 7 = 343 centang ditumpuk di bawah daftar user, tombol Simpan di paling bawah. Perbaikan: tab "User | Hak akses", judul per kelompok, bilah simpan menempel.
- 🔎 Detail event: 6 tab + stepper sampai 9 langkah; "Langkah berikutnya" berupa teks, bukan link.
- 🔎 Daftar bahan: cari + 3 tab status + 9 tab kategori + 7 kolom sekaligus.

### Miller — ±4 kelompok, angka dikelompokkan
- 🔎 Builder punya 7 bagian rata tanpa tanda "opsional" (`ket` tidak dirender). Usul: 3 kelompok, yaitu Siapa & kapan · Isi & harga · Penutup.
- 🔎 Nomor HP & rekening dicetak mentah, tidak dikelompokkan jadi 0812-3456-7890. Belum ada `tampilHp()`.
- 🔎 Format rupiah campur: `rupiah()` menulis "Rp 50.000" (berspasi), draf WA menulis "Rp50.000".
- 🔎 Kartu KPI quotation mencampur jumlah dokumen dan rupiah dalam satu baris.
- 🔎 Tanggal tanpa nama hari di chip PR, daftar PO, jatuh tempo supplier, stok, dan pesan pengingat bayar.
- 🔎 Operasional: 4 kartu KPI + strip ringkasan yang mengulang angka yang sama + 4 panel samping; ada 11 label eyebrow di area ini.
- 🔎 TV: strip antrean sampai 8 sel (6 + 2 khusus); ada dua jam, dan jam target tidak berlabel "Siap jam".
- 🔎 Opname: Finance memfinalkan tanpa melihat nilai selisih dalam rupiah, padahal docs/09 §7 memintanya.

### Postel — longgar di bentuk, tegas di fakta
- ✅ Desimal (#1), halaman galat (#2), catatan kwitansi (#4), "300 pax"/"85rb" (#9).
- 🔎 **Delivery Order tanpa kloter mencetak fakta keliru**: "Jam berangkat" diisi jam acara. Pesanan multi-hari hanya mencetak item hari pertama, dan link DO cuma satu.
- 🔎 Salah sandi di `/masuk` ikut menghapus nama user yang sudah diketik (`form-masuk.tsx:31`).
- 🔎 Tanggal kepala Dashboard memakai `format()` tanpa zona WIB (`dasbor/page.tsx:206`). Jam 00.00–06.59 WIB berisiko tampil tanggal kemarin (👁 cek produksi).
- 🔎 Form nota, terima PO, dan editor PR tidak menyimpan draf. Di Android RAM kecil, membuka kamera bisa menutup tab, dan nota 15 baris hilang. Pola draf sudah ada di `cetakan/katalog-cetakan.tsx:71`.
- 🔎 Galat ditelan: daftar bahan opname `.catch(() => {})` → pilihan kosong tanpa keterangan. Terima PO: "abc" → NaN → toast JSON ZodError mentah.
- 🔎 Ada 5 pembuat link wa.me dengan aturan berbeda. `tautanWa("812…")` menghasilkan link tidak sah (`lib/hitung/ikut-menu-pesta.ts:283`), dan form publik menolak "812 3456 7890".
- 🔎 Tombol Maps hilang kalau `maps_url` kosong padahal alamat ada. Fallback: `maps.google.com/?q=alamat`.
- 🔎 `/pesanan` klien menampilkan "Bayar dengan transfer" walau klien memilih bayar saat terima.
- 🔎 Hapus kloter = satu ketukan ikon 32px tanpa konfirmasi atau urungkan, dan semua anggota + pelacakan ikut terhapus.
- 🔎 Opname memanggil `revalidatePath` di setiap baris yang diisi, jadi seluruh daftar dimuat ulang. Berat di 3G.

### Fitts — target besar & dekat
- 🔎 Di HP tidak ada navigasi bawah (MOBILE.md mewajibkan maks. 4 ikon); satu-satunya jalan adalah hamburger kiri atas. Peran captain/driver/field bahkan tidak punya menu sama sekali.
- 🔎 Target kecil tersebar: `size="sm"` (36px) 174× di 71 file, `h-9` 40×, tombol tutup dialog 32–36px (35 dialog), "Kosongkan pencarian" ±18px (20 halaman), hapus foto nota ±18px, chip `kecil` 32px. Perbaikan sekali jalan: `pointer-coarse:min-h-11` di varian button/chip/input dan `max-sm:size-11` di tombol tutup dialog/sheet.
- 🔎 Tim lapangan: "Tandai siap" 36px, tombol +50/+100 progres dapur 36px, tautan "← Jadwal saya" teks kecil. Standar MOBILE ≥48px.
- 🔎 Tombol utama opname ("Ajukan ke Finance") dan terima PO ada di ujung daftar panjang, tidak menempel di bawah. Nota & PO baru sudah punya bilah bawah; tinggal dipakai ulang.
- 🔎 "Notifikasi HP" hanya bisa dicapai lewat laci → kartu pengguna → item ±28px. Usul: kartu ajakan di beranda seperti ajakan PIN.

### Peak-End — puncak & akhir
- ✅ Simpan tanpa tanda selesai (#3). TV tanpa layar selesai (#6).
- 🔎 Setelah "Simpan nota" uang muka tidak tampil sisa saldo dan tidak ada tombol "Catat nota berikutnya". Detail PR menampilkan Dana masuk & Belanja nyata tanpa angka sisa.
- 🔎 Tim lapangan tidak dapat momen "✅ Tugas selesai". Kloter retail ditutup otomatis, tapi driver tidak melihat apa-apa.
- 🔎 Akhir perjalanan klien: belum ada draf WA "pembayaran diterima" atau "pesanan sampai". Foto pengantaran (`delivery_photo`) sudah ada tapi tidak tampil di `/pesanan`. Link galeri kedaluwarsa tanpa tombol WA. "Kirim ke WA" galeri mengirim link polos tanpa sapaan (melanggar aturan "pesan pertama = sapaan"). Layar sukses `/pesan` memakai teks WA "saya mau pesan…" padahal klien sudah pesan.
- 🔎 Dokumen cetak: blok rekening muncul setelah S&K panjang, jadi "cara bayar" bisa terlempar jauh dari TOTAL (👁). Kwitansi pelunasan tidak menyebut LUNAS.
- 🔎 Halaman kosong: dari ±63 keadaan kosong, hanya 2 yang memberi tombol langkah berikutnya.
- 🔎 Sesudah buat PIN, orang kantor dilempar ke `/beranda` lapangan ("Belum ada jadwal"), bukan ke halaman awal perannya.

---

## 3. Yang sudah bagus (jangan dirusak saat memperbaiki)
- **Jakob:** `KepalaHalaman` dipakai 99 dari 110 halaman; cari + pintasan "/" di kanan atas; pola quotation ↔ invoice seragam (kembali kiri atas, nomor + chip, tab Ringkasan/Rincian/Syarat). Teks WA tim meniru persis format Mbak Ari, emoji tim, tanpa harga. Kwitansi meniru buku kwitansi Indonesia.
- **Hick:** Dashboard satu aksi utama + satu angka utama, kuning hanya bila ada jatuh tempo. Kartu Piutang: satu tombol "Kirim pengingat · Rp…". Jadwal Masak: satu tombol utama per kartu.
- **Miller:** form `/pesan` publik dibagi 3 bagian bernomor; tanggal acara di cetakan memakai nama hari; Jumlah × Harga = Total di nota.
- **Postel:** antrean offline + "⏳ menunggu sinyal" untuk Siap 👍; banner data basi di TV setelah 3 menit; username dirapikan; `nomorWa` menerima 0/+62/spasi; `IsianRupiah` titik ribuan tanpa kursor loncat (33 tempat); nol `<select>`/`confirm` bawaan browser; dialog "Cek dulu sebelum disimpan" dengan "Lihat baris".
- **Fitts:** papan PIN 64px, masuk pakai wajah; Siap 👍 `h-14`; tombol Kontrol Dapur 56px; menu sidebar `min-h-11`.
- **Peak-End:** kartu stempel penuh "hadiah siap!" di `/pesanan`; layar konfirmasi pesan publik berisi ringkasan + "Lihat pesanan saya".

---

## 4. Usulan urutan kerja (1–2 paket per sesi)
1. **Paket A — fakta & data (Postel, paling berisiko):** satu `uraikanJumlah` untuk semua angka jumlah (#1); kenali "rb/jt" + tegur harga < Rp1.000 (#9); jumlah tamu ambil digit; pisahkan catatan internal dari "Untuk pembayaran" kwitansi + cek 10 kwitansi lama (#4); tanggal Dashboard WIB; DO jam acara & per hari.
2. **Paket B — jaring pengaman (Postel/Peak-End):** `error.tsx`, `not-found.tsx`, `loading.tsx`; try/catch form publik & masuk wajah; absen masuk antrean offline (#7); draf nota/PO/PR; nama user tidak hilang saat salah sandi.
3. **Paket C — momen selesai (Peak-End):** toast + "langkah berikutnya" setelah simpan (#3); sisa saldo setelah nota; "✅ Tugas selesai" tim; TV menutup pesanan + layar "semua beres" (#6); akhir perjalanan klien (sapaan galeri, foto antar, draf "pembayaran diterima" — tetap lewat persetujuan admin).
4. **Paket D — kurangi pilihan (Hick/Miller):** sidebar dilipat & dirapikan (#8); peringatan kloter hanya H-2 s.d. H-0 & bukan untuk ambil sendiri (#5); tombol dobel builder; owner approval naik ke header (#10); header detail → "Lainnya"; tab User | Hak akses.
5. **Paket E — target sentuh & konsistensi (Fitts/Jakob):** `pointer-coarse` di button/chip/input + tombol tutup dialog; navigasi bawah HP tim; satu peta status; TV tanpa potong teks & huruf ≥ target.

Setiap paket ditutup dengan satu putaran uji browser desktop (±1230px) + HP 390px. Uji itu butuh akun uji sementara
(`scripts/akun-uji.mjs`), dan membuat akun itu perlu izin Rama karena diblok pengaman otomatis.
