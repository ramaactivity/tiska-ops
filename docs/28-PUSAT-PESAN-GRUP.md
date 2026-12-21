# 28 — Pusat Pesan Grup WA (konsep)

Status: **M1–M4 jalan** (21 Des 2026, D-268–D-270, D-272): menu **Pesan Grup** (`/pesan-grup`) + template yang bisa dibuat,
disimpan, dan diubah + **Buku Orang** (`/pesan-grup/orang`), panel Tim dengan cek bentrok & simpan ke event + **Riwayat** (`/pesan-grup/riwayat`), tanda "sudah dikabari", pesan UPDATE otomatis, draf lintas perangkat + **PO to Kitchen**: catatan dapur dari Pesan Grup, PO gabungan per tanggal, tanda REVISI. M5 belum. Kelanjutan `docs/07`
(format brief) dan `docs/25` (pola pesan Mbak Ari).

## 1. Kenapa

Permintaan atasan lewat Rama (21 Des 2026): bikin pengumuman, penugasan, penjadwalan, dan kabar order ke grup WA
masih diketik manual dan makan waktu. Fitur kirim WA yang ada sekarang hanya muncul **di dalam** invoice / event /
jadwal masak, jadi harus mencari ordernya dulu. Atasan mau **satu menu khusus** untuk menyusun pesan grup: bisa dari
order tertentu atau tanpa order, ada template yang gampang diubah, nama tinggal dipilih (atau diketik dan disimpan),
tetap ada emoji, enak di laptop dan HP, bisa disalin atau langsung dikirim. PO to Kitchen ikut di-upgrade.

## 2. Yang sudah ada (dipakai ulang, bukan dibuat ulang)

| Sudah ada | Tempatnya sekarang | Dipakai di Pusat Pesan |
|---|---|---|
| Teks 🛎️ Konfirmasi New Order (format admin Okt 2026, dites persis) | Detail event → Brief grup | Template "Konfirmasi Order" |
| Teks ‼️ UPDATE ke-n (perubahan saja) | Detail event | Template "Update Order" |
| ⚙️ Jadwal Loading Set-up / Service per kloter + tim + perlengkapan | Detail event → Tim & kendaraan | Template "Jadwal Loading & Service" |
| 🚚 Delivery order + driver | Pengiriman → Tugaskan driver | Template "Delivery / Driver" |
| JADWAL PERSIAPAN ORDER BESOK (gabungan, Sesi Masak) | Operasional + Jadwal Masak | Template "Jadwal Persiapan" |
| Penugasan tim per kloter (akun **atau** nama ketik bebas), kendaraan, peran | Event → Tim & kendaraan | Pemilih nama + simpan balik ke event |
| PO to Kitchen (lembar tanpa harga) + tombol JPG/PNG + Kirim ke WA (berkas) | Halaman cetak invoice/penawaran | Lampiran otomatis Konfirmasi Order |
| Tombol Kirim WA yang ingat "Aplikasi / WhatsApp Web" per laptop | `components/kirim-wa.tsx` | Tombol kirim di Pusat Pesan |

Jadi kerja besarnya bukan bikin format baru, tapi **mengumpulkan semua jadi satu tempat** + menambah jenis pesan
yang belum ada (pengumuman, meeting, penugasan, belanja, test food).

## 3. Jenis pesan yang ditemukan di grup (screenshot 15–21 Des 2026)

