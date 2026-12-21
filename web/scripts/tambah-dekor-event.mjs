/**
 * Dekor & perlengkapan event + denah (docs/29 M1, D-276).
 *
 *   node scripts/tambah-dekor-event.mjs && npx prisma generate
 *
 * event_decor: baris dekor per event, dikelompokkan per area (Area VIP, Buffet reguler, Stall/Gubukan, …); sumber
 *   vendor / milik Tiska / beli; unit_cost = harga vendor (biaya — hanya bolehLihatBiaya, disaring di server).
 * supplier_items: daftar harga barang per vendor (Melati Florist, …) — terisi sendiri saat dekor disimpan.
 * event_floorplans: berkas denah / floor plan (gambar atau PDF) di R2, kunci acak.
 * events.decor_theme / decor_pickup_date / decor_pickup_time: tema warna + kapan bunga diambil (judul PO florist).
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
  await klien.query(`CREATE TABLE IF NOT EXISTS supplier_items (
    id BIGSERIAL PRIMARY KEY,
    supplier_id BIGINT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    unit VARCHAR(20) NOT NULL DEFAULT 'set',
    price NUMERIC(15,0),
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
    updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
  )`);
  await klien.query("CREATE UNIQUE INDEX IF NOT EXISTS supplier_items_nama_uniq ON supplier_items (supplier_id, lower(name))");
  await klien.query("ALTER TABLE supplier_items ENABLE ROW LEVEL SECURITY");
  await klien.query(`CREATE TABLE IF NOT EXISTS event_decor (
    id BIGSERIAL PRIMARY KEY,
    event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    area VARCHAR(80) NOT NULL DEFAULT '',
    item_name VARCHAR(255) NOT NULL,
    qty NUMERIC(10,2) NOT NULL DEFAULT 1,
    unit VARCHAR(20) NOT NULL DEFAULT 'set',
    source VARCHAR(10) NOT NULL DEFAULT 'vendor' CHECK (source IN ('vendor', 'milik', 'beli')),
    supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL,
    unit_cost NUMERIC(15,0),
    note VARCHAR(255),
    sort INT NOT NULL DEFAULT 0,
    created_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP(0) NOT NULL DEFAULT now()
  )`);
  await klien.query("CREATE INDEX IF NOT EXISTS event_decor_event_idx ON event_decor (event_id, sort)");
  await klien.query("ALTER TABLE event_decor ENABLE ROW LEVEL SECURITY");
  await klien.query(`CREATE TABLE IF NOT EXISTS event_floorplans (
    id BIGSERIAL PRIMARY KEY,
    event_id BIGINT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    file_key VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime VARCHAR(60) NOT NULL,
    size_bytes INT NOT NULL,
    uploaded_by BIGINT REFERENCES users(id),
    created_at TIMESTAMP(0) NOT NULL DEFAULT now()
  )`);
  await klien.query("CREATE INDEX IF NOT EXISTS event_floorplans_event_idx ON event_floorplans (event_id)");
  await klien.query("ALTER TABLE event_floorplans ENABLE ROW LEVEL SECURITY");
  await klien.query("ALTER TABLE events ADD COLUMN IF NOT EXISTS decor_theme VARCHAR(120)");
  await klien.query("ALTER TABLE events ADD COLUMN IF NOT EXISTS decor_pickup_date DATE");
  await klien.query("ALTER TABLE events ADD COLUMN IF NOT EXISTS decor_pickup_time VARCHAR(20)");
  await klien.query("COMMIT");
  console.log("✅ supplier_items, event_decor, event_floorplans, kolom dekor events siap");
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
