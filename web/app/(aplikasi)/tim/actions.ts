"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { rapikanNomorHp } from "@/lib/hitung/penagihan";
import { tanggalSah } from "@/lib/hitung/ulang-tahun";
import { keTanggalDb } from "@/lib/karyawan";
import { prisma } from "@/lib/prisma";
import { pastikanIzin } from "@/lib/rbac";

/* ==========================================================================
   PROFIL KARYAWAN (D-259) — data diri lengkap, satu-satu dengan akun.

   Postel: isian dirapikan (NIK huruf besar, KTP hanya angka, HP jadi 0812-3456-7890), tapi fakta ditolak bila
   salah (KTP bukan 16 angka, tanggal lahir tidak ada). Tanggal lahir menulis ke daftar Ulang Tahun (satu sumber),
   status kerja ke users.employment_type (dipakai tarif Honor & DW).
   ========================================================================== */

export type HasilProfil = { sukses?: boolean; pesan?: string; galat?: Record<string, string> };

const teks = (maks: number) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ") : null), z.string().max(maks, `Maksimal ${maks} huruf.`).nullable());

const skema = z.object({
  user_id: z.string().regex(/^\d+$/),
  nickname: teks(60),
  nik: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().toUpperCase().replace(/\s+/g, "") : null), z.string().max(20, "NIK maksimal 20 karakter.").nullable()),
  ktp_no: z.preprocess((v) => (typeof v === "string" && v.replace(/\D/g, "") ? v.replace(/\D/g, "") : null), z.string().regex(/^\d{16}$/, "No. KTP harus 16 angka.").nullable()),
  job_title: teks(80),
  status_kerja: z.enum(["tetap", "freelance"]),
  join_date: z.preprocess((v) => (v ? v : null), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
  work_days: z.string().regex(/^[1-7]{1,7}$/, "Pilih minimal satu hari kerja."),
  leave_enabled: z.preprocess((v) => v === "ya", z.boolean()),
  leave_entitlement: z.preprocess((v) => (typeof v === "string" && v.trim() ? Number(v.replace(",", ".")) : null), z.number().min(0).max(60).multipleOf(0.5, "Kelipatan ½ hari.").nullable()),
  phone: teks(20),
  address: teks(255),
  emergency_name: teks(80),
  emergency_relation: teks(40),
  emergency_phone: teks(20),
  bank_name: teks(40),
  bank_account: z.preprocess((v) => (typeof v === "string" && v.replace(/[\s.-]/g, "") ? v.replace(/[\s.-]/g, "") : null), z.string().regex(/^\d{5,30}$/, "No. rekening hanya angka.").nullable()),
  bank_holder: teks(80),
  notes: teks(255),
  ulang_hari: z.string().optional(),
  ulang_bulan: z.string().optional(),
  ulang_tahun_lahir: z.string().optional(),
});

export async function simpanProfil(_s: HasilProfil, data: FormData): Promise<HasilProfil> {
  const sesi = await pastikanIzin("tim");
  const hasil = skema.safeParse(Object.fromEntries(data));
  if (!hasil.success) {
    const galat: Record<string, string> = {};
    for (const m of hasil.error.issues) galat[String(m.path[0] ?? "")] ??= m.message;
    return { galat, pesan: "Ada isian yang perlu diperbaiki." };
  }
  const f = hasil.data;
  const id = BigInt(f.user_id);
  const akun = await prisma.users.findUnique({ where: { id }, select: { name: true } });
  if (!akun) return { pesan: "Akun tidak ditemukan." };

  const hari = Number(f.ulang_hari || 0);
  const bulan = Number(f.ulang_bulan || 0);
  const tahun = f.ulang_tahun_lahir?.trim() ? Number(f.ulang_tahun_lahir) : null;
  const adaLahir = Boolean(hari || bulan);
  if (adaLahir && !tanggalSah(hari, bulan)) return { galat: { ulang_tahun: "Isi tanggal dan bulan lahir yang benar." } };
  if (tahun !== null && (!Number.isInteger(tahun) || tahun < 1930 || tahun > 2015)) return { galat: { ulang_tahun: "Tahun lahir 1930–2015, atau kosongkan." } };
  if (tahun && hari === 29 && bulan === 2 && !(tahun % 4 === 0 && (tahun % 100 !== 0 || tahun % 400 === 0))) return { galat: { ulang_tahun: `${tahun} bukan tahun kabisat.` } };

  if (f.nik) {
    const dipakai = await prisma.employee_profiles.findFirst({ where: { nik: f.nik, NOT: { user_id: id } }, select: { users: { select: { name: true } } } });
    if (dipakai) return { galat: { nik: `NIK ini sudah dipakai ${dipakai.users.name}.` } };
  }

  const isi = {
    nickname: f.nickname,
    nik: f.nik,
    ktp_no: f.ktp_no,
    job_title: f.job_title,
    join_date: f.join_date ? keTanggalDb(f.join_date) : null,
    work_days: [...new Set(f.work_days.split(""))].sort().join(""),
    leave_enabled: f.leave_enabled,
    leave_entitlement: f.leave_entitlement,
    phone: rapikanNomorHp(f.phone),
    address: f.address,
    emergency_name: f.emergency_name,
    emergency_relation: f.emergency_relation,
    emergency_phone: rapikanNomorHp(f.emergency_phone),
    bank_name: f.bank_name,
    bank_account: f.bank_account,
    bank_holder: f.bank_holder,
    notes: f.notes,
    updated_by: BigInt(sesi.id),
    updated_at: new Date(),
  };
  await prisma.$transaction([
    prisma.employee_profiles.upsert({ where: { user_id: id }, create: { user_id: id, ...isi }, update: isi }),
    prisma.users.update({ where: { id }, data: { employment_type: f.status_kerja, updated_at: new Date() } }),
    adaLahir
      ? prisma.employee_birthdays.upsert({
          where: { user_id: id },
          create: { name: akun.name, birth_day: hari, birth_month: bulan, birth_year: tahun, user_id: id },
          update: { birth_day: hari, birth_month: bulan, birth_year: tahun, updated_at: new Date() },
        })
      : prisma.employee_birthdays.deleteMany({ where: { user_id: id } }),
  ]);
  revalidatePath("/tim", "layout");
  revalidatePath("/ulang-tahun");
  revalidatePath("/cuti");
  revalidatePath("/honor");
  return { sukses: true, pesan: "Data karyawan disimpan." };
}