| Pesan | Contoh di grup | Sudah ada? |
|---|---|---|
| 🛎️ KONFIRMASI NEW ORDER (+ gambar PO to Kitchen) | Ibu Yanne-Bima Arya, Ibu Beby Silvia (Tumpeng + isi kartu ucapan), Santunan Anak Yatim | ✅ (belum: **Pinjem Alat**, **Isi Kartu Ucapan**, catatan miring 👉🏻 "Pake mika bening sekat 4") |
| ‼️ "Dadakan sore ini" (penanda mendesak di atas pesan) | Ibu Yanne Meeting 19 Des | ❌ tinggal jadi pilihan label |
| JADWAL PERSIAPAN ORDER BESOK + Sesi Masak-1/-2 + daftar box per order | 19 & 20 Des | ✅ |
| ⚙️ JADWAL LOADING SET-UP & SERVICE @tempat, KLOTER, Tim, Catatan Perlengkapan Alat | Bima Arya Residence, Executive Center, PORCHE Central | ✅ (belum: tim per kloter berisi nama non-akun yang tersimpan) |
| ⚙️ JADWAL SERVICE [Event …] + Tim Servis | RAKERCAB X IWAPI | ✅ |
| 🚚 Delivery order + driver + jam | Ibu Elly (Snack Tampah): Pak Mul 08.00 | ✅ |
| 📌 JADWAL MEETING INTERNAL (tanggal, jam, tempat, peserta, agenda) | Koordinasi Pre-Event Wedding Denise & Faisal | ❌ |
| 🍱 FINAL TEST FOOD / Food Tasting (tanggal, jam, jumlah, tempat, daftar menu per kelompok) | Wedding 10 Jan 2027 @Outentika | ❌ |
| 📣 Persiapan H-n / target harian / tugas Bapak-bapak & Ibu-ibu | UNPAK (docs/25 #5) | ❌ |
| 🛒 Siapa beli apa | (permintaan atasan) | ❌ |

Pola: satu acara = 4–6 pesan, sering diedit larut malam, dan pesan jadwal **membalas** pesan konfirmasinya.

## 4. Konsepnya dalam satu kalimat

Menu baru **"Pesan Grup"** di sidebar: pilih *mau ngabarin apa* → (opsional) pilih *order/event-nya* → kolom terisi
sendiri dari data → ubah seperlunya dengan pemilih nama, jam, dan emoji → lihat pratinjau persis seperti di WhatsApp →
**Salin** atau **Kirim ke grup**. Semua pesan tersimpan, bisa dikirim ulang atau dijadikan UPDATE.

## 5. Alur layar

### Langkah 1 — Mau ngabarin apa? (satu ketukan)

Kartu besar berikon, urut dari yang paling sering dipakai (Hukum Hick: satu rekomendasi menonjol, sisanya rapi):

```
┌──────────────────────────────────────────────────────────────┐
│ Pesan Grup                                   [ Riwayat ]      │
│                                                              │
│ Order besok: 4  ·  2 belum dikabari ke grup  [ Kabari semua ]│  ← saran cerdas
│                                                              │
│ ORDER & JADWAL                                               │
│ [🛎️ Konfirmasi order] [📌 Jadwal persiapan] [⚙️ Loading &    │
│  service] [🚚 Delivery / driver] [‼️ Update order]           │
│                                                              │
│ TIM & KANTOR                                                 │
│ [👉🏻 Penugasan] [🛒 Belanja] [📣 Pengumuman / meeting]        │
│ [🍱 Test food] [✍️ Pesan bebas] [⭐ Template saya…]           │
└──────────────────────────────────────────────────────────────┘
```

Tiap template sudah tahu grup tujuannya (Konfirmasi → Captain + Kitchen, Jadwal persiapan → Kitchen, Loading →
Captain), bisa diganti.

### Langkah 2 — Dari order mana? (boleh dilewati)

- Chip tanggal: **Hari ini · Besok · Minggu ini · Pilih tanggal**, lalu daftar order/event (nama pemesan, acara,
  jam, jumlah). Kotak cari untuk nama.
- Jadwal persiapan & pengumuman boleh pilih **beberapa order** sekaligus (gabungan, seperti "Ibu Yanne · Ibu Maera ·
  Ibu Adel · Test Food").
- **"Tanpa order"** selalu ada → kolom kosong, isi sendiri (meeting, belanja, pengumuman).
- Order yang hanya ada di WA dan belum masuk aplikasi: tombol "Order belum ada di aplikasi?" → buka form invoice
  (supaya dapur, TV, dan laporan ikut tahu — docs/25 #5).

### Langkah 3 — Susun pesan (dua kolom di laptop, dua tab di HP)

```
Laptop                                         
┌───────────────── ISI ─────────────────┬──────── PRATINJAU WA ────────┐
│ Label atas: [‼️ Dadakan sore ini ▾]    │ ‼️ *Dadakan sore ini*         │
│                                       │                              │
│ ⚙️ Judul  JADWAL LOADING SET-UP &     │ ⚙️ *JADWAL LOADING SET-UP &   │
│          SERVICE @Bima Arya Residence │ SERVICE @Bima Arya Residence* │
│ 📆 Tanggal [Sabtu, 19 Des 2026]       │ 📆 *Sabtu, 19 Des 2026*       │
│                                       │ ⏰ *[KLOTER-1]: 15.00 WIB …*  │
│ KLOTER-1  ⏰ [15.00] brkt dr Julang    │ 💁🏻‍♂️ *Tim:*                   │
│  Tim: (Pak Agil ×)(Pak Mul ×)         │ 1. Pak Agil                  │
│       (Asep · PIC ×)(Pak Sukir ×)     │ 2. Pak Mul                   │
│       [+ pilih / ketik nama]          │ 3. Asep (PIC)                │
│  ⚠ Pak Sukir juga di PORCHE 09.00     │ …                            │
│                                       │                              │
│ 📌 Catatan perlengkapan alat           │                              │
│  1. Serelli & Es Dawet Botol …  [⋮]   │                              │
│  [+ baris]                            │                              │
│ [+ Tambah blok ▾]                     │ [ Ubah teks langsung ]        │
├───────────────────────────────────────┴──────────────────────────────┤
│ [ Salin ]   [ Kirim ke WhatsApp ▾ ]        ☐ Simpan penugasan ke event │
└──────────────────────────────────────────────────────────────────────┘
```

**Isi = susunan blok.** Tiap template hanyalah susunan blok bawaan; blok bisa diubah, dihapus, digeser, atau
ditambah lewat "+ Tambah blok":

| Blok | Contoh hasil di WA |
|---|---|
| Label atas | ‼️ *Dadakan sore ini* |
| Judul (emoji + teks tebal) | ⚙️ *JADWAL SERVICE [Event RAKERCAB X IWAPI 2026]* |
| Info berlabel | *Nama Pemesan:* Ibu Yanne · *PIC:* Ibu Tinne · *HP:* 0877-… |
| Tanggal (1 atau banyak) | 📆 *Senin, 21 Des 2026* |
| Jam / jadwal (baris ⏰ terurut) | ⏰ *04.00-06.00:* Estafet masak + matang 100 Bakpao |
| Kloter | ⏰ *[KLOTER-2] 13.30 WIB berangkat dr Julang:* Ari & Farrel 👉🏻 Delivery Lauk |
| Orang (bernomor + peran) | 1. Pak Asep (PIC) |
| Daftar bernomor | Agenda, menu, catatan perlengkapan, tugas |
| Item order | 🍱 *LUNCH BOX 20x20 [Nasi Rendang] = 200 box* + isi bernomor + 👉🏻 _catatan_ |
| Pinjam alat | 🪺 *Pinjem Alat: Sangkar Burung = 2 set* |
| Kartu ucapan | 🏷️ *Isi Kartu Ucapan:* … |
| Tugas (siapa → apa → kapan) | 👉🏻 *Pak Mul:* beli es batu 10 bal di Pasar Bogor, sebelum 05.00 |
| Garis pemisah | ———————————— |
| Catatan bebas | teks apa saja |

**Pemilih nama (Buku Orang).** Satu kolom chip: ketik 2 huruf → muncul staf ber-akun + nama yang pernah disimpan
(DW, freelance, driver, vendor), lengkap dengan sapaan ("Pak Agil", "Mbak Rakhma") dan peran yang biasa dipegang.
Nama baru cukup diketik → tombol **"Simpan 'Asep' ke Buku Orang"**. Peran tinggal ketuk: PIC · Captain · Driver ·
Masak · Steward · Belanja · Delivery Lauk · DW. Peringatan **bentrok** muncul kalau orang yang sama sudah ditugaskan
di acara lain pada jam berdekatan (data penugasan yang sudah ada).

**Jam** pakai pemilih jam yang sudah ada (tanpa ketik titik/titik dua), plus tombol cepat "+30 mnt" untuk baris
berikutnya. Baris ⏰ otomatis terurut.

**Emoji.** Pratinjau menampilkan emoji asli. Di atas kolom teks ada **palet emoji Tiska** — emoji yang memang dipakai
di grup (⏰ 📆 🛎️ 🍱 🥐 🍲 👉🏻 ‼️ 📌 ⚙️ 🚚 💁🏻‍♂️ 👩🏻‍🍳 👨🏼‍🍳 🌻 🧺 📍 🎄 ❤️), sekali ketuk masuk. Emoji lain tetap
bisa dari keyboard HP, atau di laptop Mac `Ctrl+Cmd+Spasi` / Windows `Win+.`. Ada juga tombol **B** (tebal `*…*`) dan
*I* (miring `_…_`) supaya tidak perlu hafal tanda bintang.

**Ubah teks langsung.** Untuk sentuhan terakhir ("Mbaa… nitiiip dimasak gurih yaa 😉"), pratinjau bisa diedit
langsung. Kalau sesudah itu kolom di kiri diubah lagi, aplikasi bertanya dulu supaya editan manual tidak hilang.

### Langkah 4 — Kirim

| Di mana | Tombol | Yang terjadi |
|---|---|---|
| Semua | **Salin** | Teks tersalin → tempel di grup (selalu jalan, cadangan semua cara) |
| HP | **Kirim ke WhatsApp** | Lembar bagikan HP → WhatsApp → pilih grup → kirim. Kalau ada lampiran (PO to Kitchen), teks + gambar ikut sekaligus |
| Laptop (WhatsApp aplikasi / Web) | **Kirim ke WhatsApp** | WhatsApp terbuka dengan teks sudah terisi → pilih grup → Enter. Lampiran gambar diseret dari kartu (cara yang sudah ada) |
| Nanti (Fase 2) | **Kirim otomatis** | Langsung masuk grup tanpa membuka WhatsApp (lihat §8) |

Setelah dikirim/disalin, pesan masuk **Riwayat** (siapa, kapan, ke grup mana, untuk order apa).

### Langkah 5 — Riwayat, UPDATE, dan template sendiri

- **Riwayat** per hari dan per order: "Ibu Yanne — Konfirmasi ✓ · Jadwal persiapan ✓ · Loading ✓ · Delivery belum".
  Inilah yang menjalankan saran di Langkah 1 ("2 order besok belum dikabari").
- **Jadikan UPDATE**: buka pesan lama → ubah → aplikasi membuat "‼️ *UPDATE ke-2*" berisi baris yang berubah saja
  (atau kirim versi penuh, pilihan).
- **Kirim ulang / duplikat**: untuk pesan rutin ("Kajian Rutin Senin").
- **Template saya**: pesan apa pun bisa disimpan jadi template ("Meeting Internal TC") untuk dipakai siapa saja.
- **Draf tersimpan otomatis**: tutup laptop larut malam, besok pagi lanjut dari HP.

## 6. Upgrade PO to Kitchen

PO to Kitchen sekarang: lembar cetak per invoice (menu + jumlah + catatan dapur, tanpa harga), difoto jadi gambar,
dikirim bareng teks Konfirmasi. Upgrade-nya:

1. **Menempel otomatis ke Konfirmasi Order.** Pilih order → template Konfirmasi → kartu "📎 PO to Kitchen (gambar)"
   sudah tercentang. Di HP teks + gambar terkirim sekali jalan; tidak perlu buka halaman cetak lagi.
2. **Isinya sama dengan pesannya** (satu sumber): catatan per item ("Pake mika bening sekat 4", "dr MEY Bakery"),
   **Pinjem alat**, **Isi kartu ucapan**, label **‼️ Dadakan**, dan jam berangkat/tiba ikut tercetak di lembar —
   diisi sekali di Pusat Pesan, muncul di teks, gambar PO, dan TV dapur.
3. **PO to Kitchen gabungan per tanggal**: satu lembar/gambar "PO TO KITCHEN — Minggu, 20 Des 2026" berisi semua
   order hari itu (blok per pemesan + total masak bersama per menu, mis. "Bakpao = 125"). Pas untuk dikirim bareng
   Jadwal Persiapan Order Besok.
4. **Tanda REVISI**: kalau order berubah setelah PO dikirim, PO baru bertulisan "REVISI ke-n" dan baris yang berubah
   disorot, sejalan dengan pesan ‼️ UPDATE.
5. **Ukuran gambar pas untuk HP** (lebar A4 tetap, D-112) dan tulisan menu lebih besar supaya terbaca tanpa zoom di
   grup.

Aturan tetap: **tidak ada angka uang** di PO to Kitchen maupun pesan grup (disaring di server).

## 7. Pintar tapi tidak ribet

- Data diambil dari order, tim, kendaraan, peralatan event, dan jadwal masak yang sudah ada → yang diketik hanya
  yang belum ada di sistem.
- Penugasan yang dibuat di pesan bisa **disimpan balik ke event** (centang "Simpan penugasan ke event") → otomatis
  dipakai Honor & DW, cek bentrok, halaman Tim di HP kru, dan TV dapur. Jadi WA keluar *dari* aplikasi, bukan
  sebaliknya.
- "BESOK" / "HARI INI" + nama hari ditulis sendiri sesuai tanggal.
- Format pesan memakai fungsi yang sudah dites (lib/brief.ts, lib/rencana-masak.ts) → hasilnya sama persis dengan
  kebiasaan grup, tim tidak perlu adaptasi.

## 8. Batas yang perlu diketahui (jujur)

1. **"Langsung masuk grup tanpa pilih grup" butuh bot WhatsApp.** Tanpa bot, jalurnya 2 ketukan: tombol Kirim →
   pilih grup → kirim. Ini gratis dan bisa dipakai semua orang langsung.
2. **Mention beneran (nama biru + notifikasi ke orangnya) tidak bisa lewat salin/tempel.** Teks "@Pak Agil" hasil
   tempel hanya tulisan biasa. Mention beneran hanya bisa lewat bot (Fase 2) dan butuh nomor HP orangnya tersimpan
   di Buku Orang.
3. **Balas (reply) ke pesan tertentu** di grup tidak bisa dari luar WhatsApp. Gantinya, pesan diberi baris rujukan
   ("↩️ lanjutan Konfirmasi Order Ibu Yanne"), atau setelah tombol Salin atasan menekan Balas di pesan lama lalu
   menempel.
4. Di iPhone, membagikan teks + gambar sekaligus kadang hanya mengirim gambarnya. Kalau terjadi: aplikasi mengirim
   gambar dulu, teks disalin otomatis, tinggal tempel.
5. Perilaku tombol "Kirim ke WhatsApp" di laptop atasan (aplikasi WhatsApp vs WhatsApp Web) wajib diuji di laptop
   beliau sendiri sebelum dikenalkan.

### Fase 2 — Kirim otomatis ke grup (perlu keputusan)

| Pilihan | Biaya | Catatan |
|---|---|---|
| **A. Bot WA sendiri di VPS hermes** (perangkat tertaut, Baileys — rencana D-009) | Gratis (VPS sudah ada) | Butuh satu nomor (disarankan **nomor kedua** "Tiska Ops" yang dimasukkan ke grup; pakai nomor Admin juga bisa). Jalur tidak resmi: risiko blokir ada tapi kecil untuk volume grup internal. Bisa mention beneran |
| B. Layanan gateway pihak ketiga | ± Rp 50–200 rb/bulan | Sama-sama jalur tidak resmi di belakangnya; tambah biaya bulanan |
| C. API resmi WhatsApp (Meta) | Berbayar, proses verifikasi | Kirim ke grup sangat terbatas di API resmi — belum cocok |

Rekomendasi: **Fase 1 dulu** (gratis, langsung kepakai), lalu putuskan Fase 2 setelah atasan terbiasa — kalau mau,
pilihan A.

## 9. Data yang ditambah (semua aditif, tidak mengubah data lama)

- `team_contacts` (Buku Orang): nama, sapaan, HP (opsional), peran yang biasa dipegang, terhubung ke akun bila ada,
  aktif/tidak.
- `group_messages` (Riwayat): jenis template, order/event (boleh kosong), isi blok (JSON), teks akhir, grup tujuan,
  cara kirim, pengirim, waktu, rujukan ke pesan sebelumnya (untuk UPDATE ke-n).
- `message_templates` (Template saya): nama, emoji, susunan blok, grup tujuan bawaan.
- Daftar grup tujuan (NEW Tim Captain TISKA, NEW Tim Kitchen TISKA, …) di pengaturan.

## 10. Siapa yang boleh pakai

Usulan: Owner, Admin, Kepala dapur, Sales (pemegang order). Tim lapangan tidak membuka halaman ini — mereka
menerima pesannya di grup (dan tugasnya di halaman Tim HP). Hak akses mengikuti sistem izin yang sudah ada.

## 11. Urutan kerja (1–2 milestone per sesi)

| M | Isi | Hasil yang bisa dicoba |
|---|---|---|
| **M1 ✅** | Menu **Pesan Grup** + template dari order (Konfirmasi + PO to Kitchen terlampir, Jadwal persiapan, Loading & service, Delivery, Update) + kerangka Penugasan, Belanja, Pengumuman/Meeting, Test Food + Pesan bebas + pratinjau WA + palet emoji + Salin / Kirim (HP & laptop) + **Template saya**: buat, simpan, ubah, sembunyikan; template bawaan juga bisa diubah dan dikembalikan | Atasan bisa mengabari order besok dari satu menu |
| **M2 ✅** | Buku Orang + pemilih nama + cek bentrok + potongan Pinjem alat & Kartu ucapan + simpan penugasan ke event | Semua pesan di screenshot bisa dibuat tanpa mengetik ulang |
| **M3 ✅** | Riwayat + saran "belum dikabari" + Jadikan UPDATE + draf otomatis | Tidak ada order yang lupa dikabari |
| **M4 ✅** | Upgrade PO to Kitchen: isi ikut pesan, gabungan per tanggal, tanda REVISI | Satu sumber untuk teks, gambar PO, dan TV dapur |
| M5 (opsional) | Bot kirim otomatis + mention beneran | Perlu keputusan §8 |

## 12. Pertanyaan untuk Rama / atasan

1. Siapa saja yang akan memakai menu ini selain atasan (Admin/Mbak Rakhma, kepala dapur, sales)?
2. Grup tujuan selain "NEW Tim Captain TISKA" dan "NEW Tim Kitchen TISKA"? (mis. grup driver, grup belanja)
3. Fase 2 nanti: pesan otomatis lebih baik terkirim atas nama nomor Admin Tiska, atau nomor khusus "Tiska Ops"?

## 13. Cara kerja M1 (yang sudah dibangun)

- **Template = teks + `{variabel}`.** Ketuk chip variabel untuk menyisipkan, mis. `{pemesan}`, `{tanggal}`, `{menu}`, `{tim}`.
  Variabel blok (`{konfirmasi}`, `{jadwal_tim}`, `{delivery}`, `{update}`, `{jadwal_masak}`) memakai pembuat brief yang
  sama dengan halaman event & jadwal masak (`lib/brief.ts`, `lib/brief-event.ts`, `lib/rencana-masak.ts`), jadi isinya
  selalu sama dengan yang sudah dipakai tim. Tanpa harga.
- **Template bawaan** tetap di kode (`lib/pesan-grup.ts`). Mengubahnya menyimpan baris pengganti di `message_templates`
  (`template_key`); "Kembalikan ke bawaan" menghapus baris itu. Template bawaan hanya bisa disembunyikan, tidak dihapus.
- **Tanggal** bawaan = besok (WIB). Order yang muncul: event tidak batal yang tanggal pertama / tanggal sesi / tanggal
  kloternya jatuh di tanggal itu.
- **PO to Kitchen terlampir** (template yang memuat `{konfirmasi}`): halaman cetak PO dimuat di iframe tersembunyi
  (`?_mesin=1`) lalu dipotret jadi PNG lewat `window.tiskaGambarLembar` (dipasang oleh `TombolKirimWa`).
- **Kirim**: HP → lembar bagi (teks + gambar PO) lalu pilih grup. Laptop → WhatsApp aplikasi (`whatsapp://`) atau WA Web
  dengan teks terisi; gambar PO masuk papan klip, tempel (Ctrl/⌘+V) setelah pesan terkirim. Pilihan aplikasi/web
  diingat (`cara-wa`, sama dengan tombol WA lain).
- Yang boleh pakai: sales, finance, bizdev, kepala dapur (+ admin/owner). Bisa diatur di Peran & akses.

## 14. Cara kerja M2 (Buku Orang & panel Tim)

- **Buku Orang** (`team_contacts`, menu Pesan Grup → tombol Buku Orang): orang tanpa akun (DW, freelance, driver luar,
  vendor) + **nama panggilan grup** untuk staf ber-akun ("Pak Agil"). Nama panggilan dipakai di semua teks WA (brief
  Loading & Service, Delivery, `{tim}`) dan tab Tim event. Hapus = disembunyikan (riwayat penugasan tetap); staf →
  kembali ke nama akun.
- **Pemilih nama**: ketik 1–2 huruf → staf + Buku Orang; nama baru langsung dipakai, toast menawarkan "Simpan ke Buku
  Orang". Tombol **Nama** di bilah alat menyisipkan nama di posisi kursor (untuk sebut/ingatkan orang di pesan apa pun).
- **Panel Tim** muncul di template yang memuat `{tim}` (Penugasan, Belanja, Pengumuman/meeting → peserta): orang +
  peran (opsional) + tugas + kendaraan bila driver. Format baris sama dengan brief: `1. Pak Mul (Avanza) 👉🏻 tugas`.
  `{tim}` tidak butuh order.
- **Cek bentrok**: orang yang sama (akun yang sama / nama tanpa akun yang sama) sudah ada di kloter acara lain pada
  tanggal itu → peringatan kuning (tidak memblokir).
- **Simpan ke tim event** (bila order dipilih & peran boleh mengubah event): masuk kloter yang ada (pilih bila lebih dari
  satu) atau kloter baru dengan jam berangkat; orang yang sudah ada tidak dobel; peran kosong = Crew; staf ber-akun
  dapat notifikasi seperti biasa. Hasilnya langsung mengisi template Loading & Service / Delivery.
- Tab Tim event: pemilih anggota juga menawarkan nama Buku Orang (dicatat sebagai nama DW).
- Potongan baru: 🪺 Pinjem alat, 🏷️ Kartu ucapan. Variabel kosong ikut membuang spasi di depannya (`*PENUGASAN*`, bukan
  `*PENUGASAN *` yang tidak tebal di WA).
- Galat aksi Pesan Grup & Buku Orang dikembalikan sebagai nilai (`lib/aksi.ts`) karena di produksi pesan Error yang
  dilempar server action disembunyikan ("Minified React error #441").

## 15. Cara kerja M3 (Riwayat, belum dikabari, UPDATE, draf)

- **Riwayat** (`group_messages`): tiap tombol **Salin / Kirim** mencatat pesan (jenis, order, tanggal, grup tujuan, isi,
  cara, pengirim). Ini catatan "tombol ditekan", **bukan bukti terkirim** — aplikasi tidak bisa melihat isi grup WA.
  Tekan Salin dua kali untuk isi yang sama dalam 3 jam = satu catatan (diperbarui, tidak dobel).
- Halaman **Riwayat** (tombol di kepala Pesan Grup): pesan per hari kirim (WIB), Hari ini / Kemarin / pilih tanggal; isi
  tampil seperti di WA; **Salin** dan **Pakai lagi** (membuka Pesan Grup dengan template, order, dan isi pesan itu).
  Sales hanya melihat pesan order miliknya + pesan tanpa order.
- **Belum dikabari**: kartu order memberi chip jenis pesan yang sudah tercatat (Konfirmasi order, Loading, …) dan
  "Belum dikonfirmasi ke grup"; di atas daftar order: "N dari M order belum tercatat dikonfirmasi". Konfirmasi & Update
  berlaku untuk seluruh order; jenis lain per tanggal.
- **Jadikan UPDATE**: order yang sudah dikonfirmasi lalu isinya berubah → banner "isi order berubah sejak itu" + tombol
  **Buat pesan UPDATE**: hanya baris yang berubah ("Berubah jadi") + versi lama dicoret ("Sebelumnya"), nomor UPDATE
  melanjutkan catatan perubahan order. Isi masih sama → banner hijau.
- **Draf otomatis** (`message_drafts`, satu per pengguna): isi yang diketik / tim yang diisi tersimpan ke server 2,5 detik
  setelah berhenti mengetik; dibuka di perangkat lain → "Ada draf yang belum dikirim" (Lanjutkan / Buang). Draf terhapus
  sendiri setelah pesan disalin/dikirim.
- Batas: pesan yang dikirim di luar Pesan Grup (mis. tombol Salin brief di halaman event, atau ketik langsung di WA) tidak
  tercatat — order lama awalnya semua "belum dikonfirmasi".
- **Audit 6 hukum desain** (Rama, 21 Des 2026): target sentuh 44 px di layar sentuh (Fitts; kecuali pemilih tanggal
  bersama), 30 emoji dilipat di HP di balik tombol Emoji (Hick), banner UPDATE tidak lagi terjepit di HP (Miller),
  nomor HP Buku Orang disimpan rapi `0812-3456-7890` dari bentuk apa pun (+62, spasi) (Postel).

## 16. Cara kerja M4 (PO to Kitchen)

- **Catatan untuk dapur & tim** di Pesan Grup (muncul di bawah daftar order setelah order dipilih): disimpan ke
  `kitchen_notes` invoice order itu (atau quotation bila belum ada invoice; urutan sama dengan TV dapur). Satu kali isi →
  ikut di teks Konfirmasi (di bawah *ORDER:*, tebal per baris), gambar PO to Kitchen (kotak paling atas), dan TV dapur.
  Gambar PO dipotret ulang setelah catatan disimpan. Kolom ini tanpa angka uang, jadi boleh diubah walau invoice
  sudah terkunci.
- **PO to Kitchen gabungan** (`/pesan-grup/po/<tanggal>`): semua pesanan tanggal itu dari sumber TV dapur
  (`pesananDapur`), blok per pemesan (jam, kloter, tempat, catatan dapur, menu + isi + catatan) dan, bila ≥ 2 pesanan,
  tabel **Total semua pesanan** per menu/isi (isi paket ikut jumlah induknya; isi yang jumlahnya diketik sendiri dipakai
  apa adanya). Otomatis dilampirkan ke template yang memuat `{jadwal_masak}` (Jadwal persiapan) bila tanggal itu ada
  pesanan.
- **REVISI**: pesan dari tombol **Buat pesan UPDATE** melampirkan PO bercap "REVISI ke-n" (nomor sama dengan
  "‼️ UPDATE ke-n"); baris menu yang berubah berlatar kuning (dicocokkan dari baris pesan yang berubah).
- Tulisan PO lebih besar supaya gambarnya terbaca di grup: dasar 13 px, nama menu & jumlah 15 px, isi paket 14 px.
- Batas: gambar tetap selebar A4 (D-112) — di HP tetap perlu dibuka/diperbesar untuk detail. PO gabungan menampilkan
  semua pesanan tanggal itu (seperti TV dapur), termasuk milik sales lain; tanpa harga.

## 17. Pilih order lintas tanggal + impor pesan lama (D-273)

- **Cari order di tanggal lain** (langkah 2): ketik nama pemesan, acara, atau nomor invoice/quotation. Daftar berisi
  event, invoice, dan quotation dari 14 hari lalu sampai 4 bulan ke depan; sebelum mengetik tampil 8 order terdekat.
  Memilih → halaman pindah ke tanggal order itu dan order langsung terpilih.
- Daftar order per tanggal kini juga memuat **invoice / quotation yang belum jadi event** (keterangan "belum jadi
  event"). Dipilih → event dibuat otomatis (jalur sama dengan tombol "Buat event"; perlu peran yang boleh mengubah
  event, selain itu muncul pesan minta sales/admin). Quotation yang **belum disetujui** tampil tapi tidak bisa dipakai:
  muncul pesan + tombol "Buka quotation".
- **Pesan lama dari grup WA**: 12 pesan (14–21 Des 2026) dari screenshot grup "NEW Tim Captain TISKA" ada di Riwayat
  dengan keterangan "Diimpor dari screenshot grup WA". Pesan yang terpotong di screenshot diakhiri
  "(…sisa pesan terpotong di screenshot)"; jam kirim yang tidak terlihat (Test food, Konfirmasi dadakan Ibu Yanne)
  adalah perkiraan dan ditandai di nama pesannya.
- **Template dari format grup**: Konfirmasi dadakan, Jadwal persiapan (ketik sendiri), Jadwal service (ketik tim),
  Delivery singkat — ada di "Template saya", bisa diubah/dihapus seperti template buatan sendiri.

## 18. Template selalu berisi (D-274)

- Blok otomatis yang belum ada datanya (belum pilih order, belum ada kloter/driver/jadwal masak, belum pernah diubah)
  diganti **kerangka format grup** dari screenshot Mbak Ari; data order yang tidak ada ditulis "…" untuk diketik sendiri.
  Pengingat kuning muncul selama masih ada "…" di pesan.
- Jadwal persiapan tanpa jadwal masak tersimpan → kerangka berisi **daftar order tanggal itu** (`{daftar_order}`,
  quotation yang belum disetujui tidak ikut) + sesi masak 1–2.
- Template buatan sendiri yang tersisa dari format grup: **Konfirmasi dadakan** dan **Jadwal service (ketik tim)**.
