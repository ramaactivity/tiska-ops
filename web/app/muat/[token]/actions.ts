"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type HasilAksi, jagaAksi } from "@/lib/aksi";
import { checklistBerlaku, cekPulang, namaAcaraDekor } from "@/lib/dekor";
import { hariIniWib } from "@/lib/kalender";
import { prisma } from "@/lib/prisma";
import { buangFotoSetup, catatFotoSetup, tautanFotoSetup } from "@/lib/foto-setup";
import { kirimNanti } from "@/lib/push";
import { hapusBerkas, tautanUnggah, ukuranBerkas } from "@/lib/r2";

/* Checklist muat & pulang perlengkapan (docs/29 M3, D-280) — tanpa login, hanya lewat link acak per event yang dibagikan
   ke grup WA tim. Hanya mengubah isian checklist baris dekor event itu; tanpa harga apa pun. */

const Token = z.string().regex(/^[0-9a-f]{32}$/, "Link checklist tidak sah.");
const Oleh = z.string().trim().min(1, "Pilih nama kamu dulu.").max(100);
const Id = z.string().regex(/^\d{1,18}$/);

async function eventDariToken(token: string) {
  const e = await prisma.events.findUnique({
    where: { crew_token: Token.parse(token) },
    select: { id: true, status: true, first_date: true, name: true, customers: { select: { name: true } } },
  });
  if (!e || e.status === "batal") throw new Error("Event tidak ditemukan atau sudah dibatalkan.");
  if (!checklistBerlaku(e.first_date?.toISOString().slice(0, 10) ?? null, hariIniWib())) throw new Error("Link checklist ini sudah tidak berlaku.");
  return e;
}

export async function simpanMuat(token: string, oleh: string, isi: { id: string; dibawa: number | null }[]): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    const e = await eventDariToken(token);
    const nama = Oleh.parse(oleh);
    const baris = z.array(z.object({ id: Id, dibawa: z.number().min(0).max(100_000).nullable() })).max(300).parse(isi);
    const lama = await prisma.event_decor.findMany({ where: { event_id: e.id }, select: { id: true, item_name: true, qty: true, qty_loaded: true } });
    const peta = new Map(lama.map((b) => [b.id.toString(), b]));
    const ubah = baris.flatMap((b) => {
      const l = peta.get(b.id);
      if (!l) return [];
      if (b.dibawa !== null && b.dibawa > Number(l.qty)) throw new Error(`${l.item_name}: yang dibawa lebih dari ${Number(l.qty)}.`);
      const sebelum = l.qty_loaded === null ? null : Number(l.qty_loaded);
      return sebelum === b.dibawa ? [] : [{ id: l.id, dibawa: b.dibawa }];
    });
    await prisma.$transaction(
      ubah.map((b) =>
        prisma.event_decor.update({
          where: { id: b.id },
          data: b.dibawa === null ? { qty_loaded: null, loaded_at: null, loaded_by: null } : { qty_loaded: b.dibawa, loaded_at: new Date(), loaded_by: nama },
        }),
      ),
    );
    revalidatePath(`/muat/${token}`);
    revalidatePath(`/event/${e.id}`);
  });
}

const BATAS_FOTO = 3 * 1024 * 1024; // foto sudah dikecilkan di HP (lib/foto kecilkanFoto) — ±200 KB

export async function mintaUnggahFotoPulang(token: string, ukuran: number): Promise<HasilAksi<{ url: string; kunci: string }>> {
  return jagaAksi(async () => {
    const e = await eventDariToken(token);
    if (!(ukuran > 0) || ukuran > BATAS_FOTO) throw new Error("Foto terlalu besar. Coba foto ulang.");
    const kunci = `muat/${e.id}/${randomUUID()}.jpg`;
    return { url: await tautanUnggah(kunci, "image/jpeg"), kunci };
  });
}

