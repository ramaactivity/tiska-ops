"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type HasilAksi, jagaAksi } from "@/lib/aksi";
import type { DekorLain } from "@/lib/dekor";
import { eventMiliknya } from "@/lib/event-akses";
import { buangFotoSetup, catatFotoSetup, tautanFotoSetup } from "@/lib/foto-setup";
import { bolehLihatBiaya, bolehUbahEvent } from "@/lib/peran";
import { prisma } from "@/lib/prisma";
import { alamatPublik, hapusBerkas, tautanUnggah, ukuranBerkas } from "@/lib/r2";
import { pastikanIzin } from "@/lib/rbac";

/* Dekor & perlengkapan + denah event (docs/29 M1, D-276). Harga vendor = biaya → hanya bolehLihatBiaya yang
   mengirim/menerima; peran lain menyimpan tanpa harga dan harga lama/daftar harga vendor dipertahankan di server. */

const IdAngka = z.string().regex(/^\d{1,18}$/);

async function eventBolehUbah(idEvent: string) {
  const sesi = await pastikanIzin("event");
  if (!bolehUbahEvent(sesi.peran)) throw new Error("Peran ini hanya bisa melihat dekor event.");
  const e = await prisma.events.findFirst({ where: { id: BigInt(IdAngka.parse(idEvent)), ...eventMiliknya(sesi) }, select: { id: true, status: true, crew_token: true } });
  if (!e) throw new Error("Event tidak ditemukan.");
  if (e.status === "batal") throw new Error("Event ini dibatalkan.");
  return { sesi, e };
}

const Baris = z.object({
  id: z.string().regex(/^(\d{1,18}|)$/),
  area: z.string().trim().max(80),
  nama: z.string().trim().min(1, "Ada baris dekor yang namanya kosong.").max(255),
  qty: z.number().positive("Jumlah dekor harus lebih dari 0.").max(100_000),
  satuan: z.string().trim().min(1).max(20),
  sumber: z.enum(["vendor", "milik", "beli"]),
  idVendor: z.string().regex(/^(\d{1,18}|)$/),
  biaya: z.number().int().min(0).max(1_000_000_000).nullable(),
  catatan: z.string().trim().max(255),
  /** Alat di halaman Peralatan untuk baris Milik Tiska (M2, D-278) — stoknya dicek per tanggal. */
  idAlat: z.string().regex(/^(\d{1,18}|)$/).default(""),
});
const IsiDekor = z.object({
  tema: z.string().trim().max(120),
  ambilTanggal: z.string().regex(/^(\d{4}-\d{2}-\d{2}|)$/),
  ambilJam: z.string().trim().max(20),
  baris: z.array(Baris).max(200),
});
export type IsiDekor = z.input<typeof IsiDekor>;

