/**
 * Event boleh lahir dari invoice tanpa quotation (paket K audit Transaksi, D-257; disetujui Rama di D-252).
 * 64% invoice dibuat tanpa quotation (order retail) dan sebelumnya tidak bisa punya event, kloter, maupun DO.
 *
 *   node scripts/longgarkan-event-quotation.mjs
 *
 * (1) events.quotation_id boleh kosong — melonggarkan aturan, tidak mengubah/menghapus baris apa pun.
 * (2) Penjaga: satu invoice tanpa quotation paling banyak satu event (indeks unik sebagian).
 * Aman diulang.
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
  const sebelum = await klien.query(`SELECT count(*)::int AS n FROM events`);
  await klien.query(`ALTER TABLE events ALTER COLUMN quotation_id DROP NOT NULL`);
  await klien.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS events_invoice_tanpa_quotation_unique ON events (invoice_id) WHERE quotation_id IS NULL`,
  );
  const sesudah = await klien.query(`SELECT count(*)::int AS n FROM events`);
  if (sebelum.rows[0].n !== sesudah.rows[0].n) throw new Error("Jumlah event berubah — dibatalkan.");
  await klien.query("COMMIT");
  const r = await klien.query(`SELECT is_nullable FROM information_schema.columns WHERE table_name = 'events' AND column_name = 'quotation_id'`);
  const i = await klien.query(`SELECT indexname FROM pg_indexes WHERE tablename = 'events' AND indexname = 'events_invoice_tanpa_quotation_unique'`);
  console.log("✅ quotation_id nullable:", r.rows[0]?.is_nullable, "· indeks:", i.rows.length === 1, "· event:", sesudah.rows[0].n);
} catch (galat) {
  await klien.query("ROLLBACK");
  throw galat;
} finally {
  await klien.end();
}
