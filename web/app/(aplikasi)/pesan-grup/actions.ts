"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type HasilAksi, jagaAksi } from "@/lib/aksi";
import { PILIH_BRIEF, timEvent, variabelEvent } from "@/lib/brief-event";
import type { AnggotaTim } from "@/lib/buku-orang";
import type { DrafPesan } from "@/lib/riwayat-pesan";
import { simpanEventBaru } from "@/lib/event";
import { eventMiliknya } from "@/lib/event-akses";
import { jadwalTanggal } from "@/lib/jadwal-masak";
import { rapikanHp } from "@/lib/hitung/ikut-menu-pesta";
import { PERAN_TUGAS } from "@/lib/hitung/penugasan";
import { hariIniWib } from "@/lib/kalender";
import { TEMPLATE_BAWAAN } from "@/lib/pesan-grup";
import { prisma } from "@/lib/prisma";
import { bolehUbahEvent } from "@/lib/peran";
import { hanyaMiliknya, pastikanIzin } from "@/lib/rbac";
import { teksWa } from "@/lib/rencana-masak";

/* Pusat Pesan Grup WA (docs/28 M1–M2). Izin "pesan-grup". Tidak ada angka uang yang keluar dari sini.
   Galat untuk pengguna dikembalikan lewat jagaAksi (lib/aksi): pesan Error yang dilempar disembunyikan di produksi. */

const Tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const IdEvent = z.string().regex(/^\d{1,18}$/);

export type DataPesan = {
  data: Record<string, string>;
  /** Lembar PO to Kitchen (tanpa harga) untuk dilampirkan; null bila order belum punya quotation/invoice. */
  po: string | null;
  /** Kloter & tim order ini pada tanggal itu (panel Tim); null tanpa order. */
  tim: { kloter: { id: string; no: number; jam: string }[]; anggota: AnggotaTim[] } | null;
  /** Konfirmasi terakhir yang tercatat di Riwayat + nomor UPDATE berikutnya (Jadikan UPDATE, M3); null tanpa order. */
  riwayat: { konfirmasi: { teks: string; waktu: string } | null; updateKe: number } | null;
  /** Catatan untuk dapur & tim milik invoice/quotation order ini (M4); null bila order belum punya dokumen. */
  catatanDapur: string | null;
  /** PO to Kitchen gabungan tanggal itu (M4) — ada bila template memuat jadwal masak dan tanggal itu ada pesanan. */
  poGabungan: string | null;
};

/** Dokumen yang menjadi sumber PO & catatan dapur sebuah event — sama dengan layar dapur: invoice dulu (lewat event atau quotation-nya), lalu quotation. */
async function dokumenDapur(e: { invoice_id: bigint | null; quotation_id: bigint | null }) {
  if (e.invoice_id) return { jenis: "tagihan" as const, id: e.invoice_id };
  if (!e.quotation_id) return null;
  const inv = await prisma.invoices.findFirst({ where: { quotation_id: e.quotation_id, cancelled_at: null }, orderBy: { id: "desc" }, select: { id: true } });
  return inv ? { jenis: "tagihan" as const, id: inv.id } : { jenis: "penawaran" as const, id: e.quotation_id };
}

async function bacaCatatanDapur(d: { jenis: "tagihan" | "penawaran"; id: bigint }) {
  const r =
    d.jenis === "tagihan"
      ? await prisma.invoices.findUnique({ where: { id: d.id }, select: { kitchen_notes: true } })
      : await prisma.quotations.findUnique({ where: { id: d.id }, select: { kitchen_notes: true } });
  return r?.kitchen_notes?.trim() ?? "";
}