export async function simpanPulang(token: string, oleh: string, isi: { id: string; rusak: number; hilang: number; foto: string[] }[]): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    const e = await eventDariToken(token);
    const nama = Oleh.parse(oleh);
    const baris = z
      .array(z.object({ id: Id, rusak: z.number().int().min(0).max(100_000), hilang: z.number().int().min(0).max(100_000), foto: z.array(z.string().max(120)).max(10) }))
      .max(300)
      .parse(isi);
    const lama = await prisma.event_decor.findMany({
      where: { event_id: e.id, id: { in: baris.map((b) => BigInt(b.id)) } },
      select: { id: true, item_name: true, source: true, qty_loaded: true, qty_damaged: true, qty_lost: true, return_photos: true, equipment_id: true },
    });
    const peta = new Map(lama.map((b) => [b.id.toString(), b]));
    const awalan = `muat/${e.id}/`;
    const dibuang: string[] = [];
    let rusakBaru = 0;
    let hilangBaru = 0;
    const rencana: { l: (typeof lama)[number]; b: (typeof baris)[number]; dRusak: number; dHilang: number }[] = [];
    for (const b of baris) {
      const l = peta.get(b.id);
      if (!l || l.source === "beli" || l.qty_loaded === null) continue;
      const salah = cekPulang({ nama: l.item_name, dibawa: Number(l.qty_loaded), rusak: b.rusak, hilang: b.hilang });
      if (salah) throw new Error(salah);
      const fotoLama = Array.isArray(l.return_photos) ? (l.return_photos as string[]) : [];
      for (const k of b.foto)
        if (!fotoLama.includes(k) && (!k.startsWith(awalan) || (await ukuranBerkas(k)) === null)) throw new Error("Foto belum terunggah. Coba foto ulang.");
      dibuang.push(...fotoLama.filter((k) => !b.foto.includes(k)));
      const dRusak = b.rusak - Number(l.qty_damaged);
      const dHilang = b.hilang - Number(l.qty_lost);
      rusakBaru += Math.max(0, dRusak);
      hilangBaru += Math.max(0, dHilang);
      rencana.push({ l, b, dRusak, dHilang });
    }

    await prisma.$transaction(async (tx) => {
      for (const { l, b, dRusak, dHilang } of rencana) {
        await tx.event_decor.update({
          where: { id: l.id },
          data: { qty_damaged: b.rusak, qty_lost: b.hilang, return_photos: b.foto, returned_at: new Date(), returned_by: nama },
        });
        // Alat milik Tiska (aturan D-089): rusak menambah jumlah rusak, hilang mengurangi jumlah milik. Belum dihitung = tidak diubah.
        if (l.source !== "milik" || !l.equipment_id || (!dRusak && !dHilang)) continue;
        const a = await tx.equipment.findUnique({ where: { id: l.equipment_id }, select: { owned_qty: true, damaged_qty: true } });
        if (!a || a.owned_qty === null) continue;
        await tx.equipment.update({
          where: { id: l.equipment_id },
          data: { owned_qty: Math.max(0, a.owned_qty - dHilang), damaged_qty: Math.max(0, a.damaged_qty + dRusak), updated_at: new Date() },
        });
      }
    });
    if (dibuang.length) await hapusBerkas(dibuang);
    if (rusakBaru || hilangBaru)
      kirimNanti(["gudang", "finance"], {
        judul: "Perlengkapan rusak/hilang",
        isi: `${namaAcaraDekor(e)}: ${[rusakBaru ? `${rusakBaru} rusak` : "", hilangBaru ? `${hilangBaru} hilang` : ""].filter(Boolean).join(", ")} — dicatat ${nama}`,
        url: `/event/${e.id}?tab=dekor`,
        tag: `pulang-${e.id}`,
      });
    revalidatePath(`/muat/${token}`);
    revalidatePath(`/event/${e.id}`);
  });
}

/* Foto hasil setup per area (docs/29 M4, D-281) — langsung tersimpan per foto, tanpa tombol Simpan. */

export async function mintaUnggahFotoSetup(token: string, ukuran: number): Promise<HasilAksi<{ url: string; kunci: string }>> {
  return jagaAksi(async () => tautanFotoSetup((await eventDariToken(token)).id, ukuran));
}

export async function simpanFotoSetup(token: string, oleh: string, isi: { kunci: string; area: string }): Promise<HasilAksi<string>> {
  return jagaAksi(async () => {
    const e = await eventDariToken(token);
    const id = await catatFotoSetup(e.id, { kunci: isi.kunci, area: isi.area, nama: Oleh.parse(oleh) });
    revalidatePath(`/event/${e.id}`);
    return id;
  });
}

export async function hapusFotoSetup(token: string, idFoto: string): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    const e = await eventDariToken(token);
    await buangFotoSetup(e.id, idFoto);
    revalidatePath(`/event/${e.id}`);
  });
}
