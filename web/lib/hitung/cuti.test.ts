import { describe, expect, it } from "vitest";

import { angkaHari, type Aturan, hariCuti, jatahTahun, labelHariKerja, type Libur, masaKerja, mulaiBerhak, peringatanCuti, saldoCuti, uraiHariKerja, usulJatahSebanding } from "./cuti";

const aturan: Aturan = { jatahBawaan: 12, bawaMaks: 3, bawaSampai: "03-31", minimalPengajuan: 3 };
const natal: Libur[] = [
  { tanggal: "2026-12-24", nama: "Cuti bersama Natal", jenis: "cuti_bersama", potong: null },
  { tanggal: "2026-12-25", nama: "Natal", jenis: "libur", potong: null },
];
const senJum = [1, 2, 3, 4, 5];

describe("hariCuti — perbaikan rumus Excel DAYS()", () => {
  it("cuti 1 hari = 1 (Excel: 0)", () => {
    expect(hariCuti("2026-12-28", "2026-12-28", senJum, []).jumlah).toBe(1);
  });
  it("contoh Excel 24–31 Des 2026: Excel 7, hari kerja tanpa Natal & cuti bersama = 4", () => {
    expect(hariCuti("2026-12-24", "2026-12-31", senJum, natal).tanggal).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"]);
  });
  it("tanpa tanggal merah tercatat: 5 hari kerja", () => {
    expect(hariCuti("2026-12-24", "2026-12-31", senJum, natal.slice(1)).jumlah).toBe(5);
  });
  it("Mbak Rakhma Senin–Rabu: cuti Senin–Jumat terpotong 3", () => {
    expect(hariCuti("2026-12-07", "2026-12-11", [1, 2, 3], []).jumlah).toBe(3);
  });
  it("setengah hari = 0,5; rentang terbalik = 0", () => {
    expect(hariCuti("2026-12-07", "2026-12-07", senJum, [], true).jumlah).toBe(0.5);
    expect(hariCuti("2026-12-09", "2026-12-07", senJum, []).jumlah).toBe(0);
  });
});

describe("jatah & berhak", () => {
  it("berhak setelah 12 bulan; 29 Feb → 28 Feb", () => {
    expect(mulaiBerhak("2026-01-20")).toBe("2027-01-20");
    expect(mulaiBerhak("2024-02-29")).toBe("2025-02-28");
  });
  it("Budi masuk 20 Jan 2026: 2026 belum berhak, 2027 penuh; masuk Jul → setengah", () => {
    const budi = { tanggalMasuk: "2026-01-20", hariKerja: senJum, jatah: null };
    expect(jatahTahun(budi, 2026, aturan)).toBe(0);
    expect(jatahTahun(budi, 2027, aturan)).toBe(12);
    expect(jatahTahun({ ...budi, tanggalMasuk: "2026-07-01" }, 2027, aturan)).toBe(6);
    expect(jatahTahun({ ...budi, tanggalMasuk: null }, 2026, aturan)).toBe(12);
  });
  it("jatah pribadi menimpa bawaan; usulan sebanding untuk 3 hari kerja = 7", () => {
    expect(jatahTahun({ tanggalMasuk: "2020-01-01", hariKerja: [1, 2, 3], jatah: 7 }, 2027, aturan)).toBe(7);
    expect(usulJatahSebanding(12, [1, 2, 3])).toBe(7);
    expect(usulJatahSebanding(12, senJum)).toBeNull();
  });
});