/** Variabel template untuk satu order (boleh tanpa order) pada satu tanggal. */
export async function dataPesan(idEvent: string | null, tanggal: string, jadwalMasak: boolean): Promise<HasilAksi<DataPesan>> {
  return jagaAksi(async () => {
    const sesi = await pastikanIzin("pesan-grup");
    const t = Tanggal.parse(tanggal);
    const data: Record<string, string> = {};
    let po: string | null = null;
    let tim: DataPesan["tim"] = null;
    let riwayat: DataPesan["riwayat"] = null;
    let catatanDapur: string | null = null;
    let poGabungan: string | null = null;

    if (idEvent) {
      const e = await prisma.events.findFirst({ where: { id: BigInt(IdEvent.parse(idEvent)), ...eventMiliknya(sesi) }, include: PILIH_BRIEF });
      if (!e) throw new Error("Order tidak ditemukan atau bukan milik Anda.");
      const dok = await dokumenDapur(e);
      catatanDapur = dok ? await bacaCatatanDapur(dok) : null;
      Object.assign(data, variabelEvent(e, t, catatanDapur));
      tim = timEvent(e, t);
      const [konfirmasi, jumlahUpdate] = await Promise.all([
        prisma.group_messages.findFirst({ where: { event_id: e.id, kind: "konfirmasi" }, orderBy: { sent_at: "desc" }, select: { body: true, sent_at: true } }),
        prisma.group_messages.count({ where: { event_id: e.id, kind: "update" } }),
      ]);
      riwayat = {
        konfirmasi: konfirmasi ? { teks: konfirmasi.body, waktu: konfirmasi.sent_at.toISOString() } : null,
        // UPDATE ke-n melanjutkan nomor tertinggi: pesan UPDATE yang tercatat atau catatan perubahan event.
        updateKe: Math.max(jumlahUpdate, e.event_changes[0]?.change_no ?? 0) + 1,
      };
      po = dok ? `/${dok.jenis}/${dok.id}/dapur` : null;
    }

    if (jadwalMasak) {
      // Jadwal yang tersimpan di Jadwal Masak (docs/24): gabungan dulu, lalu jadwal per pesanan besar.
      const { pesanan, gabungan } = await jadwalTanggal(t);
      const hariIni = hariIniWib();
      data.jadwal_masak = [gabungan.rencana, ...pesanan.map((p) => p.rencana)]
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .map((r) => teksWa(r, hariIni))
        .join("\n\n");
      if (pesanan.length) poGabungan = `/pesan-grup/po/${t}`;
    }
    return { data, po, tim, riwayat, catatanDapur, poGabungan };
  });
}

/**
 * Order yang baru berupa invoice / quotation disetujui (belum jadi event) dipilih di langkah 2 →
 * event-nya dibuat lewat jalur yang sama dengan tombol "Buat event" (lib/event simpanEventBaru, D-257):
 * invoice ber-quotation memakai jalur quotation supaya satu order tetap satu event. Mengembalikan id event.
 */
export async function jadikanEvent(id: string): Promise<HasilAksi<string>> {
  return jagaAksi(async () => {
    const sesi = await pastikanIzin("pesan-grup");
    const m = /^([iq]):(\d{1,18})$/.exec(id);
    if (!m) throw new Error("Order tidak dikenal.");
    const oleh = BigInt(sesi.id);
    let idQuotation: bigint | null = null;
    let idInvoice: bigint | null = null;
    let pembuat: bigint | null = null;
    if (m[1] === "q") {
      const q = await prisma.quotations.findFirst({
        where: { id: BigInt(m[2]), cancelled_at: null, ...hanyaMiliknya(sesi) },
        select: { id: true, status: true, created_by: true },
      });
      if (!q) throw new Error("Quotation tidak ditemukan.");
      if (q.status !== "approved") throw new Error("Quotation ini belum disetujui klien. Ubah statusnya dulu di halaman Quotation.");
      [idQuotation, pembuat] = [q.id, q.created_by];
    } else {
      const t = await prisma.invoices.findFirst({
        where: { id: BigInt(m[2]), ...hanyaMiliknya(sesi) },
        select: { id: true, status: true, quotation_id: true, created_by: true, events: { select: { id: true }, take: 1 } },
      });
      if (!t || t.status === "cancelled") throw new Error("Invoice tidak ditemukan atau dibatalkan.");
      if (t.events[0]) return t.events[0].id.toString();
      [idQuotation, idInvoice, pembuat] = [t.quotation_id, t.id, t.created_by];
    }
    if (idQuotation !== null) {
      const ada = await prisma.events.findUnique({ where: { quotation_id: idQuotation }, select: { id: true } });
      if (ada) return ada.id.toString();
    }
    if (!bolehUbahEvent(sesi.peran)) throw new Error("Order ini belum jadi event. Minta sales atau admin membuat eventnya dulu.");
    const baru = await simpanEventBaru(idQuotation !== null ? { quotation: idQuotation } : { invoice: idInvoice! }, oleh, pembuat ?? oleh);
    revalidatePath("/event");
    revalidatePath("/pesan-grup");
    return baru.toString();
  });
}

