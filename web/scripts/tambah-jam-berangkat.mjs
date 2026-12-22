/**
 * Jam berangkat order retail (D-283, 22 Des 2026) — Rama: jam di Pengiriman dipisah dua supaya tidak ada miskom:
 * kapan driver berangkat dari Tiska, dan kapan pesanan harus tiba di customer (event_time, tetap tercetak di dokumen
 * klien). Jam berangkat jadi bawaan "Tugaskan driver", Delivery Order, dan patokan rencana masak dapur.
 *
 *   node scripts/tambah-jam-berangkat.mjs
 *
 * quotations.depart_time, invoices.depart_time   VARCHAR(10) NULL ("09.30"). Aditif & aman diulang.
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
  await klien.query(`ALTER TABLE quotations ADD COLUMN IF NOT EXISTS depart_time VARCHAR(10)`);
  await klien.query(`ALTER TABLE invoices ADD COLUMN IF NOT EXISTS depart_time VARCHAR(10)`);
  await klien.query("COMMIT");
  const r = await klien.query(`SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE column_name = 'depart_time' AND table_name IN ('quotations','invoices') ORDER BY table_name`);
  console.log("✅ kolom jam berangkat siap:", r.rows);
} catch (galat) {
  await klien.query("ROLLBACK");
  throw galat;
} finally {
  await klien.end();
}
