/**
 * "Untuk pembayaran" kwitansi terpisah dari catatan internal payment (audit enam hukum desain, 7 Des 2026, docs/27).
 * Dulu kwitansi mencetak payments.notes — catatan internal ("Dikurangi tarik tunai …") ikut terbaca klien.
 *
 *   node scripts/tambah-untuk-kwitansi.mjs
 *
 * payments.receipt_for TEXT NULL. Aditif & aman diulang; data lama tidak diubah (kosong = teks otomatis
 * "Pembayaran invoice …").
 */
import { readFileSync } from "node:fs";
import pg from "pg";

for (const baris of readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = baris.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^"|"$/g, "");
}
const url = (process.env.DIRECT_DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/[?&]uselibpqcompat=[^&]*/g, "");
const klien = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await klien.connect();
await klien.query("BEGIN");
try {
  await klien.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS receipt_for TEXT`);
  await klien.query("COMMIT");
  const r = await klien.query(`SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'payments' AND column_name = 'receipt_for'`);
  console.log("✅ kolom siap:", r.rows);
} catch (galat) {
  await klien.query("ROLLBACK");
  throw galat;
} finally {
  await klien.end();
}