const IsiTemplate = z.object({
  /** "b:kunci" (bawaan), "t:123" (buatan sendiri), "" (baru). */
  id: z.string().regex(/^(b:[a-z-]{1,40}|t:\d{1,18}|)$/),
  nama: z.string().trim().min(1, "Nama template belum diisi.").max(80),
  emoji: z.string().trim().min(1, "Pilih satu emoji.").max(16),
  grup: z.string().trim().max(120),
  isi: z.string().max(8000),
});

const bawaan = (kunci: string) => {
  const b = TEMPLATE_BAWAAN.find((x) => x.kunci === kunci);
  if (!b) throw new Error("Template bawaan tidak dikenal.");
  return b;
};

/** Simpan template; mengembalikan id template yang tersimpan. Bawaan yang diubah disimpan sebagai baris pengganti. */
export async function simpanTemplate(masuk: z.input<typeof IsiTemplate>): Promise<HasilAksi<string>> {
  return jagaAksi(async () => {
    const oleh = BigInt((await pastikanIzin("pesan-grup")).id);
    const r = IsiTemplate.safeParse(masuk);
    if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Isi template tidak sah.");
    const { id, nama, emoji, grup, isi } = r.data;
    const kolom = { name: nama, emoji, target_group: grup || null, body: isi, updated_by: oleh, updated_at: new Date() };
    let hasil = id;
    if (id.startsWith("b:")) {
      const kunci = bawaan(id.slice(2)).kunci;
      await prisma.message_templates.upsert({ where: { template_key: kunci }, create: { ...kolom, template_key: kunci }, update: { ...kolom, hidden: false } });
    } else if (id.startsWith("t:")) {
      await prisma.message_templates.update({ where: { id: BigInt(id.slice(2)) }, data: kolom });
    } else {
      hasil = `t:${(await prisma.message_templates.create({ data: kolom, select: { id: true } })).id}`;
    }
    revalidatePath("/pesan-grup");
    return hasil;
  });
}

/** Buatan sendiri dihapus; bawaan disembunyikan (bisa ditampilkan lagi). */
export async function hapusTemplate(id: string): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    await pastikanIzin("pesan-grup");
    if (id.startsWith("b:")) {
      const b = bawaan(id.slice(2));
      await prisma.message_templates.upsert({
        where: { template_key: b.kunci },
        create: { template_key: b.kunci, name: b.nama, emoji: b.emoji, target_group: b.grup || null, body: b.isi, hidden: true },
        update: { hidden: true },
      });
    } else if (/^t:\d{1,18}$/.test(id)) {
      await prisma.message_templates.deleteMany({ where: { id: BigInt(id.slice(2)), template_key: null } });
    } else throw new Error("Template tidak dikenal.");
    revalidatePath("/pesan-grup");
  });
}

/** Bawaan kembali seperti semula (perubahan & status sembunyi dibuang). */
export async function kembalikanBawaan(kunci: string): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    await pastikanIzin("pesan-grup");
    await prisma.message_templates.deleteMany({ where: { template_key: bawaan(kunci).kunci } });
    revalidatePath("/pesan-grup");
  });
}

/** Bawaan yang disembunyikan ditampilkan lagi (perubahannya tetap). */
export async function tampilkanLagi(kunci: string): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    await pastikanIzin("pesan-grup");
    await prisma.message_templates.updateMany({ where: { template_key: bawaan(kunci).kunci }, data: { hidden: false } });
    revalidatePath("/pesan-grup");
  });
}

/* ---------- Buku Orang (docs/28 M2) ---------- */

