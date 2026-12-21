import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/prisma";
import { hapusBerkas, tautanUnggah, ukuranBerkas } from "@/lib/r2";

/* Foto hasil setup dekor (docs/29 M4, D-281) — satu aturan untuk dua jalur: link checklist kapten (/muat/<token>) dan
   tab Dekor event. Foto sudah dikecilkan di browser (lib/foto) sebelum langsung diunggah ke R2. */

const BATAS = 3 * 1024 * 1024;
const MAKS_PER_EVENT = 60;

export async function tautanFotoSetup(idEvent: bigint, ukuran: number) {
  if (!(ukuran > 0) || ukuran > BATAS) throw new Error("Foto terlalu besar. Coba foto ulang.");
  const kunci = `setup/${idEvent}/${randomUUID()}.jpg`;
  return { url: await tautanUnggah(kunci, "image/jpeg"), kunci };
}

export async function catatFotoSetup(idEvent: bigint, isi: { kunci: string; area: string; nama?: string; idUser?: bigint }) {
  if (!new RegExp(`^setup/${idEvent}/[0-9a-f-]{36}\\.jpg$`).test(isi.kunci)) throw new Error("Foto tidak sah.");
  const area = isi.area.trim().slice(0, 80);
  const [jumlah, dekor] = await Promise.all([
    prisma.event_setup_photos.count({ where: { event_id: idEvent } }),
    area ? prisma.event_decor.count({ where: { event_id: idEvent, area } }) : 1,
  ]);
  if (jumlah >= MAKS_PER_EVENT) throw new Error(`Foto setup sudah ${MAKS_PER_EVENT}. Hapus yang dobel dulu.`);
  if (!dekor) throw new Error("Area itu tidak ada di dekor event ini.");
  const ukuran = await ukuranBerkas(isi.kunci);
  if (ukuran === null) throw new Error("Foto belum terkirim. Coba lagi.");
  const f = await prisma.event_setup_photos.create({
    data: { event_id: idEvent, area, file_key: isi.kunci, size_bytes: ukuran, uploaded_name: isi.nama?.slice(0, 100) ?? null, uploaded_by: isi.idUser ?? null },
    select: { id: true },
  });
  return f.id.toString();
}

export async function buangFotoSetup(idEvent: bigint, idFoto: string) {
  if (!/^\d{1,18}$/.test(idFoto)) throw new Error("Foto tidak ditemukan.");
  const f = await prisma.event_setup_photos.findFirst({ where: { id: BigInt(idFoto), event_id: idEvent }, select: { id: true, file_key: true } });
  if (!f) throw new Error("Foto tidak ditemukan.");
  await prisma.event_setup_photos.delete({ where: { id: f.id } });
  await hapusBerkas([f.file_key]);
}
