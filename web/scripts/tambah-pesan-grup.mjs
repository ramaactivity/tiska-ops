/**
 * Pusat Pesan Grup WA (docs/28 M1): template pesan grup yang bisa dibuat, diubah, dan dihapus dari aplikasi.
 *
 *   node scripts/tambah-pesan-grup.mjs && npx prisma generate
 *
 * template_key terisi = baris pengganti template bawaan (lib/pesan-grup.ts TEMPLATE_BAWAAN) dengan kunci yang sama;
 * hidden = template bawaan disembunyikan. template_key kosong = template buatan sendiri.
 * Aditif & aman dijalankan berulang kali; RLS menyala tanpa kebijakan publik.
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
  await klien.query(`CREATE TABLE IF NOT EXISTS message_templates (
    id BIGSERIAL PRIMARY KEY,
    template_key VARCHAR(40) UNIQUE,
    name VARCHAR(80) NOT NULL,
    emoji VARCHAR(16) NOT NULL DEFAULT '✍️',
    target_group VARCHAR(120),
    body TEXT NOT NULL DEFAULT '',
    hidden BOOLEAN NOT NULL DEFAULT false,
    updated_by BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await klien.query("ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY");
  await klien.query("COMMIT");
  console.log("✅ message_templates siap");
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
