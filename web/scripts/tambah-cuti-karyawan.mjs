/**
 * Profil karyawan lengkap + cuti karyawan kantor (D-259, docs/26-CUTI-KARYAWAN.md).
 *
 *   node scripts/tambah-cuti-karyawan.mjs   (model Prisma ditulis tangan di schema.prisma — jangan db pull, ia membuang komentar & nama relasi)
 *
 * - employee_profiles: data diri satu-satu dengan akun (NIK, tanggal masuk, hari kerja, kontak, rekening).
 * - leave_requests: catatan cuti (sheet "Keterangan" di Excel Mas Reza), dengan status persetujuan.
 * - leave_adjustments: penyesuaian saldo (cuti terpakai sebelum aplikasi, koreksi) — alasan wajib.
 * - holidays: tanggal merah & cuti bersama (tidak dihitung sebagai hari cuti).
 * - leave_policy: satu baris aturan (jatah bawaan, sisa dibawa, minimal pengajuan).
 *
 * Aditif & aman dijalankan berulang. Semai: aturan bawaan, tanggal merah Des 2026 + 2027 (SKB 3 Menteri,
 * setneg.go.id 15 Sep 2026), dan "ikut cuti" untuk akun kantor (admin & cost; Mbak Rakhma masuk Senin–Rabu).
 */
import { readFileSync } from "node:fs";
import pg from "pg";

for (const baris of readFileSync(".env", "utf8").split(/\r?\n/)) {
  const m = baris.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^"|"$/g, "");
}
const url = (process.env.DIRECT_DATABASE_URL ?? "").replace(/[?&]sslmode=[^&]*/g, "").replace(/[?&]uselibpqcompat=[^&]*/g, "");
const klien = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });

const LIBUR = [
  ["2026-12-24", "Cuti bersama Natal", "cuti_bersama"],
  ["2026-12-25", "Kelahiran Yesus Kristus (Natal)", "libur"],
  ["2027-01-01", "Tahun Baru 2027 Masehi", "libur"],
  ["2027-01-05", "Isra Mikraj Nabi Muhammad SAW", "libur"],
  ["2027-02-05", "Cuti bersama Tahun Baru Imlek", "cuti_bersama"],
  ["2027-02-06", "Tahun Baru Imlek 2578 Kongzili", "libur"],
  ["2027-03-08", "Hari Suci Nyepi (Tahun Baru Saka 1949)", "libur"],
  ["2027-03-09", "Cuti bersama Idulfitri", "cuti_bersama"],
  ["2027-03-10", "Idulfitri 1448 H", "libur"],
  ["2027-03-11", "Idulfitri 1448 H", "libur"],
  ["2027-03-12", "Cuti bersama Idulfitri", "cuti_bersama"],
  ["2027-03-15", "Cuti bersama Idulfitri", "cuti_bersama"],
  ["2027-03-25", "Cuti bersama Wafat Yesus Kristus", "cuti_bersama"],
  ["2027-03-26", "Wafat Yesus Kristus", "libur"],
  ["2027-03-28", "Kebangkitan Yesus Kristus (Paskah)", "libur"],
  ["2027-05-01", "Hari Buruh Internasional", "libur"],
  ["2027-05-06", "Kenaikan Yesus Kristus", "libur"],
  ["2027-05-17", "Iduladha 1448 H", "libur"],
  ["2027-05-18", "Cuti bersama Iduladha", "cuti_bersama"],
  ["2027-05-19", "Cuti bersama Waisak", "cuti_bersama"],
  ["2027-05-20", "Hari Raya Waisak 2571 BE", "libur"],
  ["2027-06-01", "Hari Lahir Pancasila", "libur"],
  ["2027-06-06", "Tahun Baru Islam 1449 H", "libur"],
  ["2027-08-15", "Maulid Nabi Muhammad SAW", "libur"],
  ["2027-08-17", "Proklamasi Kemerdekaan", "libur"],
  ["2027-12-24", "Cuti bersama Natal", "cuti_bersama"],
  ["2027-12-25", "Kelahiran Yesus Kristus (Natal)", "libur"],
  ["2027-12-26", "Isra Mikraj Nabi Muhammad SAW (1449 H)", "libur"],
];

