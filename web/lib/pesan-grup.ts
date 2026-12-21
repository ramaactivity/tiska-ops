/* ==========================================================================
   PUSAT PESAN GRUP WA (docs/28 M1). Murni.

   Template = teks biasa + {variabel}. Variabel blok ({konfirmasi}, {jadwal_tim},
   {delivery}, {update}, {jadwal_masak}) diisi fungsi brief yang sudah dites
   (lib/brief.ts, lib/rencana-masak.ts), jadi template bawaan tetap persis format
   grup, tapi atasan bebas menambah baris di atas/bawahnya atau membuat template
   sendiri. Template bawaan bisa diubah; perubahannya disimpan sebagai baris
   message_templates dengan template_key yang sama ("Kembalikan ke bawaan" =
   baris itu dihapus). TIDAK PERNAH memuat harga: tidak ada variabel uang.
   ========================================================================== */

export type Variabel = { kunci: string; label: string; order: boolean };

/** Urutan = urutan chip di editor template. `order` = butuh order dipilih. */
export const VARIABEL: readonly Variabel[] = [
  { kunci: "tanggal", label: "Tanggal", order: false },
  { kunci: "kapan", label: "HARI INI / BESOK", order: false },
  { kunci: "pemesan", label: "Pemesan", order: true },
  { kunci: "pic", label: "PIC", order: true },
  { kunci: "hp", label: "HP", order: true },
  { kunci: "acara", label: "Acara", order: true },
  { kunci: "jam", label: "Jam acara", order: true },
  { kunci: "berangkat", label: "Jam berangkat", order: true },
  { kunci: "tempat", label: "Tempat", order: true },
  { kunci: "alamat", label: "Alamat", order: true },
  { kunci: "jumlah", label: "Jumlah tamu", order: true },
  { kunci: "menu", label: "Menu", order: true },
  { kunci: "tim", label: "Tim / orang", order: false },
  { kunci: "daftar_order", label: "Daftar order tanggal itu", order: false },
  { kunci: "konfirmasi", label: "Blok Konfirmasi Order", order: true },
  { kunci: "jadwal_tim", label: "Blok Loading & Service", order: true },
  { kunci: "delivery", label: "Blok Delivery", order: true },
  { kunci: "update", label: "Blok Update terakhir", order: true },
  { kunci: "jadwal_masak", label: "Blok Jadwal Masak", order: false },
];

const KUNCI_ORDER = new Set(VARIABEL.filter((v) => v.order).map((v) => v.kunci));

export const GRUP_CAPTAIN = "NEW Tim Captain TISKA";
export const GRUP_KITCHEN = "NEW Tim Kitchen TISKA";
export const SARAN_GRUP = [GRUP_CAPTAIN, GRUP_KITCHEN, `${GRUP_CAPTAIN} + ${GRUP_KITCHEN}`];

export type Template = {
  /** "b:konfirmasi" untuk bawaan, "t:12" untuk buatan sendiri. */
  id: string;
  /** Kunci bawaan; null = buatan sendiri. */
  kunci: string | null;
  nama: string;
  emoji: string;
  grup: string;
  isi: string;
  /** Bawaan yang sudah diubah (bisa dikembalikan). */
  diubah: boolean;
};

type Bawaan = Omit<Template, "id" | "kunci" | "diubah"> & { kunci: string };

