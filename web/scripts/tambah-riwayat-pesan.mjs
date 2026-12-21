/**
 * Riwayat Pesan Grup + draf otomatis (docs/28 M3).
 *
 *   node scripts/tambah-riwayat-pesan.mjs && npx prisma generate
 *
 * group_messages: satu baris per pesan yang disalin / dibuka di WhatsApp dari Pesan Grup (kind = kunci template
 * bawaan, "t:<id>" buatan sendiri, atau "update" untuk Jadikan UPDATE). message_drafts: satu draf per pengguna.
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
  await klien.query(`CREATE TABLE IF NOT EXISTS group_messages (
    id BIGSERIAL PRIMARY KEY,
    kind VARCHAR(40) NOT NULL,
    template_name VARCHAR(80) NOT NULL,
    emoji VARCHAR(16) NOT NULL DEFAULT '✍️',
    event_id BIGINT REFERENCES events(id) ON DELETE SET NULL,
    target_date DATE,
    target_group VARCHAR(120),
    body TEXT NOT NULL,
    method VARCHAR(10) NOT NULL,
    with_po BOOLEAN NOT NULL DEFAULT false,
    sent_by BIGINT REFERENCES users(id),
    sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await klien.query("CREATE INDEX IF NOT EXISTS group_messages_event_idx ON group_messages (event_id, kind)");
  await klien.query("CREATE INDEX IF NOT EXISTS group_messages_waktu_idx ON group_messages (sent_at)");
  await klien.query("ALTER TABLE group_messages ENABLE ROW LEVEL SECURITY");
  await klien.query(`CREATE TABLE IF NOT EXISTS message_drafts (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    body JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  await klien.query("ALTER TABLE message_drafts ENABLE ROW LEVEL SECURITY");
  await klien.query("COMMIT");
  console.log("✅ group_messages & message_drafts siap");
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
