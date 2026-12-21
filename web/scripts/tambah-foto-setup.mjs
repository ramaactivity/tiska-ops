/**
 * Foto hasil setup dekor per event (docs/29 M4, D-281).
 *
 *   node scripts/tambah-foto-setup.mjs && npx prisma generate
 *
 * event_setup_photos: foto hasil setup (kunci R2 "setup/<event>/<acak>.jpg") per area dekor, dari HP kapten lewat link
 * checklist (/muat/<token>, uploaded_name) atau dari tab Dekor (uploaded_by). Jadi rujukan "Pakai dekor event lain".
 * Aditif & aman dijalankan berulang kali.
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
  await klien.query(`CREATE TABLE IF NOT EXISTS event_setup_photos (
    id BIGSERIAL PRIMARY KEY,
    event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    area VARCHAR(80) NOT NULL DEFAULT '',
    file_key VARCHAR(200) NOT NULL UNIQUE,
    size_bytes INT NOT NULL,
    uploaded_name VARCHAR(100),
    uploaded_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await klien.query("CREATE INDEX IF NOT EXISTS event_setup_photos_event_idx ON event_setup_photos (event_id)");
  await klien.query("ALTER TABLE event_setup_photos ENABLE ROW LEVEL SECURITY");
  await klien.query("COMMIT");
  console.log("✅ event_setup_photos siap");
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