export const TEMPLATE_BAWAAN: readonly Bawaan[] = [
  { kunci: "konfirmasi", nama: "Konfirmasi order", emoji: "🛎️", grup: `${GRUP_CAPTAIN} + ${GRUP_KITCHEN}`, isi: "{konfirmasi}" },
  { kunci: "persiapan", nama: "Jadwal persiapan", emoji: "📌", grup: GRUP_KITCHEN, isi: "{jadwal_masak}" },
  { kunci: "loading", nama: "Loading & service", emoji: "⚙️", grup: GRUP_CAPTAIN, isi: "{jadwal_tim}" },
  { kunci: "delivery", nama: "Delivery / driver", emoji: "🚚", grup: GRUP_CAPTAIN, isi: "{delivery}" },
  { kunci: "update", nama: "Update order", emoji: "‼️", grup: `${GRUP_CAPTAIN} + ${GRUP_KITCHEN}`, isi: "{update}" },
  {
    kunci: "penugasan",
    nama: "Penugasan",
    emoji: "👉🏻",
    grup: GRUP_CAPTAIN,
    isi: ["👉🏻 *PENUGASAN {kapan}*", "📆 *{tanggal}*", "", "{tim}"].join("\n"),
  },
  {
    kunci: "belanja",
    nama: "Belanja",
    emoji: "🛒",
    grup: GRUP_KITCHEN,
    isi: ["🛒 *TUGAS BELANJA {kapan}*", "📆 *{tanggal}*", "", "{tim}"].join("\n"),
  },
  {
    kunci: "meeting",
    nama: "Pengumuman / meeting",
    emoji: "📣",
    grup: `${GRUP_CAPTAIN} + ${GRUP_KITCHEN}`,
    isi: [
      "📌 *JADWAL MEETING INTERNAL TC [Perihal]*",
      "",
      "📆 *{tanggal}*",
      "⏰ *10.00 WIB-selesai*",
      "🛖 *Dapur TC*",
      "💁🏻‍♂️💁🏻‍♀️ *Peserta:*",
      "{tim}",
      "",
      "📝 *Agenda:*",
      "1. ",
      "2. ",
    ].join("\n"),
  },
  {
    kunci: "test-food",
    nama: "Test food",
    emoji: "🍱",
    grup: GRUP_KITCHEN,
    isi: [
      "🍱 *FINAL TEST FOOD [{acara}]*",
      "",
      "*Next TISKA's Food Tasting:*",
      "📆 {tanggal}",
      "⏰ *11.00-15.00 WIB*",
      "👥 *Jumlah:* … pax",
      "🛖 @OUTENTIKA by Tiska",
      "———————————————",
      "{menu}",
    ].join("\n"),
  },
  { kunci: "bebas", nama: "Pesan bebas", emoji: "✍️", grup: "", isi: "" },
];

export type BarisTemplate = {
  id: bigint;
  template_key: string | null;
  name: string;
  emoji: string;
  target_group: string | null;
  body: string;
  hidden: boolean;
};

/** Bawaan (ditimpa baris pengganti; disembunyikan bila hidden) lalu buatan sendiri. */
export function gabungTemplate(baris: BarisTemplate[]): { aktif: Template[]; tersembunyi: Template[] } {
  const ganti = new Map(baris.filter((b) => b.template_key).map((b) => [b.template_key!, b]));
  const aktif: Template[] = [];
  const tersembunyi: Template[] = [];
  for (const t of TEMPLATE_BAWAAN) {
    const g = ganti.get(t.kunci);
    const jadi: Template = g
      ? { id: `b:${t.kunci}`, kunci: t.kunci, nama: g.name, emoji: g.emoji, grup: g.target_group ?? "", isi: g.body, diubah: true }
      : { ...t, id: `b:${t.kunci}`, diubah: false };
    (g?.hidden ? tersembunyi : aktif).push(jadi);
  }
  for (const b of baris)
    if (!b.template_key)
      aktif.push({ id: `t:${b.id}`, kunci: null, nama: b.name, emoji: b.emoji, grup: b.target_group ?? "", isi: b.body, diubah: false });
  return { aktif, tersembunyi };
}

/** Variabel yang dipakai teks template. */
export const variabelDipakai = (isi: string) => [...new Set([...isi.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]))];

/** Template memakai data order → tampilkan pemilih order dan ingatkan bila belum dipilih. */
export const perluOrder = (isi: string) => variabelDipakai(isi).some((k) => KUNCI_ORDER.has(k));

const ISI_SENDIRI = "…";
const GARIS = "-------------------------";

/**
 * Kerangka format grup (screenshot Mbak Ari, 14–21 Des 2026) untuk blok otomatis yang belum ada datanya — belum pilih
 * order, belum ada kloter/driver/jadwal masak. "…" = diketik sendiri. Variabel order di dalamnya terisi bila ada.
 */
