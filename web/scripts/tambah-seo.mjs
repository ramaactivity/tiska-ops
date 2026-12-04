/**
 * Pantau SEO & GEO website (D-248): satu tabel hasil cek, diisi cron /api/cron/seo, dibaca halaman SEO & GEO.
 *
 *   node scripts/tambah-seo.mjs && npm run db:tarik
 *
 * kind: "peringkat" (SerpApi per kata kunci) · "teknis" (cek kesehatan situs) · "indeks" (Search Console per halaman).
 * Satu putaran berbagi checked_at yang sama. Aditif & aman dijalankan berulang kali; RLS menyala tanpa kebijakan publik.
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
  await klien.query(`CREATE TABLE IF NOT EXISTS seo_checks (
    id BIGSERIAL PRIMARY KEY,
    checked_at TIMESTAMPTZ NOT NULL,
    kind TEXT NOT NULL,
    query TEXT NOT NULL,
    position INTEGER,
    found_url TEXT,
    ai_overview BOOLEAN,
    ai_cited BOOLEAN,
    ok BOOLEAN,
    detail JSONB,
    note TEXT
  )`);
  await klien.query("CREATE INDEX IF NOT EXISTS seo_checks_kind_query_checked_at_idx ON seo_checks (kind, query, checked_at DESC)");
  await klien.query("ALTER TABLE seo_checks ENABLE ROW LEVEL SECURITY");
  await klien.query("COMMIT");
  console.log("✅ seo_checks siap");
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
