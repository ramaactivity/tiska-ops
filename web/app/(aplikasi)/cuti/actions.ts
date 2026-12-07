"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { penggunaAktif } from "@/lib/auth";
import { penyetujuCuti, semuaLibur } from "@/lib/cuti";
import {
  hariCuti,
  IZIN_KHUSUS,
  JENIS_CUTI,
  type JenisCuti,
  pesanCutiDiajukan,
  pesanCutiDicatat,
  pesanCutiDiputus,
  uraiHariKerja,
} from "@/lib/hitung/cuti";
import { bacaIzin } from "@/lib/izin";
import { keTanggalDb, teksTanggal } from "@/lib/karyawan";
import { bolehBuka } from "@/lib/navigasi";
import { prisma } from "@/lib/prisma";
import { kirimNanti } from "@/lib/push";
import { pastikanIzin } from "@/lib/rbac";

/* ==========================================================================
   CUTI (D-259) — ajukan, putuskan, batalkan, penyesuaian saldo, aturan, tanggal merah.

   Penyetuju = siapa pun yang boleh membuka menu Cuti (admin & owner selalu), tetapi tidak pernah untuk
   cutinya sendiri. Dicatat penyetuju atas nama orang lain = langsung disetujui (mis. sakit dikabari lewat WA).
   ========================================================================== */

export type HasilCuti = { sukses?: boolean; pesan?: string; galat?: Record<string, string> };

const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pilih tanggal.");
const kosongJadiNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const skemaAjukan = z
  .object({
    user_id: z.preprocess(kosongJadiNull, z.string().regex(/^\d+$/).nullable().optional()),
    jenis: z.enum(JENIS_CUTI, { message: "Pilih jenis cuti." }),
    izin: z.preprocess(kosongJadiNull, z.enum(IZIN_KHUSUS.map((i) => i.nilai) as [string, ...string[]]).nullable().optional()),
    mulai: tanggal,
    selesai: tanggal,
    setengah: z.preprocess((v) => v === "ya", z.boolean()),
    alasan: z.preprocess(kosongJadiNull, z.string().trim().max(255, "Keterangan maksimal 255 huruf.").nullable().optional()),
  })
  .refine((x) => x.selesai >= x.mulai, { path: ["selesai"], message: "Tanggal selesai tidak boleh sebelum tanggal mulai." })
  .refine((x) => !x.setengah || x.mulai === x.selesai, { path: ["setengah"], message: "Setengah hari hanya untuk satu tanggal." })
  .refine((x) => x.jenis !== "izin_khusus" || x.izin, { path: ["izin"], message: "Pilih keperluan izin khusus." });

async function bolehKelola(peran: Parameters<typeof bolehBuka>[0]) {
  return bolehBuka(peran, "cuti", await bacaIzin());
}

function segarkan() {
  revalidatePath("/cuti");
  revalidatePath("/cuti-saya");
  revalidatePath("/tim", "layout");
  revalidatePath("/dasbor");
}

