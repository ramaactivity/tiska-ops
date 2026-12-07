/**
 * Invoice "terkirim ke customer" (paket I audit Transaksi, D-255): invoices.sent_at diisi saat invoice ditandai
 * terkirim dari panel cetak. Mengubah invoice yang sudah terkirim = revisi (nomor tetap, pil "Revisi n").
 *
 *   node scripts/tambah-invoice-terkirim.mjs
 *
 * invoices.sent_at TIMESTAMP(0) NULL. Aditif & aman diulang; invoice lama tetap kosong (belum ditandai).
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
  await klien.query(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS sent_at TIMESTAMP(0)`);
  await klien.query("COMMIT");
  const r = await klien.query(`SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'invoices' AND column_name = 'sent_at'`);
  console.log("✅ kolom siap:", r.rows);
} catch (galat) {
  await klien.query("ROLLBACK");
  throw galat;
} finally {
  await klien.end();
}
