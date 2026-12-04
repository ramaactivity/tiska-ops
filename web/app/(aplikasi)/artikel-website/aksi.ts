"use server";

import { revalidatePath } from "next/cache";

import { pastikanIzin } from "@/lib/rbac";
import { SITUS } from "@/lib/seo";

/** Tahan / lanjutkan satu panduan di website (D-248). Rem darurat: artikel ditahan langsung hilang dari situs & sitemap. */
export async function aksiTahanArtikel(slug: string, tahan: boolean): Promise<{ ok: true } | { ok: false; pesan: string }> {
  await pastikanIzin("artikel-website");
  const rahasia = process.env.WEBSITE_OPS_SECRET;
  if (!rahasia) return { ok: false, pesan: "WEBSITE_OPS_SECRET belum diisi." };
  const r = await fetch(`${SITUS}/api/panduan`, {
    method: "POST",
    headers: { "x-ops-secret": rahasia, "content-type": "application/json" },
    body: JSON.stringify({ slug, tahan }),
    cache: "no-store",
  }).catch((e: Error) => ({ ok: false, status: 0, statusText: e.message }) as Response);
  if (!r.ok) return { ok: false, pesan: `Website menolak (${r.status || r.statusText}).` };
  revalidatePath("/artikel-website");
  return { ok: true };
}
