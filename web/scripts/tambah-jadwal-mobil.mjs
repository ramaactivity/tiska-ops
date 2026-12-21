/**
 * Jadwal mobil (D-277): mobil dipesan untuk event, antar pesanan, dipakai owner, servis, dll.
 *
 *   node scripts/tambah-jadwal-mobil.mjs && npx prisma generate
 *
 * Pemakaian dari kloter tab Tim & kirim TIDAK disalin ke sini — dibaca langsung dari event_assignments.vehicle_id
 * dan digabung di lib/jadwal-mobil-data.ts. Aditif & aman dijalankan berulang kali; RLS menyala tanpa kebijakan publik.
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
  await klien.query(`CREATE TABLE IF NOT EXISTS vehicle_bookings (
    id BIGSERIAL PRIMARY KEY,
    vehicle_id BIGINT NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    end_date DATE,
    start_time VARCHAR(5),
    end_time VARCHAR(5),
    purpose VARCHAR(10) NOT NULL CHECK (purpose IN ('event', 'antar', 'owner', 'servis', 'lainnya')),
    event_id BIGINT REFERENCES events(id) ON DELETE CASCADE,
    title VARCHAR(150),
    driver_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    driver_name VARCHAR(100),
    note VARCHAR(500),
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (end_date IS NULL OR end_date >= date)
  )`);
  await klien.query("CREATE INDEX IF NOT EXISTS vehicle_bookings_tanggal_idx ON vehicle_bookings (date)");
  await klien.query("CREATE INDEX IF NOT EXISTS vehicle_bookings_mobil_idx ON vehicle_bookings (vehicle_id, date)");
  await klien.query("CREATE INDEX IF NOT EXISTS vehicle_bookings_event_idx ON vehicle_bookings (event_id)");
  await klien.query("ALTER TABLE vehicle_bookings ENABLE ROW LEVEL SECURITY");
  await klien.query("COMMIT");
  console.log("✅ vehicle_bookings siap");
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
