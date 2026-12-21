/**
 * Buku Orang (docs/28 M2): nama-nama yang biasa ditugaskan / disebut di grup WA.
 *
 *   node scripts/tambah-buku-orang.mjs && npx prisma generate
 *
 * user_id kosong = orang tanpa akun (DW, freelance, driver luar, vendor).
 * user_id terisi = nama panggilan staf ber-akun di grup ("Pak Agil"), satu baris per akun.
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
  await klien.query(`CREATE TABLE IF NOT EXISTS team_contacts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT UNIQUE REFERENCES users(id),
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(30),
    usual_role VARCHAR(20),
    note VARCHAR(120),
    active BOOLEAN NOT NULL DEFAULT true,
    created_by BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  // Satu nama tanpa akun hanya sekali (huruf besar/kecil diabaikan).
  await klien.query("CREATE UNIQUE INDEX IF NOT EXISTS team_contacts_nama_unik ON team_contacts (lower(name)) WHERE user_id IS NULL");
  await klien.query("ALTER TABLE team_contacts ENABLE ROW LEVEL SECURITY");
  await klien.query("COMMIT");
  console.log("✅ team_contacts siap");
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
