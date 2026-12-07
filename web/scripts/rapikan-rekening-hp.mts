/**
 * Paket H audit Transaksi (D-254): satu ejaan per rekening di payments.bank_cash + nomor HP customer seragam.
 *
 *   npx tsx scripts/rapikan-rekening-hp.mts           # DRY-RUN: tampilkan rencana, tidak mengubah apa pun
 *   npx tsx scripts/rapikan-rekening-hp.mts --apply   # jalankan dalam satu transaksi
 *
 * Rekening: ejaan dikelompokkan menurut nomor rekeningnya; semua ejaan diganti ejaan bawaan pilihan Bank/kas
 * (labelRekening dari company_settings) bila nomornya sama, selain itu ejaan yang paling sering dipakai.
 * HP: rapikanNomorHp (0812-3456-7890, beberapa nomor dipisah " / ", teks non-nomor dibiarkan).
 * Angka uang tidak disentuh.
 */
import { readFileSync } from "node:fs";
import pg from "pg";

import { labelRekening, rapikanNomorHp } from "../lib/hitung/penagihan";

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

  // ---- Rekening ----
  const { rows: [cs] } = await klien.query(`SELECT bank_name, bank_account_number FROM company_settings WHERE id = 1`);
  const bawaan = labelRekening(cs?.bank_name, cs?.bank_account_number);
  const { rows: ejaan } = await klien.query(
    `SELECT bank_cash, count(*)::int AS n FROM payments WHERE bank_cash IS NOT NULL GROUP BY bank_cash ORDER BY n DESC`,
  );
  const perNomor = new Map<string, { bank_cash: string; n: number }[]>();
  for (const e of ejaan) {
    const nomor = (e.bank_cash.match(/\d{6,}/) ?? [])[0];
    if (!nomor) continue;
    perNomor.set(nomor, [...(perNomor.get(nomor) ?? []), e]);
  }
  let ubahRek = 0;
  for (const [nomor, xs] of perNomor) {
    const tujuan = bawaan && bawaan.replace(/\D/g, "") === nomor ? bawaan : xs[0].bank_cash;
    for (const x of xs.filter((x) => x.bank_cash !== tujuan)) {
      console.log(`rekening: ${x.n} payment  "${x.bank_cash}" → "${tujuan}"`);
      const r = await klien.query(`UPDATE payments SET bank_cash = $1 WHERE bank_cash = $2`, [tujuan, x.bank_cash]);
      if (r.rowCount !== x.n) throw new Error(`jumlah berubah untuk "${x.bank_cash}": ${r.rowCount} ≠ ${x.n}`);
      ubahRek += r.rowCount ?? 0;
    }
  }

  // ---- Nomor HP customer ----
  const { rows: cust } = await klien.query(`SELECT id, customer_code, phone FROM customers WHERE phone IS NOT NULL`);
  let ubahHp = 0;
  const contoh: string[] = [];
  for (const c of cust) {
    const baru = rapikanNomorHp(c.phone);
    if (baru === c.phone) continue;
    if (contoh.length < 25) contoh.push(`  ${c.customer_code}: ${JSON.stringify(c.phone)} → ${JSON.stringify(baru)}`);
    await klien.query(`UPDATE customers SET phone = $1 WHERE id = $2`, [baru, c.id]);
    ubahHp++;
  }
  console.log(`\nHP customer: ${ubahHp} dari ${cust.length} berubah. Contoh:\n${contoh.join("\n")}`);
  console.log(`\nRingkasan: ${ubahRek} payment ganti ejaan rekening, ${ubahHp} customer nomor HP dirapikan.`);

  if (apply) {
    await klien.query("COMMIT");
    console.log("✅ DITERAPKAN (satu transaksi).");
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