export async function ajukanCuti(_s: HasilCuti, data: FormData): Promise<HasilCuti> {
  const sesi = await penggunaAktif();
  if (!sesi) return { pesan: "Sesi berakhir. Silakan masuk kembali." };
  const hasil = skemaAjukan.safeParse(Object.fromEntries(data));
  if (!hasil.success) {
    const galat: Record<string, string> = {};
    for (const m of hasil.error.issues) galat[String(m.path[0] ?? "")] ??= m.message;
    return { galat };
  }
  const f = hasil.data;
  const pengelola = await bolehKelola(sesi.peran);
  const untuk = f.user_id ? BigInt(f.user_id) : BigInt(sesi.id);
  const atasNamaLain = untuk !== BigInt(sesi.id);
  if (atasNamaLain && !pengelola) return { pesan: "Anda hanya bisa mengajukan cuti untuk diri sendiri." };

  const profil = await prisma.employee_profiles.findUnique({ where: { user_id: untuk }, select: { leave_enabled: true, work_days: true, users: { select: { name: true, is_active: true } } } });
  if (!profil?.leave_enabled || !profil.users.is_active) return { pesan: "Orang ini belum ikut jatah cuti. Aktifkan di profil karyawannya (menu Tim)." };

  const bentrok = await prisma.leave_requests.findFirst({
    where: { user_id: untuk, status: { in: ["menunggu", "disetujui"] }, start_date: { lte: keTanggalDb(f.selesai) }, end_date: { gte: keTanggalDb(f.mulai) } },
    select: { start_date: true, end_date: true },
  });
  if (bentrok) return { galat: { mulai: `Sudah ada cuti di ${teksTanggal(bentrok.start_date)} s.d. ${teksTanggal(bentrok.end_date)}. Batalkan yang lama dulu kalau mau diganti.` } };

  const hari = hariCuti(f.mulai, f.selesai, uraiHariKerja(profil.work_days), await semuaLibur(), f.setengah).jumlah;
  if (!hari) return { galat: { mulai: "Tidak ada hari kerja di tanggal ini (semuanya hari libur)." } };
  const maksHari = f.jenis === "melahirkan" ? 200 : 60;
  if (hari > maksHari) return { galat: { selesai: `Rentangnya terlalu panjang (${hari} hari kerja). Periksa tanggalnya.` } };

  const jenis = f.jenis as JenisCuti;
  await prisma.leave_requests.create({
    data: {
      user_id: untuk,
      type: jenis,
      special_kind: jenis === "izin_khusus" ? f.izin : null,
      start_date: keTanggalDb(f.mulai),
      end_date: keTanggalDb(f.selesai),
      half_day: f.setengah,
      days: hari,
      reason: f.alasan ?? null,
      status: atasNamaLain ? "disetujui" : "menunggu",
      requested_by: BigInt(sesi.id),
      ...(atasNamaLain ? { decided_by: BigInt(sesi.id), decided_at: new Date() } : {}),
    },
  });
  if (atasNamaLain) kirimNanti([untuk], pesanCutiDicatat(jenis, f.mulai, f.selesai, hari));
  else kirimNanti(await penyetujuCuti(untuk), pesanCutiDiajukan(profil.users.name, jenis, f.mulai, f.selesai, hari));
  segarkan();
  return { sukses: true, pesan: atasNamaLain ? `Cuti ${profil.users.name} dicatat dan langsung disetujui.` : "Pengajuan terkirim. Anda dikabari lewat notifikasi HP setelah diputuskan." };
}

export async function putuskanCuti(id: string, setuju: boolean, catatan?: string): Promise<void> {
  const sesi = await pastikanIzin("cuti");
  const c = await prisma.leave_requests.findUnique({ where: { id: BigInt(id) }, include: { users: { select: { employee_profiles: { select: { work_days: true } } } } } });
  if (!c || c.status !== "menunggu") throw new Error("Pengajuan ini sudah diputuskan atau dibatalkan.");
  if (c.user_id === BigInt(sesi.id)) throw new Error("Cuti sendiri diputuskan oleh penyetuju lain.");
  const mulai = teksTanggal(c.start_date)!;
  const selesai = teksTanggal(c.end_date)!;
  // Dihitung ulang saat diputuskan: tanggal merah yang ditambahkan sesudah pengajuan ikut terbaca.
  const hari = setuju ? hariCuti(mulai, selesai, uraiHariKerja(c.users.employee_profiles?.work_days), await semuaLibur(), c.half_day).jumlah : Number(c.days);
  const note = catatan?.trim().slice(0, 255) || null;
  await prisma.leave_requests.update({
    where: { id: c.id },
    data: { status: setuju ? "disetujui" : "ditolak", days: hari, decided_by: BigInt(sesi.id), decided_at: new Date(), decision_note: note, updated_at: new Date() },
  });
  kirimNanti([c.user_id], pesanCutiDiputus(setuju, c.type as JenisCuti, mulai, selesai, note));
  segarkan();
}

/** Pemohon: selama menunggu, atau disetujui dan belum dimulai. Penyetuju: kapan saja (saldo kembali). */
export async function batalkanCuti(id: string): Promise<void> {
  const sesi = await penggunaAktif();
  if (!sesi) throw new Error("Sesi berakhir. Silakan masuk kembali.");
  const c = await prisma.leave_requests.findUnique({ where: { id: BigInt(id) }, select: { id: true, user_id: true, status: true, start_date: true } });
  if (!c || (c.status !== "menunggu" && c.status !== "disetujui")) throw new Error("Cuti ini tidak bisa dibatalkan.");
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const milikSendiri = c.user_id === BigInt(sesi.id) && (c.status === "menunggu" || teksTanggal(c.start_date)! > hariIni);
  if (!milikSendiri && !(await bolehKelola(sesi.peran))) throw new Error("Cuti yang sudah berjalan hanya bisa dibatalkan penyetuju.");
  await prisma.leave_requests.update({ where: { id: c.id }, data: { status: "dibatalkan", updated_at: new Date() } });
  segarkan();
}

const skemaPenyesuaian = z.object({
  user_id: z.string().regex(/^\d+$/),
  tahun: z.coerce.number().int().min(2000).max(2100),
  arah: z.enum(["kurang", "tambah"]),
  hari: z.coerce.number({ message: "Isi jumlah hari." }).positive("Isi jumlah hari.").max(60).multipleOf(0.5, "Kelipatan ½ hari."),
  alasan: z.string().trim().min(3, "Tulis alasannya, mis. \"Cuti terpakai Jan–Nov 2026 (catatan Excel)\".").max(255),
});