const IsiOrang = z.object({
  /** "" = orang baru tanpa akun, "c:<id>" = orang tanpa akun, "u:<id>" = nama panggilan staf ber-akun. */
  id: z.string().regex(/^(c:\d{1,18}|u:\d{1,18}|)$/),
  nama: z.string().trim().min(2, "Tulis namanya (minimal 2 huruf).").max(100),
  hp: z
    .string()
    .trim()
    .max(30)
    .regex(/^[\d+\s-]*$/, "Nomor HP hanya angka."),
  peran: z.string().refine((p) => p === "" || Object.hasOwn(PERAN_TUGAS, p), "Peran tidak dikenal."),
  catatan: z.string().trim().max(120),
});

/** Simpan satu nama ke Buku Orang; mengembalikan kuncinya ("c:<id>" / "u:<id>"). */
export async function simpanOrang(masuk: z.input<typeof IsiOrang>): Promise<HasilAksi<string>> {
  return jagaAksi(async () => {
    const oleh = BigInt((await pastikanIzin("pesan-grup")).id);
    const r = IsiOrang.safeParse(masuk);
    if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Isian tidak sah.");
    const { id, nama, hp, peran, catatan } = r.data;
    const kolom = { name: nama.replace(/\s+/g, " "), phone: rapikanHp(hp).replace(/(\d{4})(?=\d)/g, "$1-") || null, usual_role: peran || null, note: catatan || null, active: true, updated_at: new Date() };
    let kunci = id;
    if (id.startsWith("u:")) {
      const userId = BigInt(id.slice(2));
      if (!(await prisma.users.findUnique({ where: { id: userId }, select: { id: true } }))) throw new Error("Akun tidak ditemukan.");
      await prisma.team_contacts.upsert({ where: { user_id: userId }, create: { ...kolom, user_id: userId, created_by: oleh }, update: kolom });
    } else {
      const kembar = await prisma.team_contacts.findFirst({ where: { user_id: null, name: { equals: kolom.name, mode: "insensitive" } }, select: { id: true, active: true } });
      if (kembar && kembar.active && `c:${kembar.id}` !== id) throw new Error(`"${kolom.name}" sudah ada di Buku Orang.`);
      if (kembar && id && `c:${kembar.id}` !== id) throw new Error(`"${kolom.name}" pernah dihapus — tambahkan sebagai orang baru untuk memakainya lagi.`);
      if (id.startsWith("c:")) {
        if (!(await prisma.team_contacts.updateMany({ where: { id: BigInt(id.slice(2)), user_id: null }, data: kolom })).count) throw new Error("Orang tidak ditemukan.");
      } else if (kembar) await prisma.team_contacts.update({ where: { id: kembar.id }, data: kolom }); // pernah dihapus → aktif lagi
      kunci = id || `c:${kembar?.id ?? (await prisma.team_contacts.create({ data: { ...kolom, created_by: oleh }, select: { id: true } })).id}`;
    }
    revalidatePath("/pesan-grup", "layout");
    return kunci;
  });
}

/** Orang tanpa akun disembunyikan (riwayat penugasan tetap); staf kembali memakai nama akunnya. */
export async function hapusOrang(id: string): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    await pastikanIzin("pesan-grup");
    if (/^c:\d{1,18}$/.test(id)) await prisma.team_contacts.updateMany({ where: { id: BigInt(id.slice(2)), user_id: null }, data: { active: false, updated_at: new Date() } });
    else if (/^u:\d{1,18}$/.test(id)) await prisma.team_contacts.deleteMany({ where: { user_id: BigInt(id.slice(2)) } });
    else throw new Error("Orang tidak dikenal.");
    revalidatePath("/pesan-grup", "layout");
  });
}

/* ---------- Riwayat & draf (docs/28 M3) ---------- */

const IsiCatat = z.object({
  /** Kunci template bawaan, "t:<id>" buatan sendiri, atau "update" (Jadikan UPDATE). */
  jenis: z.string().regex(/^([a-z_-]{1,40}|t:\d{1,18})$/),
  nama: z.string().trim().min(1).max(80),
  emoji: z.string().trim().min(1).max(16),
  idEvent: IdEvent.nullable(),
  tanggal: Tanggal.nullable(),
  grup: z.string().trim().max(120),
  teks: z.string().trim().min(1, "Pesannya masih kosong.").max(20000),
  cara: z.enum(["salin", "hp", "aplikasi", "web"]),
  po: z.boolean(),
});

