/**
 * Catatan "Minta pengindeksan" Search Console (D-249): tiap kali halaman website di-request indexing secara manual,
 * Ops mencatat path + waktu + siapa. Dipakai halaman SEO & GEO untuk jatah harian & daftar "sudah diminta".
 *
 *   node scripts/tambah-minta-indeks.mjs
 *
 * Aditif & aman dijalankan berulang kali; RLS menyala tanpa kebijakan publik (diakses lewat Prisma di server).
 */
import { readFileSync } from "node:fs";
import pg from "pg";

for (const baris of readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = baris.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^"|"$/g, "");
}
const url = (process.env.DIRECT_DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/[?&]uselibpqcompat=[^&]*/g, "");
const klien = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await klien.connect();
try {
  await klien.query("BEGIN");
  await klien.query(`CREATE TABLE IF NOT EXISTS website_index_requests (
    id BIGSERIAL PRIMARY KEY,
    path TEXT NOT NULL,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL
  )`);
  await klien.query("CREATE INDEX IF NOT EXISTS website_index_requests_path_requested_at_idx ON website_index_requests (path, requested_at DESC)");
  await klien.query("ALTER TABLE website_index_requests ENABLE ROW LEVEL SECURITY");
  await klien.query("COMMIT");
  console.log("✅ website_index_requests siap");
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
