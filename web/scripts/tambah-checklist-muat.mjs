/**
 * Checklist muat & pulang perlengkapan dari HP kapten (docs/29 M3, D-280).
 *
 *   node scripts/tambah-checklist-muat.mjs && npx prisma generate
 *
 * event_decor: qty_loaded/loaded_at/loaded_by (muat saat berangkat), qty_damaged/qty_lost/returned_at/returned_by/
 *   return_photos (pulang; foto rusak/hilang = kunci R2 "muat/<event>/<acak>.jpg").
 * events.crew_token: link checklist tanpa login (/muat/<token>, 32 heksa acak) — dibuat untuk event yang sudah punya dekor.
 * Aditif & aman dijalankan berulang kali.
 */
import { randomUUID } from "node:crypto";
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
  for (const kolom of [
    "qty_loaded NUMERIC(10,2)",
    "loaded_at TIMESTAMPTZ",
    "loaded_by VARCHAR(100)",
    "qty_damaged NUMERIC(10,2) NOT NULL DEFAULT 0",
    "qty_lost NUMERIC(10,2) NOT NULL DEFAULT 0",
    "returned_at TIMESTAMPTZ",
    "returned_by VARCHAR(100)",
    "return_photos JSONB NOT NULL DEFAULT '[]'::jsonb",
  ])
    await klien.query(`ALTER TABLE event_decor ADD COLUMN IF NOT EXISTS ${kolom}`);
  await klien.query("ALTER TABLE events ADD COLUMN IF NOT EXISTS crew_token VARCHAR(32)");
  await klien.query("CREATE UNIQUE INDEX IF NOT EXISTS events_crew_token_uniq ON events (crew_token)");
  const { rows } = await klien.query("SELECT DISTINCT e.id FROM events e JOIN event_decor d ON d.event_id = e.id WHERE e.crew_token IS NULL");
  for (const r of rows) await klien.query("UPDATE events SET crew_token = $1 WHERE id = $2", [randomUUID().replaceAll("-", ""), r.id]);
  await klien.query("COMMIT");
  console.log(`✅ kolom checklist muat & pulang siap · ${rows.length} event dapat link checklist`);
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