/** Catat pesan yang disalin / dibuka di WhatsApp. Teks yang sama dari orang yang sama dalam 3 jam = satu baris. Draf dibuang. */
export async function catatPesan(masuk: z.input<typeof IsiCatat>): Promise<HasilAksi<string>> {
  return jagaAksi(async () => {
    const sesi = await pastikanIzin("pesan-grup");
    const r = IsiCatat.safeParse(masuk);
    if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Pesan tidak sah.");
    const { jenis, nama, emoji, idEvent, tanggal, grup, teks, cara, po } = r.data;
    const oleh = BigInt(sesi.id);
    const event = idEvent ? BigInt(idEvent) : null;
    if (event && !(await prisma.events.findFirst({ where: { id: event, ...eventMiliknya(sesi) }, select: { id: true } }))) throw new Error("Order tidak ditemukan atau bukan milik Anda.");
    const kembar = await prisma.group_messages.findFirst({
      where: { sent_by: oleh, event_id: event, body: teks, sent_at: { gte: new Date(Date.now() - 3 * 3_600_000) } },
      orderBy: { sent_at: "desc" },
      select: { id: true },
    });
    const kolom = { method: cara, with_po: po, sent_at: new Date() };
    const id = kembar
      ? (await prisma.group_messages.update({ where: { id: kembar.id }, data: kolom, select: { id: true } })).id
      : (
          await prisma.group_messages.create({
            data: { ...kolom, kind: jenis, template_name: nama, emoji, event_id: event, target_date: tanggal ? new Date(`${tanggal}T00:00:00Z`) : null, target_group: grup || null, body: teks, sent_by: oleh },
            select: { id: true },
          })
        ).id;
    await prisma.message_drafts.deleteMany({ where: { user_id: oleh } });
    revalidatePath("/pesan-grup", "layout");
    return id.toString();
  });
}

/** Simpan (atau buang, bila null) draf pengguna ini. */
export async function simpanDraf(draf: Omit<DrafPesan, "waktu"> | null): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    const oleh = BigInt((await pastikanIzin("pesan-grup")).id);
    if (!draf) {
      await prisma.message_drafts.deleteMany({ where: { user_id: oleh } });
      return;
    }
    if (JSON.stringify(draf).length > 60_000) throw new Error("Draf terlalu panjang untuk disimpan.");
    const body = { ...draf, waktu: new Date().toISOString() };
    await prisma.message_drafts.upsert({ where: { user_id: oleh }, create: { user_id: oleh, body, updated_at: new Date() }, update: { body, updated_at: new Date() } });
  });
}

/**
 * Catatan untuk dapur & tim (M4): disimpan ke invoice/quotation order — satu sumber untuk teks Konfirmasi, PO to Kitchen,
 * dan TV dapur. Kolom operasional tanpa angka uang, jadi boleh diubah walau dokumennya sudah terkunci untuk diubah.
 */
export async function simpanCatatanDapur(idEvent: string, teks: string): Promise<HasilAksi<null>> {
  return jagaAksi(async () => {
    const sesi = await pastikanIzin("pesan-grup");
    const isi = z.string().max(2000, "Catatan terlalu panjang (maks. 2.000 huruf).").parse(teks).trim();
    const e = await prisma.events.findFirst({ where: { id: BigInt(IdEvent.parse(idEvent)), ...eventMiliknya(sesi) }, select: { invoice_id: true, quotation_id: true } });
    if (!e) throw new Error("Order tidak ditemukan atau bukan milik Anda.");
    const dok = await dokumenDapur(e);
    if (!dok) throw new Error("Order ini belum punya quotation/invoice, jadi catatan dapur belum bisa disimpan.");
    const data = { kitchen_notes: isi || null };
    if (dok.jenis === "tagihan") await prisma.invoices.update({ where: { id: dok.id }, data });
    else await prisma.quotations.update({ where: { id: dok.id }, data });
    return null;
  });
}