describe("saldoCuti", () => {
  const lama = { tanggalMasuk: "2020-03-02", hariKerja: senJum, jatah: null };

  it("hanya Cuti Tahunan yang memotong; sakit & izin tidak (Excel memotong semua)", () => {
    const s = saldoCuti(
      lama,
      [
        { mulai: "2026-12-28", selesai: "2026-12-29", jenis: "tahunan", status: "disetujui", hari: 2 },
        { mulai: "2026-11-02", selesai: "2026-11-03", jenis: "sakit", status: "disetujui", hari: 2 },
        { mulai: "2026-11-09", selesai: "2026-11-11", jenis: "izin_khusus", status: "disetujui", hari: 3 },
        { mulai: "2026-10-05", selesai: "2026-10-05", jenis: "tahunan", status: "ditolak", hari: 1 },
      ],
      [],
      natal,
      aturan,
      2026,
      "2026-12-07",
    );
    expect(s.terpakai).toBe(2);
    expect(s.sisa).toBe(10);
  });

  it("menunggu tidak memotong, tapi dilaporkan", () => {
    const s = saldoCuti(lama, [{ mulai: "2026-12-28", selesai: "2026-12-30", jenis: "tahunan", status: "menunggu", hari: 3 }], [], [], aturan, 2026, "2026-12-07");
    expect(s.menunggu).toBe(3);
    expect(s.sisa).toBe(12);
  });

  it("tahun sebelum ada catatan tidak dianggap utuh: tanpa sisa bawaan karangan", () => {
    const s = saldoCuti(lama, [], [], [], aturan, 2026, "2026-12-07");
    expect([s.bawaan, s.hangus, s.sisa]).toEqual([0, 0, 12]);
  });

  it("penyesuaian (terpakai sebelum aplikasi) mengurangi sisa", () => {
    expect(saldoCuti(lama, [], [{ tahun: 2026, hari: -5 }], [], aturan, 2026, "2026-12-07").sisa).toBe(7);
  });

  it("sisa dibawa maks 3, habis 31 Maret; dipakai Januari menghabiskan bawaan dulu", () => {
    const catatan = [{ mulai: "2027-01-11", selesai: "2027-01-12", jenis: "tahunan" as const, status: "disetujui" as const, hari: 2 }];
    const penyesuaian = [{ tahun: 2026, hari: -2 }]; // sisa 2026 = 10 → dibawa 3
    const sebelumBatas = saldoCuti(lama, catatan, penyesuaian, [], aturan, 2027, "2027-02-01");
    expect(sebelumBatas.bawaan).toBe(3);
    expect(sebelumBatas.bawaanTersisa).toBe(1);
    expect(sebelumBatas.sisa).toBe(13);
    const lewatBatas = saldoCuti(lama, catatan, penyesuaian, [], aturan, 2027, "2027-04-01");
    expect(lewatBatas.hangus).toBe(1);
    expect(lewatBatas.sisa).toBe(12);
  });

  it("cuti melewati tahun dibagi per tanggal", () => {
    const c = [{ mulai: "2026-12-30", selesai: "2027-01-04", jenis: "tahunan" as const, status: "disetujui" as const, hari: 3 }];
    const lib: Libur[] = [{ tanggal: "2027-01-01", nama: "Tahun Baru", jenis: "libur", potong: null }];
    expect(saldoCuti(lama, c, [], lib, aturan, 2026, "2027-01-05").terpakai).toBe(2);
    expect(saldoCuti(lama, c, [], lib, aturan, 2027, "2027-01-05").terpakai).toBe(1);
  });

  it("cuti bersama memotong hanya bila ditetapkan & jatuh di hari kerjanya", () => {
    const lib: Libur[] = [
      { tanggal: "2027-03-09", nama: "CB", jenis: "cuti_bersama", potong: true }, // Selasa
      { tanggal: "2027-03-12", nama: "CB", jenis: "cuti_bersama", potong: true }, // Jumat
      { tanggal: "2027-03-15", nama: "CB", jenis: "cuti_bersama", potong: null }, // belum ditentukan
    ];
    expect(saldoCuti(lama, [], [], lib, aturan, 2027, "2027-01-05").cutiBersama).toBe(2);
    expect(saldoCuti({ ...lama, hariKerja: [1, 2, 3] }, [], [], lib, aturan, 2027, "2027-01-05").cutiBersama).toBe(1);
  });
});

describe("peringatan & label", () => {
  it("saldo kurang, mendadak, bentrok", () => {
    const hari = hariCuti("2026-12-09", "2026-12-11", senJum, []);
    const saldo = saldoCuti({ tanggalMasuk: "2020-01-01", hariKerja: senJum, jatah: null }, [], [{ tahun: 2026, hari: -10 }], [], aturan, 2026, "2026-12-08");
    const p = peringatanCuti({ jenis: "tahunan", mulai: "2026-12-09", hari, saldo, berhak: "2021-01-01", lain: [{ nama: "Tya", mulai: "2026-12-10", selesai: "2026-12-10" }], hariIni: "2026-12-08", hariKerja: senJum, libur: [], aturan });
    expect(p.map((x) => x.kode)).toEqual(["saldo", "mendadak", "bentrok"]);
  });
  it("label", () => {
    expect(angkaHari(0.5)).toBe("½ hari");
    expect(angkaHari(2.5)).toBe("2½ hari");
    expect(angkaHari(-1)).toBe("-1 hari");
    expect(labelHariKerja([1, 2, 3])).toBe("Senin–Rabu");
    expect(labelHariKerja([1, 3, 5])).toBe("Senin, Rabu, Jumat");
    expect(uraiHariKerja("9x")).toEqual(senJum);
    expect(masaKerja("2024-09-15", "2026-12-07")).toBe("2 tahun 2 bulan");
  });
});