await klien.connect();
await klien.query("BEGIN");
try {
  await klien.query(`
    CREATE TABLE IF NOT EXISTS employee_profiles (
      user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      nik VARCHAR(20) UNIQUE,
      nickname VARCHAR(60),
      job_title VARCHAR(80),
      join_date DATE,
      work_days VARCHAR(7) NOT NULL DEFAULT '12345' CHECK (work_days ~ '^[1-7]{1,7}$'),
      leave_enabled BOOLEAN NOT NULL DEFAULT false,
      leave_entitlement NUMERIC(4,1) CHECK (leave_entitlement BETWEEN 0 AND 60),
      ktp_no VARCHAR(16) CHECK (ktp_no ~ '^[0-9]{16}$'),
      phone VARCHAR(20),
      address VARCHAR(255),
      emergency_name VARCHAR(80),
      emergency_relation VARCHAR(40),
      emergency_phone VARCHAR(20),
      bank_name VARCHAR(40),
      bank_account VARCHAR(30),
      bank_holder VARCHAR(80),
      notes VARCHAR(255),
      updated_by BIGINT,
      created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
      updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
    )`);
  await klien.query(`
    CREATE TABLE IF NOT EXISTS leave_requests (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type VARCHAR(20) NOT NULL CHECK (type IN ('tahunan','sakit','izin_khusus','melahirkan','tidak_dibayar')),
      special_kind VARCHAR(30),
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      half_day BOOLEAN NOT NULL DEFAULT false,
      days NUMERIC(5,1) NOT NULL CHECK (days >= 0),
      reason VARCHAR(255),
      status VARCHAR(12) NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu','disetujui','ditolak','dibatalkan')),
      requested_by BIGINT,
      decided_by BIGINT,
      decided_at TIMESTAMP(0),
      decision_note VARCHAR(255),
      created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
      updated_at TIMESTAMP(0) NOT NULL DEFAULT now(),
      CHECK (end_date >= start_date),
      CHECK (NOT half_day OR start_date = end_date)
    )`);
  await klien.query(`CREATE INDEX IF NOT EXISTS leave_requests_orang_idx ON leave_requests (user_id, start_date)`);
  await klien.query(`CREATE INDEX IF NOT EXISTS leave_requests_status_idx ON leave_requests (status, start_date)`);
  await klien.query(`
    CREATE TABLE IF NOT EXISTS leave_adjustments (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      year SMALLINT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
      days NUMERIC(5,1) NOT NULL CHECK (days <> 0),
      reason VARCHAR(255) NOT NULL,
      created_by BIGINT,
      created_at TIMESTAMP(0) NOT NULL DEFAULT now()
    )`);
  await klien.query(`CREATE INDEX IF NOT EXISTS leave_adjustments_orang_idx ON leave_adjustments (user_id, year)`);
  await klien.query(`
    CREATE TABLE IF NOT EXISTS holidays (
      date DATE PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      kind VARCHAR(12) NOT NULL CHECK (kind IN ('libur','cuti_bersama')),
      cuts_leave BOOLEAN,
      created_at TIMESTAMP(0) NOT NULL DEFAULT now(),
      updated_at TIMESTAMP(0) NOT NULL DEFAULT now(),
      CHECK (kind = 'cuti_bersama' OR cuts_leave IS NULL)
    )`);
  await klien.query(`
    CREATE TABLE IF NOT EXISTS leave_policy (
      id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      default_entitlement NUMERIC(4,1) NOT NULL DEFAULT 12 CHECK (default_entitlement BETWEEN 0 AND 60),
      carry_max NUMERIC(4,1) NOT NULL DEFAULT 3 CHECK (carry_max BETWEEN 0 AND 60),
      carry_until VARCHAR(5) NOT NULL DEFAULT '03-31' CHECK (carry_until ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
      min_notice_days SMALLINT NOT NULL DEFAULT 3 CHECK (min_notice_days BETWEEN 0 AND 60),
      updated_by BIGINT,
      updated_at TIMESTAMP(0) NOT NULL DEFAULT now()
    )`);
  for (const t of ["employee_profiles", "leave_requests", "leave_adjustments", "holidays", "leave_policy"]) {
    await klien.query(`ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY`);
    await klien.query(`REVOKE ALL ON ${t} FROM anon, authenticated`);
  }
  for (const s of ["leave_requests_id_seq", "leave_adjustments_id_seq"]) await klien.query(`REVOKE ALL ON SEQUENCE ${s} FROM anon, authenticated`);

  await klien.query(`INSERT INTO leave_policy (id) VALUES (1) ON CONFLICT DO NOTHING`);
  let libur = 0;
  for (const [tanggal, nama, jenis] of LIBUR) {
    const r = await klien.query(`INSERT INTO holidays (date, name, kind) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [tanggal, nama, jenis]);
    libur += r.rowCount;
  }
  // Akun kantor ikut cuti (Rama 7 Des 2026: kantor dulu). Sudah punya profil = tidak disentuh.
  const ikut = await klien.query(`
    INSERT INTO employee_profiles (user_id, leave_enabled, work_days)
    SELECT id, true, CASE WHEN username = 'rahma' THEN '123' ELSE '12345' END
    FROM users WHERE is_active AND role IN ('admin','cost') AND name NOT LIKE 'Uji %'
    ON CONFLICT (user_id) DO NOTHING
    RETURNING user_id`);
  await klien.query("COMMIT");
  console.log(`✅ tabel cuti siap · tanggal merah baru ${libur} · profil kantor baru ${ikut.rowCount}`);
} catch (galat) {
  await klien.query("ROLLBACK");
  throw galat;
} finally {
  await klien.end();
}
