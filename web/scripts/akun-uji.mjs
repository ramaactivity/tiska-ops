/**
 * Akun uji untuk tes browser oleh Claude (izin Rama 29 Okt 2026; 7 Des 2026: boleh
 * permanen, asal tidak tampil di aplikasi — disaring di lib/prisma.ts lewat awalan "ujitmp_").
 *
 *   node scripts/akun-uji.mjs buat <berkas-sandi.json>   membuat/mengaktifkan akun ujitmp_* di daftar AKUN (satu per peran)
 *   node scripts/akun-uji.mjs hapus                      menghapus semuanya (dinonaktifkan bila sudah dipakai dokumen)
 *
 * Sandi acak ditulis ke berkas (bukan dicetak) dan diganti setiap "buat".
 * Hanya nama di daftar AKUN yang pernah disentuh — akun lain tidak.
 */
import { randomBytes } from "node:crypto";
import fs from "node:fs";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import "dotenv/config";

const AKUN = [
  ["ujitmp_admin", "admin"],
  ["ujitmp_finance", "finance"],
  ["ujitmp_gudang", "gudang"],
  ["ujitmp_driver", "driver"],
  // 21 Des 2026: Rama (owner) ingin melihat aplikasi dari sisi tiap karyawan.
  ["ujitmp_captain", "captain"],
  ["ujitmp_kepala_dapur", "kepala_dapur"],
  ["ujitmp_dapur", "dapur"],
  ["ujitmp_field", "field"],
  ["ujitmp_sales", "sales"],
  ["ujitmp_cost", "cost"],
  ["ujitmp_bizdev", "bizdev"],
  ["ujitmp_direksi", "direksi"],
];
const [perintah, berkas] = process.argv.slice(2);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_DATABASE_URL, max: 1 }) });

if (perintah === "buat" && berkas) {
  const sandi = {};
  for (const [username, role] of AKUN) {
    const s = randomBytes(12).toString("base64url");
    const hash = `$2y$${(await bcrypt.hash(s, 10)).slice(4)}`;
    const data = { password: hash, role, is_active: true, wajib_ganti_sandi: false, gagal_masuk: 0, terkunci_sampai: null, pin_hash: null };
    await prisma.users.upsert({ where: { username }, create: { ...data, username, name: `Uji Sementara (${role})` }, update: data });
    sandi[username] = s;
  }
  fs.writeFileSync(berkas, JSON.stringify(sandi), { mode: 0o600 });
  console.log(`akun uji aktif: ${AKUN.map((a) => a[0]).join(", ")} — sandi di ${berkas}`);
} else if (perintah === "hapus") {
  for (const [username] of AKUN) {
    try {
      const r = await prisma.users.deleteMany({ where: { username } });
      console.log(`${username}: ${r.count ? "dihapus" : "tidak ada"}`);
    } catch {
      await prisma.users.update({ where: { username }, data: { is_active: false, password: "-" } });
      console.log(`${username}: dipakai dokumen → dinonaktifkan`);
    }
  }
} else {
  console.error("Cara pakai: node scripts/akun-uji.mjs buat <berkas-sandi.json> | hapus");
  process.exitCode = 1;
}
await prisma.$disconnect();
