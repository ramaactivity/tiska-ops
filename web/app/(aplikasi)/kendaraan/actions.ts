"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { type HasilAksi, jagaAksi } from "@/lib/aksi";
import { bentrok, KEPERLUAN, labelWaktu, type Pemakaian } from "@/lib/jadwal-mobil";
import { bacaPemakaian } from "@/lib/jadwal-mobil-data";
import { rapikanJam } from "@/lib/kalender";
import { prisma } from "@/lib/prisma";
import { pastikanIzin } from "@/lib/rbac";

export type KeadaanKendaraan = { pesan?: string; sukses?: boolean };

const kosong = (v: unknown) => (v === undefined || (typeof v === "string" && v.trim() === "") ? null : v);
const skema = z.object({
  id: z.preprocess(kosong, z.string().regex(/^\d+$/).nullable()),
  name: z.string().trim().min(2, "Nama kendaraan minimal 2 huruf.").max(100),
  plate: z.preprocess(kosong, z.string().trim().max(20).nullable()),
  capacity_note: z.preprocess(kosong, z.string().trim().max(255).nullable()),
  active: z.boolean(),
});

/** Master kendaraan (D-051) — owner/admin. */
export async function simpanKendaraan(_s: KeadaanKendaraan, data: FormData): Promise<KeadaanKendaraan> {
  await pastikanIzin("kendaraan");
  const hasil = skema.safeParse({ ...Object.fromEntries(data), active: data.get("active") !== "off" });
  if (!hasil.success) return { pesan: hasil.error.issues[0]?.message ?? "Isian tidak sah." };
  const { id, ...isi } = hasil.data;
  if (id) await prisma.vehicles.update({ where: { id: BigInt(id) }, data: { ...isi, updated_at: new Date() } });
  else await prisma.vehicles.create({ data: isi });
  revalidatePath("/kendaraan");
  return { sukses: true, pesan: `${isi.name} tersimpan.` };
}

const tgl = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal belum dipilih.");
const skemaJadwal = z.object({
  id: z.string().regex(/^\d+$/).nullable(),
  mobil: z.string().regex(/^\d+$/, "Pilih mobilnya."),
  keperluan: z.enum(Object.keys(KEPERLUAN) as [keyof typeof KEPERLUAN, ...(keyof typeof KEPERLUAN)[]]),
  eventId: z.string().regex(/^\d+$/).nullable(),
  judul: z.string().trim().max(150),
  tanggal: tgl,
  sampai: tgl.nullable(),
  jam: z.string().max(20),
  supirUserId: z.string().regex(/^\d+$/).nullable(),
  supirNama: z.string().trim().max(100),
  catatan: z.string().trim().max(500),
});
export type IsiJadwal = z.input<typeof skemaJadwal>;

/**
 * Simpan jadwal mobil (D-277). Bentrok dengan pemakaian lain (jadwal / kloter) TIDAK menolak: tanpa `paksa`
 * jadwal belum disimpan dan daftar bentroknya dikembalikan untuk ditampilkan; pengguna yang memutuskan.
 */
export async function simpanJadwal(isi: IsiJadwal, paksa: boolean): Promise<HasilAksi<{ tersimpan: boolean; bentrok: string[] }>> {
  const sesi = await pastikanIzin("kendaraan");
  return jagaAksi(async () => {
    const h = skemaJadwal.safeParse(isi);
    if (!h.success) throw new Error(h.error.issues[0]?.message ?? "Isian tidak sah.");
    const d = h.data;
    const sampai = d.sampai && d.sampai > d.tanggal ? d.sampai : null;
    if (d.sampai && d.sampai < d.tanggal) throw new Error("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    const [m = "", s = ""] = d.jam.split(/\s*[–-]\s*/);
    const jamMulai = m ? rapikanJam(m) : null;
    const jamSelesai = s ? rapikanJam(s) : null;
    if ((m && !jamMulai) || (s && !jamSelesai)) throw new Error("Jamnya belum benar, mis. 08.00.");
    if (!jamMulai && jamSelesai) throw new Error("Isi jam mulainya juga.");
    if (jamMulai && jamSelesai && jamSelesai <= jamMulai) throw new Error("Jam selesai harus sesudah jam mulai.");
    if (d.keperluan === "event" && !d.eventId) throw new Error("Pilih event yang memakai mobil ini.");
    if ((d.keperluan === "owner" || d.keperluan === "servis" || d.keperluan === "lainnya") && !d.judul)
      throw new Error(d.keperluan === "servis" ? "Tulis bengkelnya atau keperluannya." : "Tulis keperluannya, mis. ke Jakarta.");
    const mobil = await prisma.vehicles.findUnique({ where: { id: BigInt(d.mobil) }, select: { name: true } });
    if (!mobil) throw new Error("Mobil tidak ditemukan.");

    const calon: Pemakaian = {
      kunci: d.id ? `j${d.id}` : "baru",
      idMobil: d.mobil,
      jenis: d.keperluan,
      dari: d.tanggal,
      sampai: sampai ?? d.tanggal,
      jamMulai,
      jamSelesai,
      judul: "",
      supir: null,
      href: "",
      kloter: null,
      idEvent: d.eventId,
      idJadwal: d.id,
    };
    const lain = (await bacaPemakaian(calon.dari, calon.sampai)).filter((p) => bentrok(calon, p));
    if (lain.length && !paksa)
      return { tersimpan: false, bentrok: lain.map((p) => `${mobil.name} ${labelWaktu(p)} · ${p.judul}${p.kloter ? ` (kloter ${p.kloter})` : ""}`) };

    const data = {
      vehicle_id: BigInt(d.mobil),
      date: new Date(`${d.tanggal}T00:00:00Z`),
      end_date: sampai ? new Date(`${sampai}T00:00:00Z`) : null,
      start_time: jamMulai,
      end_time: jamSelesai,
      purpose: d.keperluan,
      event_id: d.eventId ? BigInt(d.eventId) : null,
      title: d.judul || null,
      driver_user_id: d.supirUserId ? BigInt(d.supirUserId) : null,
      driver_name: d.supirUserId ? null : d.supirNama || null,
      note: d.catatan || null,
    };
    if (d.id) await prisma.vehicle_bookings.update({ where: { id: BigInt(d.id) }, data: { ...data, updated_at: new Date() } });
    else await prisma.vehicle_bookings.create({ data: { ...data, created_by: BigInt(sesi.id) } });
    revalidatePath("/kendaraan");
    revalidatePath("/event");
    return { tersimpan: true, bentrok: [] };
  });
}

export async function hapusJadwal(id: string): Promise<HasilAksi<void>> {
  await pastikanIzin("kendaraan");
  return jagaAksi(async () => {
    if (!/^\d+$/.test(id)) throw new Error("Jadwal tidak dikenal.");
    await prisma.vehicle_bookings.deleteMany({ where: { id: BigInt(id) } });
    revalidatePath("/kendaraan");
    revalidatePath("/event");
  });
}
