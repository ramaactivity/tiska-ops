/**
 * Perlengkapan sewa & stok di tab Dekor (docs/29 M2, D-278).
 *
 *   node scripts/tambah-sewa-perlengkapan.mjs && npx prisma generate
 *
 * event_decor.equipment_id: baris "Milik Tiska" tertaut ke alat di halaman Peralatan → stok dicek per tanggal.
 * supplier_items.replacement_price: ganti rugi bila rusak/hilang (pricelist vendor sewa).
 * Semai vendor J&C Equipment + 57 harga dari ../data/vendor-sewa-alat/jc-equipment.csv (docs/21 tahap 2).
 * Aditif & aman dijalankan berulang kali (harga yang sudah ada tidak ditimpa).
 */
import { readFileSync } from "node:fs";
import pg from "pg";

for (const baris of readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = baris.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^"|"$/g, "");
}
const harga = readFileSync("../data/vendor-sewa-alat/jc-equipment.csv", "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((l) => l.split(","))
  .map(([, nama, sewa, ganti]) => ({ nama: nama.trim(), sewa: Number(sewa), ganti: Number(ganti) }));
if (harga.length !== 57 || harga.some((h) => !h.nama || !(h.sewa > 0))) throw new Error(`CSV J&C tidak terbaca utuh (${harga.length} baris)`);

const url = (process.env.DIRECT_DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/[?&]uselibpqcompat=[^&]*/g, "");
const klien = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await klien.connect();
try {
  await klien.query("BEGIN");
  await klien.query("ALTER TABLE event_decor ADD COLUMN IF NOT EXISTS equipment_id BIGINT REFERENCES equipment(id) ON DELETE SET NULL");
  await klien.query("CREATE INDEX IF NOT EXISTS event_decor_alat_idx ON event_decor (equipment_id)");
  await klien.query("ALTER TABLE supplier_items ADD COLUMN IF NOT EXISTS replacement_price NUMERIC(15,0)");

  let { rows } = await klien.query("SELECT id FROM suppliers WHERE lower(name) = 'j&c equipment'");
  if (!rows.length) {
    ({ rows } = await klien.query(
      `INSERT INTO suppliers (name, category, phone, address, notes) VALUES ('J&C Equipment', 'sewa_alat', '0858-1336-8887', 'Jl. Dr. Semeru Gang Kelor Cilendek Barat', 'Sewa alat makan, pemanas, meja, kursi, taplak. Pricelist 18 Nov 2026.') RETURNING id`,
    ));
  }
  const idVendor = rows[0].id;
  let baru = 0;
  for (const h of harga) {
    const r = await klien.query(
      `INSERT INTO supplier_items (supplier_id, name, unit, price, replacement_price) VALUES ($1, $2, 'pcs', $3, $4)
       ON CONFLICT (supplier_id, (lower(name))) DO NOTHING`,
      [idVendor, h.nama, h.sewa, h.ganti],
    );
    baru += r.rowCount;
  }
  await klien.query("COMMIT");
  console.log(`✅ event_decor.equipment_id, supplier_items.replacement_price siap · J&C Equipment id ${idVendor}, ${baru} harga baru`);
} catch (e) {
  await klien.query("ROLLBACK");
  throw e;
} finally {
  await klien.end();
}
