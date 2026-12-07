# HANDOVER — Tiska Ops

Diperbarui: 14 Okt 2026 (sesi perancangan di claude.ai, belum ada kode yang diubah).

## Status
- ✅ Perancangan konsep selesai; proposal 24 halaman untuk atasan (`lampiran/lainnya/Proposal Konsep Tiska Ops.pdf`).
- ✅ Jawaban tim (Pak Reza, Mbak Ariz) bagian A–E sudah masuk `docs/02-ATURAN-BISNIS.md`.
- ✅ Data Excel & PDF diekstrak ke `data/`.
- ✅ Demo Layar Dapur (`lampiran/lainnya/demo-layar-dapur.html`).
- ⏳ Persetujuan konsep dari atasan.
- ⏳ Pertanyaan terbuka: `docs/13-PERTANYAAN-TERBUKA.md` (paling mendesak: #8 harga box termasuk PBJT?, #6 pembulatan, #1 pricelist 02 versi mana).
- ❌ Belum ada perubahan di repo `cateringtiska/Aplikasi-Penjualan-TC`.

## Update 14 Okt 2026 (sesi Claude Code pertama)
- ✅ Paket kickoff + lampiran diamankan di repo private `ramaactivity/tiska-ops-arsip` (D-021). Lokal: `~/Proyek/TISKA OPS/tiska-ops-arsip`.
- ✅ 18 PDF pricelist lengkap + 2 versi "02" di `lampiran/pdf-pricelist/` (#18 nama baru "Wedding Bogor & ATF").
- ✅ PBJT: selalu kena + saklar nonaktif di builder (D-022, Pak Reza).
- ✅ Dokumen baru: invoice SEELINDO (box kena PB1, layanan 20% dari stall) → `02-ATURAN-BISNIS.md`, `13` #8/#9a.
- ✅ Istilah komisi rekanan → **Partner Fee** (D-020).
- ✅ **D-023: Tiska Ops dibangun di repo baru**, repo lama `cateringtiska/Aplikasi-Penjualan-TC` tidak disentuh (tetap dipakai owner & sales). Fase 0.1/0.2 di `04-ROADMAP.md` perlu disesuaikan: clone repo lama hanya untuk dibaca/disalin.

- ✅ **Repo baru `ramaactivity/tiska-ops` (private)** berisi salinan `web/` dari aplikasi lama (commit b727d21) + dokumen (D-024).
  Kondisi awal: `tsc` 0 error, eslint bersih, vitest **276/276 lulus**, `next build` hijau. (Uji alur `npm run uji:alur` butuh DB — belum dijalankan.)
  Sebelum `tsc`: jalankan `npx prisma generate` dan `npx next typegen` (tipe PageProps/LayoutProps dibuat oleh Next).
- ✅ Supabase baru (catering.tiska@gmail.com, ref `wbqjduapfdlontbwmprr`) — kunci sudah dirapikan di `web/.env` (tidak di-commit).
  ✅ DB baru siap: 27 tabel (`prisma db push`), RLS + REVOKE anon di semua tabel, 9 CHECK warisan Laravel + role + kategori biaya, izin peran default (`siapkan-db-baru.mjs` dkk., lihat `deploy.md`).
  ✅ `npm run uji:alur`: **133/144 lulus**. 11 gagal karena DB masih kosong (belum ada user, invoice, penandatangan) — bukan kerusakan. `nilai-lama-tetap` baru bermakna setelah data lama dipindah.
  Diperbaiki: `vitest.alur.config.mts` memakai `fileURLToPath` (path folder berspasi "TISKA OPS" membuat alias `@`/`server-only` rusak).
- ✅ Logo resmi (®) di `web/public/brand/`; semua logo + sponsorship di repo arsip.
- ✅ **Live: https://tiska-ops.vercel.app** (project Vercel `tiska-ops`, team Tiska, region sin1). Deploy pertama manual via CLI dari `git archive`; login admin `rama` dites lewat Chrome (desktop 1440 & HP 390, tanpa overflow).
  Akun admin `rama` dibuat; sandi di `~/Proyek/TISKA OPS/AKUN-ADMIN-TISKA-OPS.txt` (lokal, hapus setelah Rama ganti sandi).
- ✅ Bucket storage `perusahaan` (publik, logo) & `tanda-tangan` (tertutup).
- ✅ Deploy otomatis jalan: push `main` → test + lint → Vercel CLI (run 38549831556 hijau, alias tiska-ops.vercel.app). Secret `VERCEL_TOKEN` & `SUPABASE_DB_URL` dipasang Rama; `jaga-supabase-aktif` hijau (ping harian 09.00 WIB).
- ℹ️ Aplikasi masih bernama "Penjualan TC" di UI — ganti ke Tiska Ops + logo resmi di milestone UI berikutnya.
- ℹ️ Project lama `penjualan-tc` memakai region iad1 (AS) padahal DB di Singapore → lambat; tidak diubah (repo/project lama tidak disentuh).
- ℹ️ Backup DB aplikasi lama (0.1) tidak dijalankan: kita tidak punya kredensialnya dan repo/DB lama tidak disentuh. Dibutuhkan nanti saat migrasi data.

## Fase 0.3 selesai (14 Okt 2026)
- ✅ 13 peran (D-025): owner (= admin), direksi, finance (Finance & Accounting), sales, bizdev, cost, kepala_dapur, dapur, captain, driver, gudang, field. DB `users_role_check` dilebarkan (`tambah-peran-tiska.mjs`).
- ✅ Gerbang angka rahasia satu tempat: `bolehLihatBiaya` / `bolehKelolaUang` di `lib/peran.ts` — semua halaman margin, invoice, dan unduhan Excel memakainya.
- ✅ **Kebocoran ditutup**: peran tanpa menu dulu jatuh ke Dashboard (omzet & piutang). Sekarang ke `/beranda` tanpa angka. Diuji lewat browser: captain buka /dasbor, /tagihan, /laporan/margin → dialihkan; /laporan/margin/excel → 403.
- ✅ Angka bisnis di `lib/pengaturan-bisnis.ts` + tabel `business_settings` (D-026). Halaman ubah angka menyusul di Fase 2.
- ✅ Nama Tiska Ops + logo resmi (D-027). 288 unit test, tsc, eslint, build hijau.
- ✅ Semua akun memakai sandi default yang ditentukan Rama (tidak ditulis di repo; tanyakan ke Rama), termasuk `rama`.
- ⏳ Tes kebocoran payload per peran untuk kolom HPP baru → dibuat bersama tabel HPP di Fase 1.2 (belum ada kolom HPP sekarang).

## Fase 1.1 berjalan (14 Okt 2026)
- ✅ Resep diekstrak ulang: 610 resep / 6.231 baris (dulu 588 / 5.999), total per resep = Excel & Daftar Menu 610/610.
- ✅ Tabel ingredients / ingredient_prices / recipes / recipe_lines dibuat (RLS, `tambah-tabel-resep.mjs`, D-029).
- ✅ Impor `--apply` dijalankan (Rama "jalankan"): DB berisi 982 bahan, 834 harga, 610 resep, 6.205 baris; biaya resep di DB = Excel 607/610.
  3 selisih menunggu jawaban Mbak Sarinah/Pak Reza: Tahu Baso Ayam Mt-064 (resep 2.500 vs daftar 2.200 → MC1-002 & MC1-029), Es Pisang MC2-029
  (satuan sisir vs biji; HPP sekarang Rp11.498/porsi, salah), "Bumbu Gulai (Jadi)" IMP-001 20.000 vs Spc-130 30.000, `Spc-107` bahan apa.
- ✅ `lib/hitung/hpp.ts` `hitungHpp()` (Fase 1.2 inti) + tes acuan Ayam Kodok 4.882,42 / Tumis Kacang Panjang 3.053,70.
- ✅ `lib/harga-bahan.ts` `hargaBahanTerkini(sesi)` — satu-satunya pembaca harga bahan, menolak sendiri bila peran tidak boleh melihat biaya.
- ✅ Halaman `/resep` (cari, filter Perlu dicek/Standar/Perkiraan/Belum ada, HPP & saran harga untuk owner/finance), `/resep/[id]` (takaran per resep & per porsi),
  `/bahan` (cari, filter status & kategori, antrian diurut dari yang paling banyak dipakai resep). Menu "Dapur & Bahan": resep → finance, kepala_dapur, dapur; bahan → finance, kepala_dapur, gudang.
  Diuji lewat browser + respons mentah server: akun dapur & gudang sementara TIDAK menerima angka harga (kontrol positif: halaman admin terdeteksi berharga). Akun uji sudah dihapus.
- ✅ `/bahan/[id]`: ubah data & konversi (finance/kepala_dapur/gudang), catat harga + riwayat (owner/finance), daftar resep pemakai (D-030).
  `/resep/[id]`: status Standar/Perkiraan/Belum ada + porsi + catatan oleh kepala_dapur/owner. Diuji di browser dengan data & akun sementara
  (HPP 1.040 → 520 setelah konversi diubah; gudang tanpa harga; kepala dapur simpan resep) lalu dihapus — DB kembali 982/834/610/6.205.
- ✅ Editor isi resep (`/resep/[id]` → "Ubah isi resep", kepala_dapur & owner) + halaman `/angka-bisnis` (owner/finance) — D-031.
  Diuji satu putaran di browser (data & akun sementara, sudah dihapus): overhead 30→40% membuat HPP Ayam Kodok 4.882 → 5.258 lalu kembali;
  isi 150% ditolak; kepala dapur ganti bahan pengganti, ubah takaran 2,5, hapus & tambah baris (pencarian tidak menawarkan pengganti);
  kepala dapur & sales ditolak dari angka-bisnis, finance boleh; tanpa harga di HTML kepala dapur; HP 390px tanpa overflow.
- ⏳ **Fase 1.3 Menu & Paket** (D-032): tabel dibuat (`tambah-tabel-paket.mjs`), halaman `/paket` & `/paket/[id]` siap.
  Impor `scripts/impor-paket.mjs` DRY-RUN: 44 paket BS/PR, 332 isi, 186 menu (68 terhubung resep), HPP 44/44 = file, BS-15 = 27.099,33.
  ✅ `--apply` dijalankan (Rama "jalankan"): 10 bentuk, 186 menu, 44 paket, 332 isi; HPP di DB = file 44/44. Untung: 40 aman, 4 mepet (PR-12 31,6%, BS-22 32,5%, PR-08 33,6%, BS-13 33,8%).
  ✅ Diuji di browser: admin BS-15 HPP 27.099 / untung 44,1% Aman; sales melihat harga jual tanpa HPP/untung di HTML mentah (kontrol positif di admin);
  kepala dapur ditolak; pencarian isi menu cocok dengan DB; HP 390px tanpa overflow. Akun uji dihapus.
  ⏳ Premium Nusantara/International Taste menunggu konfirmasi sheet yang berlaku (Mbak Ariz). PR-12 78.500 vs 88.500 menunggu konfirmasi.
- ⏳ **Menu ↔ resep + ubah paket** (D-033) — kode selesai & lolos tes browser (paket/menu/akun uji sudah dihapus), **commit lokal BELUM di-push**:
  dengan tautan hasil impor apa adanya, 2 paket tampak < 30% & 8 mepet karena 16 menu porsinya beda dari resep (bukan harga naik).
  ✅ `rapikan-tautan-menu.mjs --apply` (15 Okt): 16 tautan dilepas (catatan saran faktor di tiap menu), 52 tetap. Pita untung: 38–39 aman, 5–6 mepet, 0 di bawah 30%.
- ✅ **Fase 1.4a Pustaka Pricelist** (D-035, 16 Okt): 18 pricelist + 19 berkas diunggah (`impor-pricelist.mjs`), `/pricelist` & `/pricelist/[id]`
  (Kirim WA / Salin link / Buka + log, unggah versi baru, status & catatan, riwayat versi & kirim), link publik `/pl/<slug>`.
  Diuji: klien tanpa login dapat PDF ringan 1,77 MB (wedding) / asli 16,9 MB; arsip → 410; sales HP salin & WA tercatat; unggah versi 2 pricelist
  uji → /pl langsung membuka versi baru; arsipkan → 410; finance tanpa unggah; kepala dapur ditolak (halaman & berkas internal 403). Data uji dihapus.
- ⏸ Fase 1.4b (harga per item pricelist) ditunda — dikerjakan bersama Builder (D-036).
- ✅ **Fase 2.1 mesin hitung quotation** (D-036): perluasan `hitungTotalDokumen` + `lib/hitung/quotation.ts`; 4 dokumen asli cocok persis.
- ✅ **Fase 2.2a Builder tahap 1** (D-037): tambah dari paket, tombol zona + minimum layanan, usulan pembulatan, istilah resmi, data perusahaan.
  Diuji di browser: BS-15 40 box + buffet 60 pax → layanan min 1.500.000, PBJT 725.000, pembulatan −75.000, TOTAL 9.400.000 di detail & cetak & DB;
  data uji dihapus (nomor pertama tetap QUO-2026-0001).
- ✅ **Fase 2.2b-1 penanda untung + persetujuan owner** (D-038, 16 Okt): panel untung makanan di detail quotation (owner/finance),
  tombol "Setujui harga ini" (owner), banner tanpa angka untuk sales, pill "Menunggu owner" di daftar; PBJT default aktif di quotation/invoice baru.
  Diuji di browser (akun & data sementara, sudah dihapus): sales BS-15 40 box @38.000 → 28,2% (HPP resep 1.091.695) → banner sales, owner setujui
  → banner hilang; turun ke 37.000 → perlu ulang; naik 48.500 → bersih. Desktop + HP 390px.
- ✅ **PPN sewa alat** (D-039, 16 Okt): centang "Sewa alat (PPN)" per baris; diuji di browser: BS-15 10 box + sewa chafing 4 × 250.000 →
  PBJT 48.500 + PPN 110.000 = 1.643.500 sama di form, detail, cetak, dan invoice hasil konversi. Excel penjualan dapat kolom PPN.
- ⚠️ Tes alur excel-dokumen / kartu-dasbor / nilai-lama-tetap butuh invoice di DB — gagal sampai data lama dipindah (bukan regresi).
- ✅ **Tukar menu kategori sama** (D-040, 16 Okt): tombol ⇄ per isi paket; HPP mengikuti menu yang disajikan. Diuji: BS-15 Ayam Kemangi →
  Ayam Bakar Madu → HPP 40 box 1.091.695 → 1.077.120 (selisih 364,4/box = HPP resep 6.794 − 6.429); balik ke menu asli → tanda tukar hilang.
  Kategori 186 menu diisi otomatis dari nama — **minta kepala dapur cek di /menu** (filter per kategori).
- ✅ **Sesi per hari** (D-041, 16 Okt): "+ Sesi" per baris (tanggal acara, jenis, jam); tampil di detail/cetak/dapur/Excel/invoice.
  Diuji: 2 hari, Lunch Sel 20 Okt 11.00–13.00 + Dinner Rab 21 Okt — sama di semua permukaan & setelah dikonversi ke invoice.
  Bug Excel "[object Object]" untuk isi paket ikut dibetulkan.
- ✅ **Fase 2.2 Quotation Builder selesai** (kecuali revisi berversi, PDF server, persetujuan klien, pemeriksaan otomatis — Fase 2.3+).
- ✅ **Fase 2.3 Revisi & penomoran** (D-042, 16 Okt): nomor baru QUO/TC/2610/001 & INV/TC/2610/001; ubah quotation terkirim → revisi -R2
  + riwayat & perbandingan. Diuji: QUO/TC/2610/001 → kirim → ubah qty 40→50 + tukar Ayam Kemangi→Ayam Crispy → QUO/TC/2610/001-R2 (draft),
  riwayat menampilkan perubahan & total 2.134.000 → 2.667.500; invoice pertama INV/TC/2610/001.
- ✅ **S&K per jenis pesanan + cetak terbaca** (D-043, 16 Okt): tombol "Isi S&K standar" di form quotation, halaman /syarat (owner/admin),
  cetak tidak lagi mengecil ke 50%, nama berkas PDF QUO-TC-2610-002. Diuji: box saja → 9 bagian (I Nasi Box … IX Refund), box+buffet → 10.
  ⚠️ **Naskah S&K masih versi lama apa adanya — perlu dirapikan owner di /syarat**: (1) VI.6 (pembayaran tidak dikembalikan) bertentangan dengan
  X (refund 100%/70%/50%); (2) III.2/III.3/III.10 bilang "sudah termasuk PB1 / service charge / delivery" padahal ditagih terpisah;
  (3) cabang bank KCP Monginsidi vs KC Tendean; (4) poin Prokes COVID-19 (III.9); (5) istilah "Service Charge" → "Layanan Penyediaan
  Perlengkapan Buffet & Stall", "PB-1" → "PBJT"; (6) III box bilang layanan "mulai 10%", versi buffet "15%".
- ⏸ PDF render server (2.4) ditunda sampai Hermes perlu kirim berkas.
- ✅ **Persetujuan klien tercatat** (D-044, 16 Okt): dialog cara + catatan + bukti di "Tandai disetujui". Diuji di HP: WA + screenshot →
  "Disetujui customer · WhatsApp · dicatat …", bukti terbuka (PNG 59 KB) lewat tautan bertanda tangan. Detail tidak melebar lagi di HP.
- ✅ **Kwitansi digital** (D-045, 16 Okt): /pembayaran/[id]/kwitansi — terbilang, materai > Rp5 jt, nomor KWT/TC/2610/001 tetap.
  Diuji: payment 5.880.000 + PPh 23 120.000 → "Enam Juta Rupiah", kotak materai, sales ditolak.
- ✅ **Termin & sisa tagihan** (D-046, 16 Okt): kartu termin di detail invoice + riwayat bayar & sisa di cetakan. Diuji: invoice 14,8 jt,
  dibayar 6 jt, acara 20 Des → Booking 5 jt Lunas · DP 2,4 jt (20 Nov) Sebagian · Pelunasan 7,4 jt (6 Des) Menunggu; cetak "SISA TAGIHAN Rp 8.800.000".
- ⏳ 2.5 sisa: link tanda tangan klien di HP, nota, BAST, refund pembatalan (butuh contoh dokumen dari tim — 06-DOKUMEN-QUOTATION §7).
- ✅ **Fase 2.6 CRM dasar** (D-047, 16 Okt): menu Lead — pipeline, follow-up, aktivitas, "Buat quotation" (customer + isian otomatis).
  Diuji di HP sebagai sales: lead IG → follow-up hari ini tampil → kirim pricelist tercatat → Buat quotation (CUST-0001 dibuat, isian terisi)
  → QUO tertaut & tahap Quotation → batal dengan alasan. Lebar 390px.
- ✅ **Fase 3.1 Event** (D-049, 16 Okt): Buat event dari quotation disetujui; jadwal per hari/sesi tanpa harga; batas kunci H-5/H-2 17.00;
  "Perbarui dari invoice" → UPDATE ke-n (sesudah batas hanya owner). Diuji: QUO 2 hari (Lunch/Dinner) → event; invoice direvisi 40→45 box →
  sales ditolak (lewat batas), owner → "UPDATE ke-1 sesudah batas: jumlah 40 → 45"; kepala dapur baca saja, tanpa Rp, HP 390px.
- ✅ **Brief grup tim** (D-050, 16 Okt): pratinjau "Konfirmasi New Order" + "UPDATE ke-n" di detail event, tombol Salin (tanpa harga).
- ✅ **Fase 3.2 penugasan & armada** (D-051, 16 Okt): /kendaraan, kloter + anggota (akun atau nama DW) di detail event, peringatan bentrok,
  brief "Jadwal Tim Service" + Salin. Diuji: 2 event 10 Nov, DW + Luxio di keduanya → peringatan di dua event; brief jadwal sesuai format.
  ⚠️ Perlu diisi admin: daftar kendaraan (/kendaraan) & akun tim lapangan (User → peran captain/driver/field).
- ✅ **Jadwal saya di Beranda** (D-052, 16 Okt): kartu tugas tim lapangan + 🔊 Dengarkan + Siap 👍 (captain bisa atas nama anggota).
  Diuji di HP sebagai captain: kartu besok 05.00, tanpa Rp, tandai DW siap + diri sendiri siap → ✅ di HP & di halaman event kantor.
- ✅ **PWA dasar** (D-053, 16 Okt): bisa "Tambahkan ke Layar Utama" (ikon logo resmi), halaman "Tidak ada sinyal" saat offline.
  Diuji: service worker aktif; offline → halaman tidak ada sinyal; online lagi → Coba lagi → Jadwal saya.
- ✅ **Status kirim & foto bukti** (D-054, 16 Okt): 🚐 Berangkat → ✅ Sudah sampai (kamera, foto dikecilkan) → 🏁 Selesai di Jadwal saya;
  garis waktu + foto di event kantor. Diuji di HP (lokasi diizinkan): tiga status tersimpan dengan lokasi, foto 37 KB terbuka dari kantor.
- ✅ **Layar Dapur MVP** (D-055, 16 Okt): /layar-dapur untuk TV — jam, order hari ini, jadwal angkut + hitung mundur, suara T-60/30/15.
  Diuji di 1920×1080: kloter 13.53 "24 menit lagi" tersorot, pengumuman suara sekali dengan sisa menit sebenarnya, sales ditolak.
- ✅ **Status masak** (D-056): Dimasak → Packing → Siap angkut di Layar Dapur; tercatat di garis waktu event.
- ✅ **Kebutuhan Bahan** (D-057): daftar bahan per tanggal dari event (tanpa harga) + daftar menu yang belum bisa dihitung.
  Diuji: event besok BS-15 40 box + baris manual → 28 bahan dari 3 menu tersambung (Ajinomoto 2 gr = 5 gr ÷ 100 × 40 ✓); 4 menu belum
  tersambung resep + "Kue tampah manual" tercantum. ⚠️ Baru 52 menu tersambung resep — kepala dapur perlu melengkapi di /menu supaya utuh.
- ✅ **Operasional Hari Ini** (D-058): event hari ini & besok + peringatan. Diuji: 4 peringatan tepat, sales ditolak, HP 390px.
- ⏳ Berikutnya: PR/PO & stok (3.7–3.8), honor/DW (3.9), push notifikasi, cache offline, login foto+PIN.
- ✅ Utang desain `<select>` bawaan dilunasi (D-048): PilihCari + PilihanChip di semua form; bug PilihCari "klik ulang tidak membuka" dibetulkan.
- ✅ **Sistem desain v2 tahap 1** (D-059): token indigo, Inter + JetBrains Mono, kerangka sidebar baru (bisa diciutkan → halaman melebar), PilihTanggal & PilihJam custom menggantikan semua input tanggal/jam bawaan.
- ✅ **Kartu Piutang v2** (D-060): tab "Perlu ditagih" per customer (Tagih sekarang → Menunggu jawaban → Segera jatuh tempo) + panel kanan: draf WA → wa.me (dikirim admin sendiri), telepon, janji bayar, catat bayar; riwayat di `collection_activities`. Diuji dengan 3 customer sementara (dihapus).
- ✅ **Halaman Tim** (D-061, owner/admin): kartu anggota per bagian + status tugas hari ini dari kloter; tab Jadwal hari ini per kloter (termasuk DW tanpa akun).
- ⚠️ Akun **reza** sementara jadi **admin** (akses semua) untuk uji menyeluruh — kembalikan ke finance lewat menu User setelah selesai.
- ✅ **Tabel daftar v2 + avatar Notionists** (D-062): 6 daftar seragam, kolom bisa diurutkan, panel angka di Quotation/Invoice/Payment; avatar per orang (bisa pakai hijab) diatur di menu User.
- ✅ **Form seksi v2** (D-063): form Quotation/Invoice & Company jadi kartu per bagian + ringkasan kanan; baris rincian berlabel; bug nilai baris tanpa pax dibetulkan.
- ✅ **Penyunting S&K baru** (D-064): satu poin satu kotak, nomor otomatis, Enter = poin baru, simpan otomatis.
- ✅ **Operasional Hari Ini v2** (D-065): panel angka, tab Hari ini/Besok, Perlu tindakan, progres 6 tahap per kloter, panel persetujuan owner & jatuh tempo.
- ✅ **Dashboard, Penjualan, Margin v2** (D-066): papan penjualan bulan ini + prioritas tagih; Margin nyata vs perkiraan jadi dua tab.
- ✅ **Penyeragaman v2** (D-067): warna mentah nol, tabel & kepala halaman seragam di semua halaman + detail; bug pax di detail dibetulkan.
- ✅ **Form quotation satu halaman + isian cepat** (D-068→D-069): 6 bagian bernomor dengan navigasi menempel, saran & chip (jenis acara, venue, satuan, biaya, jam, masa berlaku), "Pakai jumlah tamu", rupiah dirapikan; cari paket di atas, porsi diminta otomatis, isi paket bisa ditukar/ditambah/ditulis sendiri, rumus terlihat.
- ✅ **Event vs Retail, Urungkan/Ulangi, upgrade/tambah/kurangi isi paket** (D-070).
- ✅ **Baris baru di atas, unduh JPG/PNG halaman cetak, Pricelist baru + ganti PDF, bukti transfer di Payment** (D-071).
- ✅ **Tombol hapus semua data tes + 10 skenario demo (DEMO-01…10, termasuk event berjalan untuk Layar Dapur)** (D-072). Data demo bisa dibuat ulang dengan skrip di `~/Proyek/TISKA OPS/panduan-tes/demo/`.
- ✅ **Impor Excel/CSV + template** untuk Customer, Product, Menu, Bahan, Paket (D-073).
- ✅ **Tambah & Ubah jelas di Menu, Resep, Paket, Bahan** (D-074).
- ✅ **Fase 3.7a Belanja (PR)** (D-075, 19 Okt): Kebutuhan Bahan → "Buat daftar belanja (PR)" → gudang ubah/tambah → Ajukan → Finance setujui + dana / kembalikan.
  Diuji di browser (akun & data sementara, sudah dihapus): event 2 Okt → 11 bahan dari resep; tambah minyak (master) + gas elpiji (manual);
  Finance kembalikan → gudang hapus minyak → ajukan → setujui Rp 500.000; perkiraan di DB 246.440 = jumlah baris; payload gudang tanpa harga; HP 390px tanpa overflow.
  ⚠️ Satuan beli beberapa bahan di master janggal (Kecap Manis Bango "Mililiter" @25.000, Maggie Ayam "Gram" @96.000, Mie Telur "Gram" @6.000) → perkiraan PR ikut janggal; gudang/kepala dapur perlu rapikan di /bahan.
- ✅ **Port fitur aplikasi lama yang menyusul** (D-079, 19 Okt): alasan wajib saat batal invoice / tolak quotation (dialog + catatan di detail), laporan penjualan cetak menjelaskan selisih.
  Diuji di browser (demo INV/TC/2610/001 & QUO/TC/2610/002, status dikembalikan sesudahnya): alasan kosong ditolak; detail "dibatalkan pada 19 Oktober 2026 oleh … — alasan"; laporan 24.416.000 + 0 + 22.500.000 = 46.916.000.
  Sisa beda dengan aplikasi lama: hanya DATA (belum dipindah).
- ✅ **Pratinjau quotation & invoice sebelum disimpan** (D-080, 19 Okt): tombol Pratinjau di form (desktop & HP) → dokumen cetak dari isian yang sedang diketik.
  Diuji: pratinjau form ubah INV/TC/2610/001 identik dengan halaman cetak; ubah hari tanpa simpan → total pratinjau ikut; HP 390px lembar diperkecil, tanpa overflow.
- ✅ **Fase 3.7b Uang Muka Belanja / Daily Market** (D-081, 19 Okt): Finance catat dana ke Pak Sur (dari PR) → Pak Sur catat belanja di HP (barang PR terisi, isi harga, foto nota) → saldo; Finance catat sisa dikembalikan / batalkan nota beralasan; PR → Realisasi + Tandai selesai.
  Diuji di browser (akun, data & foto sementara sudah dihapus): dana 300.000 dari PR → nota 11 barang (2,5 koma desimal, 2 foto) Rp 117.970 = Σ baris di DB → saldo 182.030; harga 500.000 → "Melebihi saldo", tombol mati; pengembalian 999.999 ditolak server; batal nota → saldo 300.000; HP 390px tanpa overflow.
- ✅ **Fase 3.7c PO supplier tempo + hutang dagang** (D-085, 19 Okt): menu kelompok Pembelian (PO Supplier, Supplier, Hutang Supplier). PR → PO → salin pesan WA → dipesan → terima barang (sebagian boleh, harga dikoreksi, foto surat jalan) → hutang jatuh tempo = terima + tempo → Finance bayar.
  Diuji di browser (akun, data & foto sementara sudah dihapus): supplier tempo 14 hari; PO 2 barang Rp 610.000; terima 6/10 kg ayam + 100 bakso harga dikoreksi 1.350 → Rp 423.000 = Σ baris = hutang, jatuh tempo 2 Nov; terima melebihi sisa ditolak; 2 barang PO tidak muncul lagi di belanja pasar (9/11); Finance bayar → lunas; gudang ditolak buka Hutang; HP 390px tanpa overflow.
  ⏳ Berikutnya: harga bahan otomatis dari nota/penerimaan (konversi satuan → HPP), 3.8 Gudang (stok & opname).
- ✅ **Fase 3.8a Stok bahan & packaging** (D-087, 19 Okt): menu Stok Bahan; masuk otomatis dari nota & penerimaan PO (konversi satuan hanya bila pasti, sisanya "Belum masuk stok"), pemakaian dari Kebutuhan Bahan, waste/koreksi, minimum; PR dikurangi stok + isi ulang ke minimum.
- ✅ **Fase 3.8b Stock opname bulanan** (D-088, 19 Okt): Stok → Stock opname; hitung per kategori dari HP (tersimpan per baris), selisih > 5% wajib alasan, Finance finalkan → stok disesuaikan; banner pengingat di Stok & Dashboard.
- ✅ **Fase 3.8c Peralatan** (D-089, 19 Okt): menu Peralatan (Hitung Awal per kategori, 13 alat dari tabel sewa S&K), bagian Peralatan di halaman Event (milik/sewaan, bawa keluar → kembali, rusak/hilang, peringatan kurang).
  ⚠️ Tabel harga ganti rugi (lost & breakable) belum ada di S&K → perlu diisi owner/Finance di menu Peralatan.
- ✅ **Tes browser gabungan 3.8a/b/c: 32/32 lulus** (19 Okt; akun & data sementara sudah dihapus, tabel stok/opname/alat kembali kosong):
  nota ayam 2 kg → 2.000 gr, bakso 50 Pieces → 50 Piece, "1 ekor" → Belum masuk stok → diisi 1.200 gr; waste 100 → 3.100; pemakaian 2 Okt −300 → 2.800, batalkan → 3.100;
  PR ayam & bakso "Cukup dari stok gudang"; opname ayam hitung 2.000 (selisih −800 = 28,6%) tanpa alasan ditolak → "Rusak" → final → saldo 2.000; banner opname hilang sesudah final;
  chafing milik 10 rusak 1 → event minta 12 → peringatan "tersedia 9"; kembali 1 rusak 1 hilang → milik 9 rusak 2; ganti rugi 2 × 1,5 jt = Rp 3.000.000; tenda sewaan Rp 500.000;
  kepala dapur buka Stok tapi ditolak Peralatan; halaman stok tanpa Rp; HP 390px tanpa overflow (6 halaman).
  🔧 Ditemukan & dibetulkan saat tes: baris opname yang baru diisi langsung hilang dari tab "Belum dihitung" (alasan selisih tak sempat dipilih); gudang tidak punya akses halaman Event (D-090).
  ℹ️ Bahan yang belum pernah dibeli lewat sistem akan MINUS sesudah "Catat pemakaian" — wajar sebelum opname pertama; opname pertama = stok awal yang sah.
- ✅ **Fase 3.9a Honor & DW** (D-091, 19 Okt): captain → Jadwal saya → 📝 Absen & DW (hadir, jam, + DW) → Kirim ke Finance; Finance → Honor & DW (tarif, kunci fee, tandai dibayar + bukti).
  ⚠️ Tarif honor belum ada (13-PERTANYAAN #20) → Finance isi di Honor & DW → Tarif & status kerja.
- ✅ **Fase 3.9b Rekap event** (D-092, 19 Okt): Event → Ajukan rekap → owner/Finance Buka rekap (bahan rencana vs nyata, honor, alat, untung) → Setujui & kirim biaya ke Margin → owner Kunci.
- ✅ **Fase 3.9c Ringkasan harian owner** (D-093, 19 Okt): Operasional Hari Ini → Ringkasan untuk owner (🌙 malam / ☀️ pagi / 🌇 sore) + Salin / Buka WA.
- ✅ **Tes browser gabungan 3.9a/b/c: 24/24 lulus** (19 Okt; event 23 DEMO-05 dipakai lalu dikembalikan persis — tanggal, status final, antar, tanpa kloter, invoice unpaid tanpa biaya; akun/PR/nota/tarif uji dihapus):
  tarif captain tetap 200rb, DW freelance 125rb → captain HP: Kirim terkunci sampai semua ditandai, jam "430" → 04.30, Ujang tidak hadir, + DW Dedi (Waiter), tanpa angka Rp, captain ditolak Honor;
  Finance: usulan 200.000 + 0 + 125.000 = 325.000 → kunci → dibayar (3 orang); gudang ajukan rekap, tidak bisa buka rekap; rekap honor 325rb + bahan 250rb + sewa 500rb = 1.075.000,
  untung 5.132.000 − 1.075.000 = 4.057.000 (DB invoice_margins sama; disetujui 2× tetap 3 baris otomatis); owner kunci; ringkasan malam/pagi/sore tampil; HP 390px tanpa overflow (5 halaman).
  🔧 Dibetulkan saat tes: fee 0 (tidak hadir) tidak ikut tercentang "Tandai sudah dibayar" → tertinggal selamanya; jam tampil rapi (07.30) begitu kotak ditinggalkan.
- ✅ **Harga bahan otomatis dari nota & penerimaan PO** (D-094, 20 Okt): HPP ikut harga pasar; Bahan → "Harga dari nota · 30 hari" + banner Dashboard bila berubah > 20%; nota batal → harga dihapus.
  Diuji di browser (akun & data sementara dihapus): ayam 2 kg @60.000 → Rp 49 → 60/gram +22% ditandai, bakso 0%; banner Dashboard; HPP Cap Cay 322.375 → 333.375 (1.000 gr × Rp 11);
  gudang tidak melihat harga (termasuk payload); nota dibatalkan → HPP kembali 322.375; HP 390px. 🔧 PilihCari: mengetik sesudah memilih kini membuka daftar.
- ✅ **Push notifikasi HP** (D-096, 20 Okt): menu akun → Notifikasi HP (aktifkan per HP, kirim uji); PR/absen/opname/penugasan → notifikasi; cron 17.00 WIB jadwal besok, 06.00 WIB opname tgl 1–3 & hutang jatuh tempo.
  Diuji lokal dengan layanan push palsu (https, sertifikat lokal; kiriman didekripsi): 11/11 — cron tanpa rahasia 401; captain "Besok berangkat 05.30 … kamu captain"; PR diajukan → Finance (url PR); disetujui → pembuat PR; ditugaskan → "Tugas baru"; tidak salah alamat; semua ber-VAPID & TTL; halaman Notifikasi HP + HP 390px. Event 26 dikembalikan persis.
  ⚠️ Pengiriman ke HP sungguhan (layanan Google/Apple) belum bisa dites dari sini — Rama perlu mencoba "Kirim notifikasi uji" dari HP-nya.
- ✅ **Jadwal tanpa sinyal** (D-098, 20 Okt): "Jadwal saya" tersimpan di HP & tetap terbuka tanpa sinyal (juga dari ikon), banner "Tidak ada sinyal … diperbarui jam", dihapus saat keluar akun; halaman lain tidak pernah disimpan.
  Diuji pada build produksi lokal dengan server dimatikan: 9/9 (salinan tampil 05.30 + banner; "/" → jadwal; /dasbor → halaman tidak ada sinyal; hanya /beranda tersimpan; keluar akun → salinan hilang).
- ✅ **Tombol tanpa sinyal** (D-099, 20 Okt): Siap 👍 / Berangkat / Sudah sampai + foto / Selesai disimpan di HP dulu, terkirim sendiri saat ada sinyal dengan jam saat ditekan; kartu "⏳ menunggu sinyal", banner jumlah laporan tertunda.
  Diuji dev 13/13 + build produksi dengan server dimatikan 8/8 (screenshot HP 390px). Laporan tidak dobel bila terkirim ulang; kloter orang lain ditolak.
- ✅ **Notifikasi status kirim ke admin & sales** (D-100, 20 Okt): "✅ Sudah sampai 09.28 · Pak Agus — <event> kloter 1 · foto bukti di halaman event", klik → halaman event. Ke semua admin + sales pemegang event; yang menekan tidak.
  Diuji build produksi + layanan push palsu 6/6. ⚠️ Pengiriman ke HP asli butuh admin/sales mengaktifkan Notifikasi HP dulu.
- ✅ **Masuk HP tim pakai wajah + PIN** (D-101, 20 Okt): masuk sekali pakai sandi → buat PIN (Beranda "Biar masuk gampang" / menu akun → PIN masuk HP) → besok di HP itu cukup pilih wajah + tekan PIN. 5× salah dikunci 15 menit; admin ganti sandi = PIN dicabut.
  Diuji build produksi HP 390px 15/15 + desktop. ⚠️ Perlu dicoba bareng 3–5 orang lapangan asli (08-TIM §3 validasi); wajah = avatar akun, isi avatar tiap orang di menu User supaya gampang dikenali.
- ✅ **Pembatalan event & refund** (D-102, 20 Okt): Event → Batalkan event → refund otomatis menurut S&K Bag. X (Angka Bisnis) → Finance tutup (ditransfer / deposit). ⚠️ Owner perlu memutuskan S&K VI.7 vs X.
- ✅ **BAST** (D-103, 20 Okt): captain/driver → BAST — tanda tangan penerima (jalan tanpa sinyal) → kantor cetak dari halaman event.
  Diuji build produksi 31/31 (refund + BAST, desktop & HP 390).
- ⏳ **Video panduan per divisi** (D-114, 28 Okt): pipeline di `video-panduan/` (README). Pilot ✅ Captain 02 Jadwal & tombol Siap (9:16, 137 s). Berikutnya: episode captain/driver/dapur/gudang lain, lalu halaman Panduan → Video di aplikasi setelah ada tautan YouTube (akun YouTube Tiska dari Rama). Bikin video: server lokal dengan jam pura-pura (README), `node buat.mjs <episode>`.
- ✅ **Foto profil asli** (D-113, 28 Okt): User → Ubah data → Avatar → "Pakai foto asli" (dipotong persegi otomatis); tampil di semua tempat avatar. Menunggu sesi foto karyawan.
- ✅ **PO To Kitchen jadi gambar + Konfirmasi New Order format baru** (D-112, 28 Okt): halaman cetak punya tombol **Kirim ke WA** (HP) + JPG/PNG yang selalu selebar A4; brief Konfirmasi New Order mengikuti format admin terbaru (jam brkt dr Julang 👉🏻 tiba, dari kloter). Teks brief ada di halaman Event → Brief.
- ✅ **Avatar sesuai jenis kelamin** (D-111, 28 Okt): kolom Jenis kelamin di form & impor User, pemilih avatar tersaring, 21 akun dapat wajah sesuai pekerjaan. ⏳ Jilbab/tidak untuk karyawan perempuan masih tebakan — koreksi lewat menu User.
- ✅ **Login tidak lagi habis tiap hari** (D-110, 28 Okt): sesi 7 hari diperpanjang otomatis selama dipakai (proxy.ts).
- ✅ **Ulang tahun karyawan** (D-109, 28 Okt): menu Karyawan → Ulang Tahun (25 orang dari daftar atasan), kolom ulang tahun di form User, pengingat HP 06.00 H-1 & hari H ke owner/admin, kartu Dashboard.
  28 Okt (Rama): Nanang Supriyadi = Pak Nung, Slamet Suryadi = Pak Sur, Tya = Septiana Rahmadani (23 Sep 2006); tahun lahir Ariz 1984, Reza 1983, Ramadan 1998, Rita 1976. **12 akun baru** untuk karyawan di daftar yang belum punya akun (titiek, nia, dwi, kustinah, daud, kasni, sulistiyowati, maryamto, suparni, vikri, agus, tukinem; sandi awal bawaan, wajib ganti). Peran (Rama 28 Okt): Ibu Titiek = owner generasi pertama (bisnis diturunkan ke Bimo & Rita) → **Direksi**; Nia, Dwi, Kustinah, Tukinem, Suparni, Sulistiyowati (Head Baker) + helper Atun (= Kasni Rohiatun) & Maryamto → **Dapur**; Daud, Agus, Vikri → **Tim Lapangan**. Sekarang 26/26 baris ulang tahun tersambung ke akun. **Tahun lahir lengkap** (daftar Rama 28 Okt, 20 baris diisi; ejaan Maryamto benar) — hanya Ibu Titiek tanpa tahun.
- ✅ **Avatar wajah Tiska** (D-108, 27 Okt): 96 wajah garis hitam-putih (6 kelompok) di menu User → Ubah data → Avatar. Akun yang belum memilih tetap wajah lama; perlu dipilihkan satu per satu.
- ✅ **Pembaruan aplikasi lama 19–21 Okt dibawa** (D-106, 27 Okt): jumlah/pax isi paket tampil, warna menu navy & isi paket hitam di 3 lembar cetak, tanggal acara di 5 daftar; + perbaikan Kartu Piutang melebar di HP. Aplikasi lama tidak berubah sejak 21 Okt.
- ✅ **Ikut Pesen Menu Pesta — Tahap A** (D-115, 29 Okt): Operasional → Ikut Menu Pesta. Usulan dari event (tombol "Usulkan Ikut Menu Pesta") → cek HPP Finance/owner → Setujui/Kembalikan/Tolak → bahan flyer siap salin. Konsep & jawaban tim: `docs/14-IKUT-MENU-PESTA.md`.
  ✅ Diuji di browser 29 Okt (akun rama, izin Rama): 26/26 lulus — usulan dari event, nasi putih tidak ditawarkan & ditolak server, HPP 29.105/41,8%, kembalikan wajib alasan, ubah & kirim ulang, setujui, salin flyer, HP 390px. Diperbaiki saat tes: daftar jadi kartu di HP, 'HPP belum ada' terpotong, tanggal kirim/batas order lampau ditolak (tombol event hanya untuk acara mendatang). ⚠️ Finance perlu isi **biaya kemasan per pax** & **biaya antar per program** di Angka Bisnis (sekarang 0 → untung tampak lebih besar, diberi peringatan).
- ✅ **Akun uji browser** (29 Okt): `node scripts/akun-uji.mjs buat <berkas>` / `hapus` (ujitmp_admin/finance/gudang, sandi acak ke berkas). Rama mengizinkan lewat /permissions `Bash(node scripts/akun-uji.mjs:*)` — pakai ini untuk uji per peran, hapus sesudahnya.
- ✅ **Ikut Pesen Menu Pesta — Tahap B pesanan** (D-116, 29 Okt): program disetujui → Catat pesanan (customer dicocokkan lewat HP, invoice retail otomatis, COD, telat, luar Bogor → Mba Ari setujui), batalkan pesanan, porsi masuk Kebutuhan Bahan/PR/Layar Dapur. Diuji browser 14/14 (+ Tahap A 26/26 ulang).
  ⚠️ "Hapus data tes" dengan pesanan retail hanya diuji lewat kode (tidak dijalankan — akan menghapus data demo). Edit pesanan belum ada (batalkan + catat ulang).
- ✅ **Ikut Pesen Menu Pesta — Tahap C pengiriman** (D-117, 29 Okt): kloter antar (menumpang kloter event induk, `program_id`), driver & mobil, pesanan → kloter + urutan, surat jalan per pesanan, HP driver per alamat "Sudah diantar (foto)" / "Diantar + terima Rp X" (tanpa sinyal tetap jalan), setoran tunai → Payment. Diuji browser 19/19 dengan akun uji per peran (admin/finance/gudang/driver).
- ✅ **Ikut Pesen Menu Pesta — Tahap D laporan** (D-118, 29 Okt): Laporan program di halaman program + halaman Laporan (Weekend vs Weekday, per bulan, per program, menu terlaris, pembeli retail + Chat WA). Untung = nilai makanan + Delivery Fee − HPP − kemasan − honor antar. Diuji 18/18, angka = hitungan manual.
  🔧 Bug dibetulkan: pesanan dalam area Bogor sempat tidak terhitung di dapur/PR/Layar Dapur/Pengiriman (penyaring NULL) — sekarang `PESANAN_DIHITUNG`.
- ✅ **Ikut Pesen Menu Pesta — Tahap E form pesan online** (D-119, 29 Okt): link `/pesan/<slug>` dibuat saat program disetujui (Bahan flyer → Salin link). Pembeli pesan sendiri tanpa login → masuk daftar pesanan bertanda "Baru — perlu dikonfirmasi" → admin Chat WA konfirmasi (draf, kirim manual) → Sudah dikonfirmasi (luar area: isi Delivery Fee). Anti-spam: jebakan robot, 3/nomor/jam, 30/10 menit. Form tutup otomatis setelah batas order.
  ✅ Diuji di browser 29 Okt: 19/21 cek lulus otomatis + 2 dicek ulang manual: (a) "kata HPP" ternyata hanya nama file JS & CSS margin, teks halaman bersih; (b) halaman belum selesai refresh saat dicek — DB & tampilan sesudah muat ulang benar: invoice 220.000 + 75.000 = 295.000. Dapur menghitung 11 + 6 pax = hitungan manual.
- ✅ **Ikut Pesen Menu Pesta — QR & "pesanan saya"** (D-120, 29 Okt): QR di Bahan flyer + Unduh QR (PNG 1200 px). Tiap pesanan punya link pribadi `/pesanan/<token>` (status, total, rekening, kirim bukti transfer dari HP). Bukti → push Finance + link "Bukti transfer dari pembeli" di daftar pesanan; lunas tetap dicatat lewat Payment.
  ✅ Diuji di browser 29 Okt: 12/12 + QR dipindai jsQR = link program; halaman lunas menyembunyikan tombol bukti. Data uji + foto di bucket sudah dihapus.
- ✅ **Rapikan Menu + pencarian toleran salah ketik** (D-122, 29 Okt): Menu → Rapikan Menu (menu kembar → Gabungkan, sambungkan resep, nama belum dikenal → nama lain / menu baru, belum ada resep, % kemajuan). Penentu menu dapur satu tempat (persis → beda tanda baca → nama lain → digabung → salah ketik tipis) dipakai Kebutuhan Bahan/PR, Layar Dapur, Ikut Menu Pesta, paket, impor. Pilih-cari, daftar Menu/Resep/Bahan toleran salah ketik + "Mungkin maksudnya". Diuji browser 19/20 + 1 harapan tes keliru (data benar); data uji dihapus.
  Keadaan awal data asli: isi paket bisa dihitung 23% (78/340), pilihan paket 15%, menu beresep 50%; saran: 16 kelompok kembar, 108 saran resep, 454 nama belum dikenal, 22 menu tanpa calon resep — pekerjaan Pak Reza + Kepala Dapur.
- ✅ **Foto Menu — Tahap A** (D-124, 30 Okt): Dapur & Bahan → Foto Menu. Cari menu (toleran salah ketik, nama lain), galeri per menu/paket, Kirim ke WA / Unduh (ZIP), tandai, sajian, foto utama, sembunyikan, hapus (admin/owner). Unggah banyak → "Belum ditandai" → tandai. Foto di Cloudflare R2 `tiska-ops-foto` (env lokal + Vercel). Diuji 18/18.
- ✅ **Foto Menu — Tahap B** (D-125, 30 Okt): halaman Event → "Foto menu acara ini" (tandai cepat ke menu acara); tombol "📷 Foto masakan" di Beranda tim yang bertugas hari ini (masuk Belum ditandai + asal acara); Belum ditandai → "Pilih folder" (arsip Drive) + saran menu dari nama folder/file → "Terima semua saran"; strip "Foto untuk klien" di detail Paket & Quotation. Diuji 20/20.
- ✅ **Foto Menu — Tahap C** (D-126, 30 Okt): link galeri untuk klien `/galeri/<kode>` (keranjang lintas menu → Buat link → Salin / Kirim ke WA; berlaku 30 hari; tanpa harga; "Sudah dibuka N×" di Foto Menu → Link terkirim; bisa dimatikan). Foto menu tampil di form pesan online Ikut Menu Pesta + strip foto di Bahan flyer. Logo di foto unduhan tidak dibuat (opsional, tunggu permintaan). Diuji 21/22 (+1 harapan tes keliru).
  ⏳ Galeri masih 0 foto — Mas Reza mulai pindah arsip Drive lewat Pilih folder.
- ✅ **Aset Digital** (D-127, 2 Nov): Data Induk → Aset Digital — link Google Drive/Canva (pricelist, brosur, kartu menu, kartu nama, label & stiker, dokumen penting) + ★ penting + cari. Halaman Event → "Dokumentasi & berkas" untuk link folder dokumentasi acara. Hanya tautan, berkas tetap di Drive/Canva.
- ✅ **Pengingat Bayar** (D-128, 2 Nov): Pembelian → Pengingat Bayar — tagihan rutin (wifi, listrik, air, BPJS, PBJT, sewa) & sekali bayar (sewa alat, pelunasan crew, pajak) + kode bayar, rekening tujuan, PIC, foto. Sudah dibayar → rutin maju ke bulan berikutnya. Push 06.00 WIB tiap pagi mulai H-n sampai dibayar (Finance + Mas Reza + PIC). Pintasan hutang supplier & honor tim. Diuji 34/34 bersama Aset Digital.
  ⏳ Isi tagihan asli (wifi, PLN, PDAM, BPJS, PBJT) + link aset Canva/Drive — Mas Reza / Rama.
- ✅ **Penandatangan kwitansi** (D-129, 2 Nov, masukan Mas Reza): form Payment punya pilihan penandatangan (otomatis = penandatangan invoice); kwitansi lama ikut invoice-nya. "Ariz Rakhma" dobel tanpa gambar (id 3) dinonaktifkan.
- ✅ **Meterai kwitansi** (D-130, 2 Nov): detail Payment → Meterai kwitansi — pilih e-Meterai (cetak PDF → bubuhkan di portal resmi → unggah PDF hasilnya) atau Meterai tempel (cetak → tempel → kirim asli → tandai), atau Tidak perlu. Pengingat: kotak di daftar Payment, arahan di halaman cetak kwitansi, push pagi Finance — mulai payment 2 Nov. Diuji 16/16.
  ⏳ PAY-2026-0007 & 0008 (tes Mas Reza) muncul di pengingat meterai — tandai "Tidak perlu" atau hapus data tesnya saat pindah data.
- ✅ **Program Loyalti Ikut Menu Pesta** (D-131, 2 Nov): Ikut Menu Pesta → Program Loyalti. N pesanan lunas (≥ minimal) dalam X hari → hadiah (teks bebas) berlaku Y hari; kartu dihitung ulang dari riwayat; pakai hadiah di pesanan (tertulis di catatan) / tandai dipakai / batal; kartu tampil di pesanan saya. Semua angka diatur Finance/owner — belum ada program dibuat.
- ✅ **Customer per jenis & kanal + Rekanan + Partner Fee** (D-132, 2 Nov): Data Induk → Rekanan (EO/WO/MC/venue…, statistik klien/order/omzet/Partner Fee, Bayar → biaya Margin). Customer: jenis klien (tebakan dari nama) + dibawa rekanan + saring jenis/kanal + profil. Kotak Rekanan di Quotation & Invoice. Diuji 22/22.
  ⏳ Isi rekanan asli (EO/WO/MC) + tandai customer/order yang dibawa mereka — Mas Reza / sales.
- ✅ **Vendor & Supplier** (D-133, 2 Nov): Pembelian → Vendor & Supplier — kategori tetap (bahan baku, roti & kue, sewa mobil, sewa alat, venue, dekorasi, tenaga, percetakan & kemasan), alamat, IG, penilaian ★, tautan rekanan; detail: riwayat PO, nota, hutang, sewa alat di event. Peralatan event menyarankan nama vendor. Diuji 12/12.
  ⏳ Isi vendor asli (supplier bahan, MEY Bakery, sewa mobil, sewa alat makan, venue) — Mas Reza / Tya.
- ✅ **S&K Program Loyalti** (D-134, 2 Nov, kasus Mas Reza): gratis X pax (invoice dipotong, PBJT ikut), bonus barang + pilihan (lemon tea/lychee/sereh), min pax per pesanan, masa berlaku 3/6/12 bln, ditukar di pesanan berikutnya, tidak bisa digabung, teks S&K, **bonus tiap pesanan** (sampel minuman) + rekap dapur. Diuji 17/17.
  ⏳ Angka resmi divalidasi owner → buat programnya di Ikut Menu Pesta → Program Loyalti (Finance/owner).
- ✅ **Reset event dummy** (D-140, 4 Nov): tombol "Reset ke awal & pindah ke hari ini" — semua jejak tes pada 4 order dummy dibuang, kembali ke titik awal (`test_fixtures`), lalu pindah tanggal.
- ✅ **Event dummy + tombol pindah tanggal** (D-138, 4 Nov): Pengaturan company → Event dummy untuk tes — 4 order tes (kemarin lunas, hari ini lunas, besok DP, lusa belum bayar) yang tanggalnya dipindah satu tombol. Tidak ikut "Hapus semua data tes"; buang sebelum go-live (customer TES-00…03).
- ✅ **Cari Cepat + Tanya Tiska** (D-136, 4 Nov): bilah atas → "Cari data… /" (customer, dokumen, menu, harga paket/product, harga beli bahan khusus owner/finance, rekanan, vendor) + 8 pertanyaan cepat tanpa AI; "Tanya Tiska" = chat AI yang menjawab dari data (baca-saja, ikut hak akses). Diuji 22/22 dengan AI tiruan.
  ⏳ AI belum aktif: Rama bikin kunci Gemini gratis → `AI_API_KEY` di `web/.env` + Vercel. Nanti SumoPod: ganti `AI_API_KEY`, `AI_BASE_URL`, `AI_MODELS`.
- ✅ **Sesi dulu, baru menu** (D-135, 4 Nov, permintaan Rama): langkah 3 quotation/invoice → "Tambah sesi" (hari + Coffee Break/Lunch/Dinner… + jam), tiap sesi punya "Tambah dari paket / Tambah baris" sendiri; baris bisa dipindah sesi lewat chip. Tanpa sesi = alur lama. Tanpa ubah skema. Diuji di browser (desktop 1230 + HP 390), simpan belum diuji ke DB produksi.
- ✅ **Sumber order + Partner Fee di quotation** (D-137, 4 Nov): langkah 1 "Order ini dari mana?" (Langsung/Rekanan/Relasi/Repeat + isian lanjutan); Partner Fee % → perkiraan biaya di Margin quotation & invoice, tidak tercetak. Menu satuan tanpa katalog. Diuji simpan → Margin → ubah → ganti sumber (data uji dihapus). Bayar fee dari invoice hasil quotation ber-fee belum diuji ujung ke ujung.
  ⏳ Daftarkan rekanan asli (Data Induk → Rekanan) — saat ini kosong.
- ✅ **Ganti sandi login pertama bisa dilewati** (D-139, 4 Nov): tombol "Lewati, pakai sandi sekarang" di /akun-baru. Diuji akun sementara (dihapus).
- ✅ **Saran menu & harga di baris quotation/invoice** (D-141, 4 Nov): ketik nama → saran menu dapur/paket/katalog/pernah dijual + harga; kotak tambah di bawah, baris baru di bawah, tombol naik/turun terlihat. Diuji desktop + HP + simpan (data uji dihapus).
- ✅ **Langkah 3 dirapikan** (D-142, 4 Nov): form selebar penuh (total & Simpan di bilah langkah atas), baris ringkas, centang pajak dilipat, sisipkan baris di tengah, urutan sesi bisa dinaik-turunkan. Diuji laptop 1230 + HP 390.
- ✅ **Popup cek rekap sebelum simpan** (D-143, 4 Nov): Simpan/Enter → rekap customer, asal order, acara, menu per sesi, angka; yang wajib kurang mengunci simpan. Diuji laptop + HP + simpan sungguhan (data uji dihapus).
- ✅ **Panel langkah kiri + chip lompat baris + sorot baris pindah** (D-155, 12 Nov): di form quotation/invoice menu aplikasi otomatis ciut, langkah jadi panel kiri berisi ringkasan & daftar baris (klik = lompat); HP: bilah atas ramping + chip baris; naik/turun baris → layar ikut, baris menyala, notifikasi nomor baru. Diuji laptop 1230 + HP 390 di INV-2026-0074 (tanpa simpan).
- ✅ **Kolom Day/Qty/Pax/Vol./Harga Satuan + alat cepat panel kiri** (D-157, 12 Nov): "Pengali tambahan" dihapus (= Qty); panel kiri: seret-lepas, naik/turun/duplikat, + Tambah baris; total & Simpan di dasar panel kiri (bilah bawah hanya HP). Diuji di INV-2026-0074 tanpa simpan.
- ✅ **Urutan rincian isi + kategori menu dari form** (D-159, 12 Nov): isi baru otomatis di tempat kategorinya (starter → sup → nasi → lauk → condiment → dessert → minuman), naik/turun & seret per isi, chip Pilih kategori / + Daftarkan ke menu (tersimpan di data menu), Kategori wajib di form Menu. Diuji end-to-end, menu uji dihapus.
  ⏳ 74 menu belum berkategori — dicicil dari form quotation/invoice atau Menu → saring "Tanpa kategori".
- ✅ **DATA LAMA SUDAH DIPINDAH — Tiska Ops dipakai sungguhan sejak 10 Nov 2026 ±16.22 WIB** (D-144). Mesin wizard D-107 dicocokkan ulang dulu: aplikasi lama menambah `updated_by` di quotations/invoices (dulu akan terbuang diam-diam → kolom ditambah aditif `scripts/tambah-diubah-oleh.mjs`, dipetakan, kolom lama tanpa tempat kini membatalkan proses); tabel baru ikut dibersihkan (partner_fees, retail_orders, loyalty_redemptions, test_fixtures). Gladi (rollback) 2× lalu jalan sungguhan. Hasil: 61 customer (tanpa gabung — keputusan Rama), 23 quotation, 72 invoice Rp730.458.825, 69 payment Rp636.614.801; verifikasi independen 29.450 sel di 14 tabel = DB lama, 0 beda. Dummy terhapus semua (DEMO-xx, tes Reza/Rahma, TES-00…03 + potret reset, PR/opname/kirim pricelist uji). Master tidak disentuh (28 akun, resep, bahan, paket, menu, alat, ulang tahun, rekanan). Uji hitung ulang + laporan/piutang/dasbor/Excel 31/31 lulus ke data asli; halaman produksi dicek desktop 1230 + HP 390.
  Cadangan: bucket `cadangan/pindah-data-2026-11-10T09-22-28-630Z.json` (yang dihapus) + `~/Proyek/TISKA OPS/cadangan-db/sebelum-pindah-data-2026-11-10-LENGKAP.json` (90 tabel, 12.473 baris). `scripts/cadangkan.mjs` kini mencadangkan semua tabel (dulu 13), `cadangan/` masuk .gitignore.
  ⏳ Tim berhenti input di aplikasi lama (hanya untuk lihat). Wizard Pindah data lama **dikunci** (`PINDAH_DATA_SELESAI` di `lib/pindah-data-lama.ts`, permintaan Rama): aksi server menolak, halaman hanya keterangan, bagian di Company disembunyikan.
  📄 Laporan + panduan untuk atasan: `~/Proyek/TISKA OPS/panduan-tes/Pindah-Data-Tiska-Ops.pdf` (sumber `pindah-data.html`).
- ✅ **Program Loyalti diisi + invoice lama jadi stempel** (D-145, 10 Nov): 5× pesan min. 4 pax dalam 3 bulan → pilih Bonus 1 pax (pesan 4 dapat 5) atau 1 botol Serelli Tea Punch 500 ml, berlaku 30 hari. Kotak "Loyalti Ikut Menu Pesta" di detail invoice untuk menandai invoice lama. Studio Konten (sesi studio-konten-bd) sudah memakai aturan final di flyer/feed.
- ✅ **Milestone A permintaan Mas Reza: RAB → estimasi & realisasi Margin** (D-146, 10 Nov). Belanja (PR) → **PR baru** (tujuan event / stok gudang) + kategori per baris
  (Bahan baku / Bunga & Dekorasi / BBM / E-toll / Lain-lain) + harga perkiraan untuk baris non-bahan. PR diajukan → estimasi masuk Margin invoice event; nota/terima PO →
  realisasi di baris yang sama; halaman PR menampilkan "Masuk ke Margin event" (estimasi, realisasi, selisih). Panel Margin: kolom Selisih + Total + peringatan estimasi dobel.
  Rekap event tidak lagi menulis baris bahan (anti dobel). Uji: 550 unit + `scripts/biaya-rab.test.ts` (DB asli, di-rollback; dibuktikan bisa gagal). Backup sebelum migrasi:
  `cadangan/cadangan-2026-11-10T10-10-34.json`. ⏳ Belum dites klik di browser (digabung tes akhir semua milestone). ✅ **Tiya → peran Cost** (10 Nov, dijalankan setelah Rama izinkan lewat mode manual) + izin
  menu Cost: bahan, belanja, uang-muka, po, supplier, stok, kebutuhan-bahan, event, peralatan, cari, tanya, laporan-margin (+ biaya-sewa bawaan). Dicek ulang di DB.
  ⚠️ `scripts/peran-cost.test.ts` gagal: 133 izin menu belum disemai (mis. `sales:rekanan`) — masalah lama, bukan dari D-146.
  ⏳ Berikutnya: B) menu Biaya Sewa untuk Tiya (event + jenis + tanggal bayar + bukti → Margin; sewa alat di Peralatan event juga tampil di sana, satu jalur tanpa dobel),
  C) laporan mutasi stok per bahan & keseluruhan + barang keluar per event dinilai harga beli terakhir → biaya Margin (Mas Reza belum kirim contoh formatnya; dia sempat
  bingung "mutasi apa maksudnya").
- ✅ **Milestone B: menu Biaya Sewa** (D-147, 10 Nov): Pembelian → Biaya Sewa — event, jenis sewa, vendor, tanggal bayar, nominal, keterangan, foto bukti → langsung baris
  biaya aktual di Margin invoice event; batalkan beralasan menghapus barisnya. Peringatan bila sewa alat bernominal sudah ada di Peralatan event. Uji rollback DB ditambah di
  `scripts/biaya-rab.test.ts` (2/2), unit 550/550, build hijau. ⏳ Belum dites klik di browser (tes gabungan).
- ✅ **Milestone C: stok → biaya event + laporan mutasi** (D-148, 10 Nov): Stok → "Barang keluar" (pilih event, harga beli terakhir dibekukan → Margin), bahan PR "diambil
  dari stok" ikut jadi biaya event, Stok → **Laporan mutasi** (keseluruhan & per bahan, periode, unduh Excel). Uji: 553 unit + 3 uji DB rollback (`biaya-rab.test.ts`),
  build hijau. **Tes browser baca-saja** (server lokal ke DB asli, login rama, 1230 px & 390 px): PR baru, Biaya Sewa, Laporan mutasi, form Stok, Margin INV-2026-0014,
  Belanja → semua 200, tanpa error, tanpa elemen keluar layar; Excel mutasi terunduh valid. Kolom Margin dirapikan (angka tidak terpotong). ⏳ Alur yang MENULIS data
  (simpan PR/nota/sewa/barang keluar lewat klik) belum dites di browser — diuji lewat uji DB rollback; produksi masih 0 PR / 0 event / 0 stok.
  ⏳ Contoh format laporan mutasi dari Mas Reza (dia sempat bingung pertanyaannya) → sesuaikan tampilan bila beda.
- ✅ **Laporan Margin: Est. · Real. · selisih per invoice + 3 kolom Excel** (D-150, 10 Nov). Tabel Margin dirapikan untuk laptop 1230 px (semua kolom terlihat).
  Dicek di browser (server lokal → DB asli, baca saja): 200 tanpa error di 1230 & 390 px; Excel cocok DB (INV-2026-0014 estimasi Rp 4.815.800, realisasi kosong).
  Baris kecil "Est. · Real." belum bisa dilihat dengan data asli karena belum ada realisasi sama sekali. ⚠️ Temuan lama: daftar Invoice & Quotation lebih lebar dari layar
  1230 px (±1.380 px) — kolom kanan harus digeser; belum diperbaiki.
- ⏳ **Konsep Halaman Pelanggan + Input order lama** (`docs/18-HALAMAN-PELANGGAN.md`) — menunggu persetujuan & 3 jawaban Rama (link saja vs PIN, sumber data order lama, domain). Cacat ditemukan: nomor invoice/quotation ikut bulan hari ini, bukan bulan tanggal dokumen (tahap 1 konsep).
- ✅ **Stabilisasi data asli** (D-149, 10 Nov, autopilot): pengaman uji alur (tes yang menulis ditolak di data asli), nomor invoice/quotation ikut bulan tanggal dokumen, pengingat meterai mulai saat pindah data, kartu Event dummy disembunyikan. Sapu 1.003 halaman produksi tanpa galat.
  ⏸️ Input order lama, impor Excel, Halaman Pelanggan: **ditunda** — Rama minta stabil dulu.
  ⚠️ Disk Mac sempat penuh (sisa 264 MB, swap 9 GB): cache npm dibersihkan (+6 GB). Downloads 36 GB tidak disentuh.
  🔧 Nomor kwitansi ikut bulan tanggal bayar (dulu bulan dibuka). Sapuan halaman 10 Nov sempat memberi 69 payment lama nomor KWT/TC/2611/001–069 (nomor dibuat saat kwitansi pertama dibuka) → dikosongkan lagi; PAY-2026-0011 kini KWT/TC/2610/001. Pelajaran: membuka /pembayaran/[id]/kwitansi MENULIS nomor — jangan disapu massal.
  ⚠️ **Tim masih menginput di aplikasi lama sesudah pindah**: Mbak Rakhma mengedit QUO-2026-0023 jam 16.42 WIB → disinkronkan ke Tiska Ops (versi terbaru, 33 baris, Rp7.854.500). Cek berkala: `node scripts/cek-selisih-data-lama.mjs` (hanya membaca; ✅ = sama). Kalau ada selisih, sinkronkan per dokumen dengan pemetaan akun D-144.
  ✅ **Sinkron 12 Nov** (D-153): QUO-2026-0014 (revisi Rp99 jt), QUO-2026-0018 (disetujui), INV-2026-0074 BRIN Rp11.235.000, biaya margin INV-2026-0056/0061 dipindah — `scripts/sinkron-dokumen-lama.mjs` per nomor dokumen (skrip cek lama per id tidak lagi bisa dipakai untuk memindah karena id bertabrakan). INV-2026-0073 = dobel INV/TC/2611/011 (sudah lunas) → tidak dipindah. ⏳ Minta tim berhenti input di aplikasi lama.
  ⏳ Event untuk acara mendatang belum dibuat (dokumen lama tidak punya event): QUO-2026-0010 CIFOR 10 Nov, QUO-2026-0022 Univ. Pakuan 11 Nov, QUO-2026-0016 GWI UK 18 Nov, QUO-2026-0011/0012 Ibu Usi 11–12 Des → "Buat event" di quotation-nya. Quotation terkirim menunggu follow-up: 0017, 0018, 0014, 0013, 0009, 0019.
- ✅ **Kartu stempel pembeli dipoles + nama "Ikut Pesan Menu Pesta" / "Menu 1/2/3"** (D-151, 10 Nov). Screenshot untuk Studio Konten di `~/Proyek/Studio Konten/brands/tiska/aset/foto/app/tiska-ops-loyalti-*.png`. PDF panduan IPMP 12 hal: `~/Proyek/TISKA OPS/panduan-tes/Panduan-Ikut-Pesan-Menu-Pesta.pdf` (sumber `ikut-menu-pesta.html`, gambar `img/ipmp/`). Data contoh (customer TES-LOY*) sudah dihapus; data asli = aplikasi lama.
- ✅ **Kwitansi dicetak di kertas A5 landscape + desain baru** (D-152, 12 Nov, permintaan atasan lewat Rama). `@page` A5 landscape tepi 0 hanya di halaman kwitansi; lembar 210×148 mm = layar = cetak = JPG. Gaya buku kwitansi (garis titik-titik, terbilang berlatar krem, kotak Rp | Jumlah besar), aksen emas logo, kotak meterai dihapus. Diuji PDF headless: KWT/TC/2611/002 & kasus terpanjang (PPh 23, Rp47,9 jt) = 1 lembar 100%. ⏳ Belum dicoba di printer fisik kantor.
- ✅ **Kwitansi: pilihan kertas A5 polos / Blanko kwitansi Tiska / A4 isi 2 + tanda tangan digital/basah** (D-154, 12 Nov). Uji cetak Mas Reza: sisi kiri ±14 mm tak tercetak HP DeskJet 2130 → tepi kiri 18 mm. ⏳ Blanko & A4 belum dicetak di printer kantor — posisi blanko dari foto, setel lewat tombol Geser isian. Panduan: `~/Proyek/TISKA OPS/panduan-tes/Panduan-Tes-Cetak-Kwitansi.pdf`.
- ✅ **Halaman cetak dua kolom** (D-156, 12 Nov): kertas kiri + panel kendali kanan untuk semua dokumen cetak; pilihan kwitansi pindah ke panel. Catatan lama: invoice bisa digeser ~58 px ke samping di HP (sudah ada sebelum perubahan ini).
- ✅ **Kwitansi: meterai di panel cetak + cap digital TISKA + area e-meterai** (D-158, 12 Nov). Kolom `signatories.signature_has_stamp` (Ariz = true). ⏳ Belum ada pengaturan di layar untuk menandai penandatangan baru yang gambar ttd-nya sudah memuat logo — ubah lewat skrip/DB bila perlu. e-Meterai tetap dibubuhkan di portal resmi (tidak bisa ditempel sebagai gambar).
- ✅ **Kwitansi: pilih penandatangan langsung di panel cetak + kertas terakhir diingat per komputer** (D-160, 12 Nov).
- ✅ **Form quotation/invoice: galat menunjuk tempatnya + baris kosong dibuang + Urungkan/Ulangi selalu terlihat** (D-184, 16 Nov). Penyebab keluhan Rama: baris kosong 'Baris baru' di akhir.
- ✅ **Unduh PDF langsung di semua halaman cetak** (D-185, 16 Nov): `app/api/pdf` (Chrome di server). Kalau Vercel gagal membuka Chrome → cek log fungsi `/api/pdf`; jalan cadangan tetap tombol Cetak ke printer → Save as PDF.
- ✅ **Desain invoice, quotation & kwitansi premium** (D-186, 16 Nov): kop + garis emas, panel acara krem, tabel bergaris (horizontal jelas, vertikal tipis), pita TOTAL navy. Isi & angka tidak berubah.
- ✅ **Sesi jadi judul kelompok di tabel quotation/invoice** (D-187, 16 Nov). Belum ada dokumen asli bersesi >1 — diuji dengan data contoh.
- ✅ **Tanggal acara bercelah → tombol isi tanggal di antaranya; jumlah tamu di Retail** (D-188, 16 Nov). ⏳ INV/TC/2611/023 (FPTI) masih 2 tanggal — tim membetulkan sendiri lewat Ubah bila memang 15–19 Nov.
- ✅ **Susunan menu kiri baru** (D-189, 18 Nov): Dashboard → Transaksi (Customer, Quotation, Invoice, Payment) → Pesanan → Operasional → Laporan → Data Induk (+Lead). Halaman awal lewat `URUTAN_AWAL`. ⏳ Next 16.4.3 → 16.4.6 (2 celah sedang di fitur 'use cache' yang tidak dipakai) & npm audit 32 temuan di alat bantu — belum dikerjakan, tunggu Rama.
- ✅ **Halaman Customer dirapikan** (D-190, 18 Nov): tab saringan jenis + segmen kanal, inisial di tabel; popup tambah/ubah customer 880px dua kolom, tidak setinggi layar lagi.
- ✅ **Popup maks. tinggi layar − 6rem** (D-191, patokan Rama), **isian rupiah seragam + NPWP polos** (D-192), **pilihan cepat periode** Laporan Penjualan & Mutasi Stok (D-193). Riset komponen: `docs/20-RISET-KOMPONEN-UI.md`. ✅ Daftar Payment: saring periode & cara bayar, centang → cetak kwitansi / 2 kwitansi di 1 A4 (D-196, Dice UI tidak dipasang — alasannya di D-196). ✅ Tabel Laporan Penjualan muat di laptop kantor (D-195). ✅ Tes tidak lagi kadang gagal (iat/exp sesi, batas waktu 20 dtk); ✅ Compliment: centang 'Sebagai compliment' di kotak Tambah menu, nilai dicantumkan di bawah TOTAL (D-197); ✅ Dari analisis data isian (D-198–D-202): dapur abaikan nomor urut + nama sering dipakai di Rapikan Menu, satuan baku, customer perlu dilengkapi, peringatan & gabung customer kembar (kembar asli BELUM digabung — tim yang memilih), tombol Pakai lagi; ✅ Kirim ke WA quotation/invoice/kwitansi = PDF saja (D-203); ✅ Isian rupiah seragam di sisa halaman (D-204); ✅ Halaman cetak: pratinjau halaman asli (pdf.js), ukuran tulisan dengan kata, Kirim ke WA selalu ada (D-205); ✅ Kirim ke WA di laptop: Aplikasi / WhatsApp Web + kartu seret, diingat per laptop (D-206; ⏳ Rama coba seret ke WhatsApp sungguhan); ✅ PDF: server dihangatkan dari halaman detail (D-207; pemakaian ulang Chrome dibatalkan — bikin PDF produksi 500 ±30 menit); ✅ Catatan di bawah menu + compliment tanpa harga di PDF + centang compliment di sebelah harga (D-208); ✅ Nilai compliment hanya di pratinjau form, tidak di dokumen klien (D-208 lanjutan, Mbak Rakhma); ✅ Section **Sewa alat** tahap 1 (D-209, `docs/21-SEWA-ALAT.md`): tabel SEWA ALAT terpisah di PDF/Excel, 'Alat yang perlu disiapkan' di lembar dapur, centang 'Disewakan ke klien' di Peralatan; ⏳ Mas Reza isi alat sewa + harganya di Peralatan; ⏳ atasan konfirmasi sewa alat PPN 11% (bawaan) vs PBJT; ⏳ tahap 2 daftar harga vendor (data J&C sudah di `data/vendor-sewa-alat/`); ✅ PDF tidak gagal lagi saat beberapa permintaan serempak mengenai server yang baru bangun (D-210, `spawn ETXTBSY`, diuji di produksi); ✅ Sewa alat jadi langkah ke-4 sendiri di navigasi form + detail quotation/invoice memisahkan alat (D-209 lanjutan); ⏳ **Rancangan alur isian** dari bedah QUO/TC/2611/006 + 125 dokumen (`docs/22-ALUR-ISIAN-DOKUMEN.md`, prinsip jalan tengah kebiasaan tim & solusi aplikasi) — urutan disetujui Rama; ✅ tahap 1 (D-211): alat dari kotak Menu → Sewa alat, tombol 'Pindah ke Sewa alat', saklar PPN sewa alat per dokumen (bawaan mati, Mas Reza: pilihan seperti PB1); ✅ tahap 2 (D-212): langkah 5 'Catatan untuk dapur & tim' (kolom kitchen_notes; kotak paling atas di PO to Kitchen, tidak di dokumen klien) + 'Keterangan menu' dibedakan + tombol pindah baris 'NOTED…'; ✅ D-213: 8 baris alat yang terlanjur di Menu (QUO 832 + 4 invoice) dipindah ke Sewa alat, angka tidak berubah (regresi hijau); baris 'NOTED' QUO 832 dipindah ke Catatan untuk dapur & tim atas perintah Rama (D-214); ✅ tahap 3 (D-215): layanan nominal + keterangan, Layanan & biaya satu langkah, tombol 'Pindahkan ke bagian Layanan' + D-216: 38 dokumen lama (23 quotation + 15 invoice lunas) dipindah dari Biaya tambahan ke Layanan, angka tetap; 7 invoice dilewati (4 belum lunas karena dasar PPh, 2 dua baris layanan, 1 batal); ✅ tahap 4 (D-217): 'Salin ke hari berikutnya' + judul Sesi bergaya tim ('[DAY n] Minggu, 25 Oktober 2026 · BREAKFAST · 07.00 WIB ready to serve'); ✅ tahap 5 (D-218): 'Simpan ke daftar alat' (kategori ditebak, harga hanya peran keuangan, tanpa dobel); semua 5 tahap rancangan `docs/22` selesai; 4 invoice belum lunas sengaja tidak dipindah layanannya (Rama); ✅ D-219 'Order ini dari mana?' kartu berikon + centang; ✅ D-220 perbaikan gambar lembar dapur/DO/BAST putih saat Kirim ke WA/JPG (sejak D-205; diuji Android & iPhone); ✅ D-221 modul cetak dimatangkan: gambar selalu ukuran penuh di semua ukuran tulisan, pengaman batas kanvas iPhone, kunci kembar lembar dapur; matriks uji HP+desktop hijau; ✅ Next 16.4.3 → 16.4.6 live 18 Nov siang (D-194, diuji di produksi termasuk Unduh PDF).
- ✅ **Pricelist: Kirim PDF ke WA + link Canva** (D-229, 24 Nov). ⏳ Link Canva tiap pricelist belum diisi — Rama/tim isi lewat Pricelist → detail → Ubah → Link desain Canva.
- ✅ **Layar Dapur Tahap 1 — baca invoice** (D-230, 26 Nov): layar kini membaca pesanan dari invoice (dulu hanya Event: 8 dari 101 invoice), baris berhari-hari dipilih per tanggal dari judulnya, catatan dapur & catatan menu tampil, tanda koneksi putus, layar tetap menyala, pesanan besok, ding-dong + Tes suara. ⏳ Halaman **Kontrol Dapur** (operator) + rencana masak format Mbak Rita: rancangan di `docs/23-LAYAR-DAPUR-KONTROL.md`, menunggu persetujuan Rama. ⏳ Kebutuhan Bahan & PR masih membaca Event saja (sama butanya) — perlu dipindah ke `lib/pesanan-dapur`.
- ✅ **Layar Dapur mode TV** (D-231, 26 Nov): TV/laptop = papan produksi biru indigo berhalaman (huruf vh, angka limau besar, sesi jadi judul, ganti halaman 20 dtk); HP = daftar. ⏳ Menunggu nilai Rama setelah dibuka di laptop.
- ✅ **Kontrol Dapur MVP** (D-234, 27 Nov): Operasional → Kontrol Dapur — status tiap TV, Tahan/Next/Prev, Umumkan (+ulangi), running text. ⏳ Berikutnya: bicara langsung (WebRTC), rencana masak format Mbak Rita (jam siap/berangkat, progres), slide di luar jam masak. Catatan biaya: polling 6 dtk ±430 rb panggilan/bulan per TV 24 jam.
- ✅ **Pesan suara ke dapur** (D-235, 27 Nov): Kontrol Dapur → Bicara ke dapur (rekam ≤1 menit → diputar di TV sesudah ding-dong, jeda ≤8 dtk). ⏳ Sambungan langsung (WebRTC) menyusul.
- ✅ **Mode santai TV** (D-236, 27 Nov): hari tanpa pesanan → Agenda 7 hari, Persiapan besok, Ulang tahun, slide Tiska. ⏳ Slide pengumuman/kampanye yang diatur dari Kontrol Dapur menyusul.
- ✅ **Rencana masak format Mbak Rita** (D-237, 27 Nov): Kontrol Dapur → tab Rencana masak (draf dari invoice, Salin ke WA, Simpan) → TV slide Jadwal (Sekarang/Berikutnya/Kloter) + pengingat suara per langkah. ⏳ Salin ke WA belum teruji di browser sungguhan (Chrome headless menolak clipboard) — Rama coba sekali. ✅ Suara TTS (D-238): TV memilih suara paling natural (Edge Gadis/Ardi Natural → Google → sistem), chip suara di Kontrol Dapur. ✅ Diuji Rama di Edge 27 Nov: suara bagus, atasan suka → TV dapur dibuka di Microsoft Edge.
- ✅ **Mesin Jadwal Masak M1** (D-239, 27 Nov, `docs/24-MESIN-JADWAL-MASAK.md`): Operasional → Jadwal Masak — jadwal per pesanan per tanggal, garis waktu harian, tanda Pesanan berubah, kartu di detail invoice/event, TV berlabel pesanan. ⏳ M2 hitung mundur otomatis butuh 5 angka dari Mbak Rita/kepala dapur (docs/24 §7).
- ✅ **Sorotan layar penuh saat langkah jadwal mulai** (D-240) · tombol **Buat jadwal** jelas di kartu & halaman kosong (Buat jadwal otomatis / Isi sendiri) · kartu pesanan satu menu per baris. ✅ **Jadwal gabungan** (D-242): pesanan kecil sehari dijadwalkan sekaligus format Mbak Rita; draf 27 Nov sama persis dengan jadwal aslinya; peringatan invoice tanpa tanggal acara di papan. ⚠️ Data: invoice Ibu Mila INV/TC/2611/038 tanpa tanggal acara & jam; pesanan TekMet 27 Nov belum ada di aplikasi — tim yang melengkapi.
- ✅ **Tombol mata** (D-241) di samping Tanya Tiska: semua 'Rp …' jadi 'Rp ******', diingat per perangkat.
- ✅ **Jadwal Tim loading set-up & service** (D-243): Event → Tim & kirim → pesan WA format Mbak Ari (H-1 set-up, service, PIC Sales TC, catatan perlengkapan, kloter satu orang), kloter H-1, salin tim antar kloter. ✅ **Tugaskan driver dari Pengiriman** (D-244). ✅ **Persiapan acara besar H-n** (D-245): Event → tab Persiapan (target lipat box harian + progres +50/+100, agenda tim, pesan WA), TV slide Target hari ini. ✅ **Jadwal gabungan per 100 box + Sesi Masak-2 bertotal** (D-246). ✅ **Pengingat kelengkapan pesanan** (D-247): notifikasi 17.00 ke owner/admin/kepala dapur + ringkasan & chip di Jadwal Masak. ⚠️ Belum ada akun yang mengaktifkan Notifikasi HP (/notifikasi) — Mbak Ari, Rama, kepala dapur perlu menekan 'Aktifkan notifikasi' di HP masing-masing. Semua rekomendasi docs/25 (#1–#5) selesai. Rama: fitur Mbak Ari dikenalkan setelah matang — jangan dulu disosialisasikan. ⚠️ Tim belum pernah memakai kloter/penugasan (0 baris) — perlu dikenalkan ke Mbak Ari.
- ✅ **Kirim ke WA dari kit brand** (D-228, 24 Nov).
- ✅ **Logo sponsorship ber-® + foto profil WA/IG** (D-227, 24 Nov): di tab Logo & brand; dibuat ulang lewat `python3 scripts/buat-logo-turunan.py` bila logo resmi berganti.
- ✅ **Aset Digital → tab Logo & brand** (D-226, 24 Nov): unduh 6 logo resmi ® (PNG + ZIP), warna (ketuk = salin), huruf, aturan pakai, tagline. ⏳ Belum ada: logo vektor (SVG/AI) — kalau ada di Drive "LOGO TISKA", tambahkan ke `public/brand/unduh/` + `lib/kit-brand.ts`.
- ✅ **Alat & kain gudang Tya masuk Peralatan** (D-225, 24 Nov): 53 alat milik Tiska (bukan sewa ke klien), kategori baru Alat dapur & Angkut & simpan. ⏳ Tya: isi jumlah lewat Hitung Awal; jawab 6 nama "Perlu dicek" (Insert, Jak Tray, Schall Stainless, Cintung, Cover Full Leigh, Thinwall).
- ✅ **Catatan di bawah sub-item** (D-224, 20 Nov): tombol catatan per isi di form quotation/invoice → miring di dokumen, dapur, Excel, detail. Sekalian: pax sub-item kini ikut tersimpan.
- ✅ **Excel Laporan Penjualan untuk Mas Reza** (D-222, 20 Nov): lembar baru Rincian penjualan (per menu, kolom sesuai permintaan Reza + Jenis/Dasar pajak), Per pelanggan, Per bulan; total ikut saringan. "Tanggal pesanan" = tanggal acara/kirim (dikonfirmasi Rama). Lembar Sewa alat terpisah (D-223): baris bernama "sewa" yang diketik sebagai menu (INV-2026-0013) ikut terhitung sewa, data invoice tidak diubah.
- ✅ **Rapikan data 13 Nov** (D-170): 74 menu tanpa kategori diisi (sekarang 261/261); sisa dummy data induk dihapus (menu/resep/paket/product "Test Reza", kendaraan "DEMO - Grandmax Putih", akun tes_demo & ujitmp_form). ⚠️ Daftar **Kendaraan kini kosong** → isi kendaraan asli Tiska sebelum membuat kloter. Cek aplikasi lama: `node scripts/cek-selisih-data-lama.mjs` (per nomor dokumen). PDF IPMP 13 hal, halaman driver = screenshot asli.
  ℹ️ Kembar dibiarkan: Telkomsat (CUST-0004/0010/0033), Meet The Bride (0017/0018/0035), Otsuka/Pocari (0003/0044/0046), Mona (0011/0039). Akun `tes_demo` & `ujitmp_form` (nonaktif) tetap ada.
  ⏳ Menu dapur belum punya harga jual — harga baru tersaran setelah pernah dijual / ada di katalog / lewat paket. Kalau mau harga per menu resmi: tambah kolom harga jual di master menu (belum dibuat, tunggu keputusan Rama).
- ✅ **Gabung resep & bahan kembar** (D-123, 29 Okt): Rapikan Menu → tab Resep kembar (49 kelompok) & Bahan kembar (37). Bahan hanya bila satuan pakai sama; semua rujukan (resep, PR, nota, PO, stok, opname, harga) pindah; pemakaian tanggal sama dijumlahkan. Diuji 10/10 + cek DB.
- ✅ **Kebutuhan Bahan: peringatan order belum dijadwalkan** (29 Okt, laporan Pak Reza): quotation disetujui di tanggal itu tanpa event/jadwal kirim → kotak kuning + tombol Buat event / Buat jadwal kirim. Penyebab kedua laporan yang sama: isi paket PR-06 memakai menu kembar tanpa resep (Nasi Putih, Tumis Buncis-Jagung Semi, Sambal (Sambal Bawang), Buah (Jeruk Medan Premium), Kerupuk (Finna Sachet), Es Lemon Tea / Sereh) — resepnya ada di menu/nama lain; perlu disambungkan Kepala Dapur / Pak Reza.
- ✅ **Notifikasi Finance per akun** (D-121, 29 Okt): Pak Reza tetap Admin (semua halaman); centang "Terima notifikasi Finance" di form User (nyala untuk reza) — sebelumnya notifikasi Finance tidak sampai ke siapa pun karena tidak ada akun berperan Finance.
- ✅ **Pindah data lama — wizard** (D-107, 27 Okt): Company → Pindah data lama. 5 langkah: apa yang dihapus/diambil → cocokkan akun → penandatangan → customer kembar → Coba dulu (tidak disimpan) → ketik PINDAHKAN → jalan. Satu transaksi + cadangan otomatis (bucket `cadangan`) + pembuktian jumlah & total.
  Uji coba mesin ke DB asli (mode coba, di-rollback): 38 customer (3 digabung), 12 quotation, 45 invoice Rp517.448.475, 45 payment Rp478.941.301 = DB lama; DB tidak berubah.
  🔧 29 Okt: peringatan palsu "Data lama sudah pernah dipindah" dibetulkan — dulu cukup kode customer sama (CUST-0001 dst. dipakai kedua aplikasi), sekarang kode + nama harus sama. Dicek: 9 kode bentrok, 0 nama sama → belum pernah dipindah.
  ⚠️ Belum dijalankan sungguhan (tim masih uji coba). ⚠️ Belum dites klik di browser: membuat akun admin sementara diblok pengaman — Rama coba sendiri sampai tombol "Coba dulu". 37 dari 45 invoice lama tanpa quotation → tidak bisa "Buat event" (event menempel ke quotation); semua acaranya sudah lewat kecuali yang tercantum di layar hasil.
  ℹ️ Akun lama "Tiya" (cost) tidak punya pasangan di Tiska Ops (yang ada "Tya" gudang) → wizard menawarkan pilih/kosongkan.
- ✅ **Impor user dari Excel/CSV** (D-105, 27 Okt): menu User → Impor Excel / CSV; sandi awal diketik di halaman impor (tidak di berkas), wajib ganti saat masuk; Admin/Owner tidak bisa diimpor.
- ✅ **Peta Alur** (D-104, 20 Okt): menu Panduan → Peta Alur — flowchart kanvas 24 langkah, sorot per alur, klik kartu → penjelasan + Buka menunya. Perbarui `lib/peta-alur.ts` bila alur berubah.
- ✅ **Siap uji coba seluruh tim** (20 Okt): 9 akun tim dibuat (sarinah · yoga, sukir, asep · nung, mul, agil · tya, sur; sandi awal bawaan, wajib ganti saat masuk — sandi tidak ditulis di repo). **Panduan & Daftar Tes v2** (44 hlm, per peran, 13 skenario, data yang perlu diisi dengan angka DB per 20 Okt) di `~/Proyek/TISKA OPS/panduan-tes/Panduan-Tes-Tiska-Ops-v2.pdf` (sumber `panduan.html`; v1 di `arsip-v1/`).
  ⚠️ Selama uji coba `rama`, `reza`, `rahma` = **admin** (Rama 20 Okt: akses semua halaman). Notifikasi khusus Finance & sales pemegang event tidak sampai ke mereka. Setelah uji coba: reza → finance, rahma → sales (tercantum di PDF).
  ⏳ Berikutnya: 3.7b Daily Market (uang muka Pak Sur + belanja + foto nota, saldo tidak boleh minus), 3.7c PO tempo & hutang dagang.
- ✅ **Jadwal persiapan dapur otomatis (Operasional), Delivery Order per kloter, menu Pengiriman retail** (D-076–D-078).
- ✅ **Paket pilihan per kategori: 404 paket buffet/coffee break/wedding/stall dari pricelist 2026 + pemilih menu di quotation** (D-082). Perlu konfirmasi Rama: tafsiran di daftar ragu (D-082), harga nett FV/WD vs PBJT.
- ✅ **Peringatan harga nett + tombol matikan PBJT/layanan; penyunting kategori paket di layar** (D-083, D-084). Keputusan sementara daftar ragu pricelist dicatat di D-083 — tunggu koreksi Rama.
- ✅ **HPP paket pilihan dari menu yang dipilih + 273 pilihan disambungkan ke menu lewat resep** (D-086). Sesi paralel tiska-ops-ca mengerjakan Fase 3.8 Gudang (D-087+); koordinasi lewat SendMessage.
- ✅ **Kebutuhan Bahan & PR memahami isi paket pilihan buffet** (D-095).
- ✅ **Layar Dapur per dapur (masak / pastry & bersih)** (D-097). Perlu: kepala dapur mengisi kolom "Dapur" tiap menu (sementara ditebak dari kategori).
- ⏳ Desain v2 berikutnya: sisa yang belum sesuai referensi: tampilan HP tim lapangan (Beranda/Jadwal saya) & Layar Dapur dibiarkan (dirancang khusus pengguna 50+ / TV).

## Backlog wajib sebelum tim memakai aplikasi
- ✅ Wizard login pertama (D-034) — selesai 15 Okt.
- ✅ Akun uji: reza (finance), rahma (sales), bimo (owner), rita (owner), sandi default + wajib ganti saat login pertama.

## Langkah berikutnya (rencana awal)
**Fase 1.1 — Bahan & resep** (`docs/04-ROADMAP.md`): tabel ingredients/prices/recipes, skrip impor DRY-RUN dari `data/bahan.csv` & `data/resep.csv`
(ingat: menu dikenali dari KODE — "Tumis Kacang Panjang" ada dua; pembulatan HPP Ayam Kodok 4.882,41 vs 4.882,42 perlu diputuskan).

## Langkah Fase 0 (arsip)
1. **0.1 Audit & backup**: clone repo, baca `web/` (CLAUDE.md, AGENTS.md, schema, lib, scripts, workflow), tanya Rama akun
   GitHub/Vercel/Supabase yang dipakai → tulis `deploy.md` & `accounts.md`, jalankan backup, laporkan kondisi (tes, build).
2. **0.2 Rapikan repo**: rencana memindah Laravel lama (tanya dulu), taruh paket dokumen ini, cek workflow deploy.
3. **0.3 Fondasi peran & pengaturan**.

## Catatan untuk sesi berikutnya
- Repo basis & referensi publik → ingatkan Rama menjadikan private.
- Lampiran besar (PDF pricelist 81 MB) jangan di-commit; simpan di penyimpanan privat, catat lokasinya di sini.
- Brief WA asli & aturan format: `docs/07-BRIEF-TEMPLATES.md` — generator wajib dites terhadap contoh asli.
- 29 Okt 2026 (9cf5b8c, live): halaman bahan — harga yang diketik di kartu Harga kini ikut tersimpan saat menekan "Simpan data bahan" (sebelumnya hanya lewat "Catat harga baru"; laporan Reza, Gcs-334). Data Gcs-334 "Beras Rakyat (reza)" masih tanpa harga dan konversinya tersimpan 25 Kilogram = **3325 Liter** — kemungkinan salah ketik, tunggu konfirmasi Reza sebelum harga dicatat.
- 12 Nov 2026 (D-163): nama vs jenis acara (`event_category`), satu kotak tambah isi (cari dulu, nama baru terakhir), S&K tampil bernomor rapi, indentasi gantung isi bernomor, chip jatuh tempo dihapus. Menunggu: kontak CC terpisah (nama + no. HP), kartu "Daftarkan ke menu" (nama Inggris/keterangan) belum dijawab Rama.
- 12 Nov 2026 (D-164): popup cek sebelum simpan dirombak (lebar, bergaris, tabel menu, dua kolom customer/acara).
- 12 Nov 2026 (D-165): kontak CC terpisah (nama + HP) & kartu "Daftarkan ke menu" (nama Inggris, keterangan, cek menu mirip, kategori dropdown).
- 12 Nov 2026 (D-166): dropdown kategori menu & jenis acara diganti PilihDropdown (rapi, dikelompokkan).
- 12 Nov 2026 (D-167): panel cari menu ala Spotlight untuk tambah isi; PilihCari dirapikan (↑↓, centang).
- 13 Nov 2026 (D-168): S&K di detail invoice/quotation tampil bernomor rapi dengan pemisah bagian.
- 13 Nov 2026 (D-169): detail quotation — tabel menu selebar halaman, kartu Customer/Rekanan/Pengiriman di atasnya.
- 13 Nov 2026 (D-171): **Pesanan & Event = pusat operasional** — menu paling atas, progres per pesanan, detail bertab (Ringkasan/Menu/Tim & kirim/Dokumentasi/Riwayat), pengingat quotation disetujui yang belum dibuatkan event. ⏳ Tahap 2 yang disetujui Rama: penanggung jawab kantor per event (kolom baru, aditif) + saring "Pesanan saya". ⚠️ Events produksi masih 0 → tim perlu menekan "Buat event" untuk 8 pesanan mendatang.
- 13 Nov 2026 (D-172): tahap A lega di seluruh aplikasi (judul bagian, .kartu, tab pil, angka uang tidak terpotong). ⏳ Tahap B: detail Quotation & Invoice bertab.
- 13 Nov 2026 (D-173): detail Quotation & Invoice bertab (Ringkasan / Rincian & harga / Syarat / Foto). ⏳ Berikutnya bila Rama setuju: detail Customer, Payment, Dashboard, form Quotation/Invoice baru.
- 13 Nov 2026 (D-175): penanggung jawab kantor per event + saringan Pesanan saya; 8 event dibuat dari quotation disetujui; favicon Tiska. ⏳ Berikutnya: detail Customer & Payment bertab.
- 13 Nov 2026 (D-176): detail Customer bertab (Ringkasan / Mutasi piutang) + perbaikan hitungan pesanan invoice lama; detail Payment dirapikan.
- 13 Nov 2026 (D-177): Dashboard dirombak bawah (pesanan 7 hari + prioritas tagih + dokumen terbaru bertab). ⏳ Sisa: form Quotation/Invoice baru (berisiko angka, uji regresi hitungan wajib).
- 13 Nov 2026 (D-178): form Quotation/Invoice — S&K panjang dilipat jadi cuplikan. Rangkaian halaman lega (D-171–D-178) selesai.
- 13 Nov 2026 (D-179): form Menu — kolom Nama Inggris & Keterangan bisa diubah.
- 16 Nov 2026 (D-180): semua popup jadi lembar bawah di HP & bisa digulir (form Customer baru tidak mentok lagi), keyboard Android mulus, daftar Customer di HP jadi kartu.
- 16 Nov 2026 (D-181): HP — ukuran huruf ringkas (peran kantor), popup form desktop 672px.
- 16 Nov 2026: rancangan menu **Cetakan** (katalog 14 desain Canva, stok, pengajuan dari dapur/pesanan, teks WA Oke Print, generator PDF nama menu native) di `docs/19-CETAKAN.md` — menunggu persetujuan Rama sebelum Milestone 1.
- 16 Nov 2026 (D-182): menu **Cetakan** tahap 1 — katalog 14 desain + 30 varian bergambar, susun pesan WA ke Oke Print. ⏳ Berikutnya tahap 2: stok + Minta cetak untuk dapur.
- 16 Nov 2026 (D-183): Cetakan tahap 2 — stok di rak + Minta cetak (dapur/kepala dapur/sales) + tab Permintaan + notifikasi. ⏳ Uji alur dapur dengan akun dapur asli; tahap 3: No. Order, invoice & bayar Oke Print.
- 4 Des 2026 (D-248): grup menu **Website** — SEO & GEO (Search Console, peringkat + AI Overview via SerpApi, indeks, cek teknis; cron 06.30 WIB → `seo_checks`) + Artikel website (jadwal panduan tiskacatering.com/panduan, tombol Tahan). ✅ Kunci terpasang 4 Des 2026 (Vercel production + `web/.env`): `GSC_SA_KEY` (base64 JSON service account `tiska-ops-seo@tiska-seo.iam.gserviceaccount.com`, proyek Google Cloud `tiska-seo` akun catering.tiska, user **Full** di properti `sc-domain:tiskacatering.com`), `PSI_KEY`, `SERPAPI_KEY` (Free 250/bln). Putaran pertama sukses: 8 teknis, 63 indeks (28 terindeks), 30 peringkat. Jangan pakai `npm run db:tarik` untuk menambah model (merusak relasi yang dinamai manual) — tempel blok model manual lalu `npx prisma generate`.
- 4 Des 2026 (D-249): SEO & GEO → **Minta Google mampir** melacak Minta pengindeksan Search Console — jatah 10/hari, giliran dari sitemap, Buka/Tandai/Batalkan, daftar 'sudah diminta' + status Google. Tabel `website_index_requests` sudah dibuat di DB produksi.
- 7 Des 2026 (D-250): riset & rancangan **Cuti Karyawan Kantor** (permintaan Mas Reza; kitchen & captain belum ikut karena libur mengikuti orderan; hari kerja per orang, mis. Mbak Rakhma Senin–Rabu) di `docs/26-CUTI-KARYAWAN.md` — menunggu jawaban Mas Reza atas 9 pertanyaan + usulan bawaan di bagian 6. Belum ada kode.
- 7 Des 2026: **audit enam hukum desain** (Jakob/Hick/Miller/Postel/Fitts/Peak-End) seluruh aplikasi → `docs/27-AUDIT-ENAM-HUKUM-DESAIN.md` (10 prioritas + 5 paket kerja A–E). Terberat: angka desimal dibaca beda (resep "0.5" → 5), tanpa error/404/loading page, simpan tanpa tanda selesai, catatan payment tercetak di kwitansi (10/124), peringatan kloter kuning permanen (0 kloter/0 kendaraan). Belum ada perbaikan & belum uji visual (akun uji diblok pengaman, perlu izin Rama). Berikutnya: Paket A (fakta & data).
- 7 Des 2026 (D-251): **Paket A audit (fakta & data) selesai** — satu pembaca jumlah, singkatan rupiah 85rb/2jt + peringatan harga < Rp1.000, jumlah tamu toleran, kwitansi "Untuk pembayaran" terpisah dari catatan internal (kolom `payments.receipt_for` sudah dibuat di DB produksi lewat `scripts/tambah-untuk-kwitansi.mjs`), tanggal/bulan Dashboard WIB, Delivery Order jam acara & per hari. tsc, lint, 751 vitest, build hijau. ⏳ Belum uji browser (akun uji diblok pengaman — perlu izin Rama). Berikutnya: audit mendalam menu Transaksi (Customer, Quotation, Invoice, Payment) atas permintaan Rama.
- 7 Des 2026: **audit mendalam menu Transaksi + keterhubungan dokumen** (pembanding: Pusat Dokumen Tetra Ops). Laporan berisi data bisnis → disimpan di repo PRIVAT `tiska-ops-arsip/audit/28-AUDIT-TRANSAKSI.md` (repo ini publik; push laporan diblok pengaman). Rama setuju semua rekomendasi (7 Des): paket F (jaring pengaman) → G (rantai dokumen) → H (data bersih) → I (terkirim & revisi) → J (momen selesai) → K (order tanpa quotation, Nota Lunas).
- 7 Des 2026 (D-252): **Paket F audit Transaksi selesai** — konfirmasi hapus payment/invoice/quotation, builder jaga isian belum disimpan, kirim ulang kadaluarsa jujur, tanggal WIB, kwitansi PPh 23, popup customer (isian tidak hilang, nomor HP seragam + cek kembar + cari per angka), galat payment berformat rupiah. Akun uji `ujitmp_*` permanen & tersembunyi (`lib/prisma.ts`). ⏳ Uji browser dikumpulkan di akhir paket. Berikutnya: paket G (rantai dokumen).
- 7 Des 2026 (D-253): **Paket G audit Transaksi selesai (rantai dokumen)** — S&K quotation ikut ke invoice, menu Buat invoice dari quotation disetujui, customer baru dari builder, tautkan invoice lama ke quotation, toast + tautan setelah simpan, kwitansi mudah dijangkau dari payment/invoice/quotation/customer, tab Riwayat di customer, `?pelanggan=` di form baru. tsc, lint, 755 vitest, build hijau. ⏳ Uji browser dikumpulkan di akhir paket. Berikutnya: paket H (data bersih: chip rekening, rapikan ejaan rekening & nomor HP lama, cari payment).
- 7 Des 2026 (D-254): **Paket H audit Transaksi selesai (data bersih)** — chip Bank/kas, ejaan rekening disatukan (11 payment) & 21 nomor HP customer dirapikan lewat skrip (cadangan penuh dulu), pemilih customer berpiutang di atas, cari payment lewat nomor invoice/nominal + "Minggu lalu", bagian Kwitansi di form payment + teks DP/Pelunasan. tsc, lint, 759 vitest, build, smoke test headless hijau. Berikutnya: paket I (terkirim & revisi invoice).