export async function simpanPenyesuaian(_s: HasilCuti, data: FormData): Promise<HasilCuti> {
  const sesi = await pastikanIzin("cuti");
  const hasil = skemaPenyesuaian.safeParse(Object.fromEntries(data));
  if (!hasil.success) {
    const galat: Record<string, string> = {};
    for (const m of hasil.error.issues) galat[String(m.path[0] ?? "")] ??= m.message;
    return { galat };
  }
  const f = hasil.data;
  await prisma.leave_adjustments.create({
    data: { user_id: BigInt(f.user_id), year: f.tahun, days: f.arah === "kurang" ? -f.hari : f.hari, reason: f.alasan, created_by: BigInt(sesi.id) },
  });
  segarkan();
  return { sukses: true, pesan: "Penyesuaian saldo disimpan." };
}

export async function hapusPenyesuaian(id: string): Promise<void> {
  await pastikanIzin("cuti");
  await prisma.leave_adjustments.delete({ where: { id: BigInt(id) } });
  segarkan();
}

const skemaAturan = z.object({
  jatah: z.coerce.number().min(0).max(60).multipleOf(0.5),
  bawa_maks: z.coerce.number().min(0).max(60).multipleOf(0.5),
  bawa_tanggal: z.coerce.number().int().min(1).max(31),
  bawa_bulan: z.coerce.number().int().min(1).max(12),
  minimal: z.coerce.number().int().min(0).max(60),
});

export async function simpanAturan(_s: HasilCuti, data: FormData): Promise<HasilCuti> {
  const sesi = await pastikanIzin("cuti");
  const hasil = skemaAturan.safeParse(Object.fromEntries(data));
  if (!hasil.success) return { pesan: "Periksa lagi angkanya: jatah & sisa dibawa 0–60 (kelipatan ½), tanggal batas yang benar." };
  const f = hasil.data;
  if (f.bawa_tanggal > new Date(Date.UTC(2023, f.bawa_bulan, 0)).getUTCDate()) return { pesan: "Tanggal batas sisa dibawa tidak ada di bulan itu." };
  const isi = {
    default_entitlement: f.jatah,
    carry_max: f.bawa_maks,
    carry_until: `${String(f.bawa_bulan).padStart(2, "0")}-${String(f.bawa_tanggal).padStart(2, "0")}`,
    min_notice_days: f.minimal,
    updated_by: BigInt(sesi.id),
    updated_at: new Date(),
  };
  await prisma.leave_policy.upsert({ where: { id: 1 }, create: { id: 1, ...isi }, update: isi });
  segarkan();
  return { sukses: true, pesan: "Aturan cuti disimpan. Saldo semua orang dihitung ulang." };
}

const skemaLibur = z.object({
  tanggal,
  nama: z.string().trim().min(3, "Tulis nama harinya.").max(120),
  jenis: z.enum(["libur", "cuti_bersama"]),
});

export async function simpanLibur(_s: HasilCuti, data: FormData): Promise<HasilCuti> {
  await pastikanIzin("cuti");
  const hasil = skemaLibur.safeParse(Object.fromEntries(data));
  if (!hasil.success) {
    const galat: Record<string, string> = {};
    for (const m of hasil.error.issues) galat[String(m.path[0] ?? "")] ??= m.message;
    return { galat };
  }
  const f = hasil.data;
  await prisma.holidays.upsert({
    where: { date: keTanggalDb(f.tanggal) },
    create: { date: keTanggalDb(f.tanggal), name: f.nama, kind: f.jenis },
    update: { name: f.nama, kind: f.jenis, ...(f.jenis === "libur" ? { cuts_leave: null } : {}), updated_at: new Date() },
  });
  segarkan();
  return { sukses: true, pesan: "Tanggal disimpan." };
}

export async function hapusLibur(t: string): Promise<void> {
  await pastikanIzin("cuti");
  await prisma.holidays.delete({ where: { date: keTanggalDb(tanggal.parse(t)) } });
  segarkan();
}

/** Cuti bersama: "ya" memotong jatah, "tidak" libur tanpa memotong, "" belum ditentukan. */
export async function aturPotongCutiBersama(t: string, nilai: "ya" | "tidak" | ""): Promise<void> {
  await pastikanIzin("cuti");
  await prisma.holidays.update({
    where: { date: keTanggalDb(tanggal.parse(t)), kind: "cuti_bersama" },
    data: { cuts_leave: nilai === "" ? null : nilai === "ya", updated_at: new Date() },
  });
  segarkan();
}
