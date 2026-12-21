"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { PILIH_BRIEF, variabelEvent } from "@/lib/brief-event";
import { eventMiliknya } from "@/lib/event-akses";
import { jadwalTanggal } from "@/lib/jadwal-masak";
import { hariIniWib } from "@/lib/kalender";
import { TEMPLATE_BAWAAN } from "@/lib/pesan-grup";
import { prisma } from "@/lib/prisma";
import { pastikanIzin } from "@/lib/rbac";
import { teksWa } from "@/lib/rencana-masak";

/* Pusat Pesan Grup WA (docs/28 M1). Izin "pesan-grup". Tidak ada angka uang yang keluar dari sini. */

const Tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const IdEvent = z.string().regex(/^\d{1,18}$/);

export type DataPesan = {
  data: Record<string, string>;
  /** Lembar PO to Kitchen (tanpa harga) untuk dilampirkan; null bila order belum punya quotation/invoice. */
  po: string | null;
};

/** Variabel template untuk satu order (boleh tanpa order) pada satu tanggal. */
export async function dataPesan(idEvent: string | null, tanggal: string, jadwalMasak: boolean): Promise<DataPesan> {
  const sesi = await pastikanIzin("pesan-grup");
  const t = Tanggal.parse(tanggal);
  const data: Record<string, string> = {};
  let po: string | null = null;

  if (idEvent) {
    const e = await prisma.events.findFirst({ where: { id: BigInt(IdEvent.parse(idEvent)), ...eventMiliknya(sesi) }, include: PILIH_BRIEF });
    if (!e) throw new Error("Order tidak ditemukan atau bukan milik Anda.");
    Object.assign(data, variabelEvent(e, t));
    po = e.invoice_id ? `/tagihan/${e.invoice_id}/dapur` : e.quotation_id ? `/penawaran/${e.quotation_id}/dapur` : null;
  }

  if (jadwalMasak) {
    // Jadwal yang tersimpan di Jadwal Masak (docs/24): gabungan dulu, lalu jadwal per pesanan besar.
    const { pesanan, gabungan } = await jadwalTanggal(t);
    const hariIni = hariIniWib();
    data.jadwal_masak = [gabungan.rencana, ...pesanan.map((p) => p.rencana)]
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r) => teksWa(r, hariIni))
      .join("\n\n");
  }
  return { data, po };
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
export async function simpanTemplate(masuk: z.input<typeof IsiTemplate>): Promise<string> {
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
}

/** Buatan sendiri dihapus; bawaan disembunyikan (bisa ditampilkan lagi). */
export async function hapusTemplate(id: string) {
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
}

/** Bawaan kembali seperti semula (perubahan & status sembunyi dibuang). */
export async function kembalikanBawaan(kunci: string) {
  await pastikanIzin("pesan-grup");
  await prisma.message_templates.deleteMany({ where: { template_key: bawaan(kunci).kunci } });
  revalidatePath("/pesan-grup");
}

/** Bawaan yang disembunyikan ditampilkan lagi (perubahannya tetap). */
export async function tampilkanLagi(kunci: string) {
  await pastikanIzin("pesan-grup");
  await prisma.message_templates.updateMany({ where: { template_key: bawaan(kunci).kunci }, data: { hidden: false } });
  revalidatePath("/pesan-grup");
}
