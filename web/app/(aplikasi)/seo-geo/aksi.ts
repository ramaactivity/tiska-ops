"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { pastikanIzin } from "@/lib/rbac";

/** Tandai satu halaman sudah di-"Minta pengindeksan" di Search Console (D-249). Mengembalikan id untuk Batalkan. */
export async function aksiTandaiIndeks(path: string): Promise<{ ok: true; id: string } | { ok: false; pesan: string }> {
  const sesi = await pastikanIzin("seo-geo");
  if (!/^\/[\w\-/.]{0,200}$/.test(path)) return { ok: false, pesan: "Alamat halaman tidak dikenal. Muat ulang halaman." };
  const r = await prisma.website_index_requests.create({ data: { path, user_id: BigInt(sesi.id) }, select: { id: true } });
  revalidatePath("/seo-geo");
  return { ok: true, id: r.id.toString() };
}

/** Batalkan tanda yang salah pencet (hanya catatan 24 jam terakhir). */
export async function aksiBatalTandaiIndeks(id: string): Promise<{ ok: boolean }> {
  await pastikanIzin("seo-geo");
  if (!/^\d+$/.test(id)) return { ok: false };
  const { count } = await prisma.website_index_requests.deleteMany({ where: { id: BigInt(id), requested_at: { gte: new Date(Date.now() - 86_400_000) } } });
  revalidatePath("/seo-geo");
  return { ok: count > 0 };
}