export const KERANGKA: Record<string, string> = {
  konfirmasi: [
    "🛎️ *KONFIRMASI NEW ORDER @TISKA CATERING*",
    "",
    "*Nama Pemesan:* {pemesan}",
    "*PIC:* {pic}",
    "*HP:* {hp}",
    "*Acara:* {acara}",
    "*Hari/Tgl. Kirim:* {tanggal}",
    "*Waktu Kirim:* … WIB brkt dr Julang",
    "*Jumlah:* {jumlah}",
    "*Alamat Kirim:*",
    "{alamat}",
    GARIS,
    "*ORDER:*",
    "{menu}",
  ].join("\n"),
  menu: ["🍱 *… = … box*", "1. …", "2. …", "3. …"].join("\n"),
  jadwal_tim: [
    "⚙️ *JADWAL LOADING SET-UP & SERVICE @{tempat}:*",
    "",
    "📆 *{tanggal}*",
    "⏰ *[KLOTER-1]: … WIB berangkat dr Julang*",
    "💁🏻‍♂️ *Tim:*",
    "{tim}",
    "——————",
    "⏰ *[KLOTER-2] … WIB berangkat dr Julang:* … 👉🏻 Delivery Lauk",
    "",
    "📌 *Catatan Perlengkapan Alat:*",
    "1. …",
  ].join("\n"),
  delivery: ["🚚 *Delivery order {pemesan}:* …", "⏰ *… WIB berangkat dari Julang*"].join("\n"),
  jadwal_masak: [
    "*JADWAL PERSIAPAN ORDER {kapan}:*",
    "📆 *{tanggal}*",
    "{daftar_order}",
    GARIS,
    "👩🏻‍🍳👨🏻‍🍳 *Sesi Masak-1; …:*",
    "⏰ *04.00-06.00:* Estafet masak + matang …",
    "⏰ *06.00-06.30:* Siap packing …",
    "⏰ *06.30:* Siap delivery berangkat dr Julang",
    GARIS,
    "👩🏻‍🍳👨🏻‍🍳 *Sesi Masak-2; …:*",
    "⏰ *06.00-09.00:* Estafet masak + matang semua order",
    "⏰ *09.00-09.30:* Siap packing order",
    "⏰ *09.30:* Siap delivery berangkat dr Julang",
  ].join("\n"),
  update: ["‼️ *UPDATE ke-…* — {pemesan}", "", "…", "", "_Merujuk brief Konfirmasi New Order sebelumnya._"].join("\n"),
  tim: ["1. …", "2. …"].join("\n"),
  daftar_order: ["1. …", "2. …"].join("\n"),
};

/**
 * Isi {variabel} dengan data. Variabel yang tidak dikenal dibiarkan apa adanya (kelihatan salah ketik di pratinjau);
 * variabel dikenal tanpa data → kosong. Baris yang jadi kosong karena variabel tidak membuat celah berlapis.
 */
export function isiTemplate(isi: string, data: Record<string, string>, { kerangka = false } = {}): string {
  const dikenal = new Set(VARIABEL.map((v) => v.kunci));
  // Mode kerangka (Pusat Pesan): blok kosong → KERANGKA (dua putaran: konfirmasi memuat {menu}), data order kosong → "…".
  if (kerangka) for (let n = 0; n < 2; n++) isi = isi.replace(/\{([a-z_]+)\}/g, (asli, k: string) => (KERANGKA[k] && !data[k] ? KERANGKA[k] : asli));
  return isi
    // Variabel kosong ikut membuang spasi di depannya: "*PENUGASAN {kapan}*" → "*PENUGASAN*" (WA tidak menebalkan "*… *").
    .replace(/([ \t]*)\{([a-z_]+)\}/g, (asli, spasi: string, k: string) => {
      const nilai = data[k] || (kerangka && KUNCI_ORDER.has(k) ? ISI_SENDIRI : k in data || dikenal.has(k) ? "" : null);
      return nilai === null ? asli : nilai ? spasi + nilai : "";
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Tanggal panjang ala grup: "Minggu, 20 Des 2026". */
export function tanggalGrup(t: string): string {
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${t}T00:00:00Z`),
  );
}

/** "HARI INI" / "BESOK" / "" (dipakai di judul seperti "JADWAL PERSIAPAN ORDER BESOK"). */
export function kapan(tanggal: string, hariIni: string): string {
  if (tanggal === hariIni) return "HARI INI";
  const besok = new Date(Date.parse(`${hariIni}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return tanggal === besok ? "BESOK" : "";
}

/** Emoji yang memang dipakai di grup Tiska — palet sekali ketuk di editor. */
export const EMOJI_TISKA = [
  "⏰", "📆", "🛎️", "🍱", "🥐", "🍲", "🍚", "🍢", "👉🏻", "‼️", "📌", "⚙️", "🚚", "🚐",
  "💁🏻‍♂️", "💁🏻‍♀️", "👩🏻‍🍳", "👨🏼‍🍳", "👥", "📍", "🛖", "📝", "🌻", "🧺", "🛒", "✅", "❤️", "🎄", "😉", "🙏🏻",
] as const;

/** Potongan teks sekali ketuk. */
export const POTONGAN = [
  { label: "‼️ Dadakan", teks: "‼️ *Dadakan sore ini*\n\n" },
  { label: "Garis", teks: "———————————————\n" },
  { label: "👉🏻 Catatan", teks: "👉🏻 _catatan_" },
  { label: "🪺 Pinjem alat", teks: "🪺 *Pinjem Alat:* … = … set\n" },
  { label: "🏷️ Kartu ucapan", teks: "🏷️ *Isi Kartu Ucapan:*\n" },
] as const;