export async function simpanDekor(idEvent: string, masuk: IsiDekor): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    const { sesi, e } = await eventBolehUbah(idEvent);
    const r = IsiDekor.safeParse(masuk);
    if (!r.success) throw new Error(r.error.issues[0]?.message ?? "Isian dekor tidak sah.");
    const lihat = bolehLihatBiaya(sesi.peran);
    const { tema, ambilTanggal, ambilJam, baris } = r.data;

    const idAlat = [...new Set(baris.flatMap((b) => (b.sumber === "milik" && b.idAlat ? [BigInt(b.idAlat)] : [])))];
    const [lama, harga, alat] = await Promise.all([
      prisma.event_decor.findMany({ where: { event_id: e.id }, select: { id: true, unit_cost: true, item_name: true, supplier_id: true } }),
      prisma.supplier_items.findMany({ where: { active: true }, select: { supplier_id: true, name: true, price: true } }),
      idAlat.length ? prisma.equipment.findMany({ where: { id: { in: idAlat } }, select: { id: true } }) : [],
    ]);
    const alatAda = new Set(alat.map((a) => a.id.toString()));
    const kunciHarga = (idVendor: string, nama: string) => `${idVendor}|${nama.toLowerCase()}`;
    // Harga lama hanya dipertahankan bila barang & vendornya tidak diganti.
    const biayaLama = new Map(lama.map((b) => [`${b.id}|${kunciHarga(String(b.supplier_id ?? ""), b.item_name)}`, b.unit_cost]));
    const daftar = new Map(harga.map((h) => [kunciHarga(h.supplier_id.toString(), h.name), h.price]));

    const data = baris.map((b, n) => {
      const vendor = b.sumber === "vendor" && b.idVendor ? b.idVendor : "";
      // Peran tanpa izin biaya: harga baris lama dipertahankan, baris baru ikut daftar harga vendor.
      const biaya = !vendor ? null : lihat ? b.biaya : (biayaLama.get(`${b.id}|${kunciHarga(vendor, b.nama)}`) ?? daftar.get(kunciHarga(vendor, b.nama)) ?? null);
      return {
        event_id: e.id,
        area: b.area,
        item_name: b.nama,
        qty: b.qty,
        unit: b.satuan,
        source: b.sumber,
        supplier_id: vendor ? BigInt(vendor) : null,
        unit_cost: biaya,
        note: b.catatan || null,
        equipment_id: b.sumber === "milik" && alatAda.has(b.idAlat) ? BigInt(b.idAlat) : null,
        sort: n,
      };
    });

    // Baris lama diperbarui per id (bukan hapus-buat-ulang) supaya isian checklist muat & pulang (M3) tidak hilang.
    const idLama = new Set(lama.map((b) => b.id.toString()));
    const tetap = baris.flatMap((b) => (b.id && idLama.has(b.id) ? [BigInt(b.id)] : []));
    await prisma.$transaction(async (tx) => {
      await tx.event_decor.deleteMany({ where: { event_id: e.id, id: { notIn: tetap } } });
      for (const [n, d] of data.entries()) {
        const id = baris[n].id;
        if (id && idLama.has(id)) await tx.event_decor.update({ where: { id: BigInt(id) }, data: d });
        else await tx.event_decor.create({ data: { ...d, created_by: BigInt(sesi.id) } });
      }
      await tx.events.update({
        where: { id: e.id },
        data: {
          decor_theme: tema || null,
          decor_pickup_date: ambilTanggal ? new Date(`${ambilTanggal}T00:00:00Z`) : null,
          decor_pickup_time: ambilJam || null,
          // Link checklist muat & pulang untuk kapten dibuat sekali, saat dekor pertama tersimpan.
          ...(data.length && !e.crew_token ? { crew_token: randomUUID().replaceAll("-", "") } : {}),
          updated_at: new Date(),
        },
      });
      // Daftar harga vendor terisi sendiri dari harga yang diketik orang yang boleh melihat biaya (harga terbaru menang).
      if (lihat)
        for (const b of baris)
          if (b.sumber === "vendor" && b.idVendor && b.biaya !== null) {
            const ada = await tx.supplier_items.findFirst({ where: { supplier_id: BigInt(b.idVendor), name: { equals: b.nama, mode: "insensitive" } }, select: { id: true, price: true } });
            if (!ada) await tx.supplier_items.create({ data: { supplier_id: BigInt(b.idVendor), name: b.nama, unit: b.satuan, price: b.biaya } });
            else if (Number(ada.price ?? -1) !== b.biaya) await tx.supplier_items.update({ where: { id: ada.id }, data: { price: b.biaya, updated_at: new Date() } });
          }
    });
    revalidatePath(`/event/${idEvent}`);
  });
}

const JENIS_DENAH: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const BATAS_DENAH = 20 * 1024 * 1024;

/** Tautan unggah langsung ke R2 (tidak lewat batas ukuran server). */
export async function mintaUnggahDenah(idEvent: string, tipe: string, ukuran: number): Promise<HasilAksi<{ url: string; kunci: string }>> {
  return jagaAksi(async () => {
    const { e } = await eventBolehUbah(idEvent);
    const ext = JENIS_DENAH[tipe];
    if (!ext) throw new Error("Denah harus gambar (JPG/PNG/WEBP) atau PDF.");
    if (ukuran > BATAS_DENAH) throw new Error("Berkas denah lebih dari 20 MB.");
    const kunci = `denah/${e.id}/${randomUUID()}.${ext}`;
    return { url: await tautanUnggah(kunci, tipe), kunci };
  });
}

