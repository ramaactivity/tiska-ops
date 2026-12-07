/**
 * Data lama (D-258): invoice hasil konversi quotation sebelum D-253 menyimpan nomor quotation-nya sendiri di
 * po_reference (tercetak "Referensi PO: QUO/…") dan catatan klien "Dikonversi dari Penawaran QUO/…" (ikut tercetak).
 * Hubungan invoice → quotation tetap tersimpan di invoices.quotation_id; jalur konversi sekarang sudah tidak
 * menulis keduanya.
 *
 *   npx tsx scripts/rapikan-po-quotation.mts           # DRY-RUN
 *   npx tsx scripts/rapikan-po-quotation.mts --apply   # satu transaksi
 *
 * Hanya yang PERSIS sama dengan nomor quotation invoice itu sendiri (spasi & huruf besar/kecil diabaikan).
 * PO customer sungguhan dan catatan lain tidak disentuh. Angka uang tidak disentuh.
 */
import { readFileSync } from "node:fs";
import pg from "pg";

for (const baris of readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = baris.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^"|"$/g, "");
}
const apply = process.argv.includes("--apply");
const url = (process.env.DIRECT_DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/[?&]uselibpqcompat=[^&]*/g, "");
const klien = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await klien.connect();

try {
  await klien.query("BEGIN");
  const { rows: po } = await klien.query(
    `SELECT i.id, i.invoice_number, i.po_reference FROM invoices i JOIN quotations q ON q.id = i.quotation_id
      WHERE upper(trim(i.po_reference)) = upper(trim(q.quotation_number)) ORDER BY i.id`,
  );
  const { rows: catatan } = await klien.query(
    `SELECT i.id, i.invoice_number, i.notes FROM invoices i JOIN quotations q ON q.id = i.quotation_id
      WHERE upper(trim(i.notes)) = upper('Dikonversi dari Penawaran ' || trim(q.quotation_number)) ORDER BY i.id`,
  );
  console.log(`Referensi PO = nomor quotation sendiri: ${po.length} invoice`);
  for (const r of po) console.log(`  ${r.invoice_number}  PO "${r.po_reference}" → kosong`);
  console.log(`Catatan klien hanya "Dikonversi dari Penawaran …": ${catatan.length} invoice`);
  for (const r of catatan) console.log(`  ${r.invoice_number}  "${r.notes}" → kosong`);

  const a = await klien.query(`UPDATE invoices SET po_reference = NULL WHERE id = ANY($1::bigint[])`, [po.map((r) => r.id)]);
  const b = await klien.query(`UPDATE invoices SET notes = NULL WHERE id = ANY($1::bigint[])`, [catatan.map((r) => r.id)]);
  if (a.rowCount !== po.length || b.rowCount !== catatan.length) throw new Error("Jumlah baris berubah — dibatalkan.");

  if (apply) {
    await klien.query("COMMIT");
    console.log(`✅ diterapkan: ${a.rowCount} PO, ${b.rowCount} catatan.`);
  } else {
    await klien.query("ROLLBACK");
    console.log("DRY-RUN — tidak ada yang diubah. Jalankan dengan --apply untuk menerapkan.");
  }
} catch (galat) {
  await klien.query("ROLLBACK");
  throw galat;
} finally {
  await klien.end();
}