export async function simpanDenah(idEvent: string, isi: { kunci: string; nama: string; tipe: string }): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    const { sesi, e } = await eventBolehUbah(idEvent);
    if (!isi.kunci.startsWith(`denah/${e.id}/`) || !JENIS_DENAH[isi.tipe]) throw new Error("Berkas denah tidak sah.");
    const ukuran = await ukuranBerkas(isi.kunci);
    if (ukuran === null) throw new Error("Denah belum terunggah. Coba unggah lagi.");
    await prisma.event_floorplans.create({
      data: { event_id: e.id, file_key: isi.kunci, file_name: isi.nama.trim().slice(0, 255) || "Denah", mime: isi.tipe, size_bytes: ukuran, uploaded_by: BigInt(sesi.id) },
    });
    revalidatePath(`/event/${idEvent}`);
  });
}

export async function hapusDenah(idEvent: string, idDenah: string): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    const { e } = await eventBolehUbah(idEvent);
    const d = await prisma.event_floorplans.findFirst({ where: { id: BigInt(IdAngka.parse(idDenah)), event_id: e.id }, select: { id: true, file_key: true } });
    if (!d) throw new Error("Denah tidak ditemukan.");
    await prisma.event_floorplans.delete({ where: { id: d.id } });
    await hapusBerkas([d.file_key]);
    revalidatePath(`/event/${idEvent}`);
  });
}

/* Foto hasil setup (docs/29 M4, D-281) — jalur kantor; kapten mengunggah lewat link checklist (app/muat). */

export async function mintaUnggahFotoSetup(idEvent: string, ukuran: number): Promise<HasilAksi<{ url: string; kunci: string }>> {
  return jagaAksi(async () => tautanFotoSetup((await eventBolehUbah(idEvent)).e.id, ukuran));
}

export async function simpanFotoSetup(idEvent: string, isi: { kunci: string; area: string }): Promise<HasilAksi<string>> {
  return jagaAksi(async () => {
    const { sesi, e } = await eventBolehUbah(idEvent);
    const id = await catatFotoSetup(e.id, { kunci: isi.kunci, area: isi.area, idUser: BigInt(sesi.id) });
    revalidatePath(`/event/${idEvent}`);
    return id;
  });
}

export async function hapusFotoSetup(idEvent: string, idFoto: string): Promise<HasilAksi<void>> {
  return jagaAksi(async () => {
    const { e } = await eventBolehUbah(idEvent);
    await buangFotoSetup(e.id, idFoto);
    revalidatePath(`/event/${idEvent}`);
  });
}

/** Event lain yang sudah punya dekor (terbaru dulu) + foto setupnya, untuk "Pakai dekor event lain". Harga hanya peran biaya. */
export async function daftarDekorLain(idEvent: string): Promise<HasilAksi<DekorLain[]>> {
  return jagaAksi(async () => {
    const { sesi, e } = await eventBolehUbah(idEvent);
    const lihat = bolehLihatBiaya(sesi.peran);
    const daftar = await prisma.events.findMany({
      where: { id: { not: e.id }, status: { not: "batal" }, event_decor: { some: {} }, ...eventMiliknya(sesi) },
      orderBy: [{ first_date: { sort: "desc", nulls: "last" } }, { id: "desc" }],
      take: 60,
      select: {
        id: true,
        name: true,
        first_date: true,
        decor_theme: true,
        customers: { select: { name: true } },
        event_decor: { orderBy: { sort: "asc" } },
        event_setup_photos: { orderBy: { id: "asc" }, take: 3, select: { file_key: true, area: true } },
      },
    });
    return daftar.map((x) => ({
      id: x.id.toString(),
      pemesan: x.customers.name,
      acara: x.name && x.name !== "Event" ? x.name : null,
      tanggal: x.first_date?.toISOString().slice(0, 10) ?? null,
      tema: x.decor_theme ?? "",
      foto: x.event_setup_photos.map((f) => ({ url: alamatPublik(f.file_key), area: f.area })),
      baris: x.event_decor.map((b) => ({
        area: b.area,
        nama: b.item_name,
        qty: Number(b.qty),
        satuan: b.unit,
        sumber: b.source as DekorLain["baris"][number]["sumber"],
        idVendor: b.source === "vendor" ? (b.supplier_id?.toString() ?? "") : "",
        biaya: lihat && b.source === "vendor" && b.unit_cost !== null ? Number(b.unit_cost) : null,
        catatan: b.note ?? "",
        idAlat: b.source === "milik" ? (b.equipment_id?.toString() ?? "") : "",
      })),
    }));
  });
}
