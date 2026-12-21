import { describe, expect, it } from "vitest";

import { checklistBerlaku, cekPulang, cekStokAlat, ringkasChecklist, sapaanResmi, saranDekor, tautanChecklist, teksDekorTim, teksPoVendor } from "./dekor";

const MELATI = { nama: "Melati Florist", kontak: "Bp. Tharmin", rekening: "BCA: 1234567890 a.n. Nama Contoh", florist: true };
// Nama panggilan internal; PO ke vendor menulisnya resmi ("Ibu Ari").
const PEMESAN = { nama: "Mbak Ari", hp: "0812-0000-0000" };

describe("dekor event", () => {
  it("PO florist sama dengan PO Mbak Ari 11 Des 2026 (Resepsi Ibu Usi)", () => {
    const v = (area: string, nama: string, qty: number, biaya: number) => ({ area, nama, qty, satuan: "set", sumber: "vendor" as const, biaya, catatan: "" });
    expect(
      teksPoVendor({
        pemesan: PEMESAN,
        vendor: MELATI,
        tanggalOrder: "Jumat, 11 Desember 2026",
        tanggalAmbil: "Sabtu, 12 Desember 2026",
        events: [
          {
            judul: "Wedding Resepsi Ibu Usi @Neos Royal Tajur",
            tema: "Putih-Hijau-Kuning",
            jamAmbil: "05.00",
            baris: [
              v("Area VIP", "Centerpiece Rangkaian Bunga VIP Buffet", 1, 200000),
              v("Area VIP", "Centerpiece Bunga Round Table RT 120", 5, 50000),
              v("Area Reg. Buffet", "Centerpiece Rangkaian Bunga Buffet", 1, 200000),
              v("Stall/ Gubukan & Dessert", "Bunga sudut Gawangan", 7, 50000),
              v("Stall/ Gubukan & Dessert", "Area Dessert", 1, 250000),
            ],
          },
        ],
      }),
    ).toBe(
      [
        "💐 *[NEW] PO - ORDER RANGKAIAN BUNGA [by Bp. Tharmin - Melati Florist]:*",
        "",
        "*Pesanan an:* Ibu Ari (Tiska Catering)",
        "📱 0812-0000-0000",
        "📆 *Hari/ Tgl. Order:* Jumat, 11 Desember 2026",
        "————————————",
        "📆 *Hari/ Tgl. Ambil:* Sabtu, 12 Desember 2026",
        "⏰ *Waktu Ambil:* 05.00 WIB",
        "—————————————",
        "🌻*ORDER Jenis/ Warna Bunga: Putih-Hijau-Kuning*",
        "",
        "*1. Event Wedding Resepsi Ibu Usi @Neos Royal Tajur:*",
        "",
        "*I. Area VIP:*",
        "1. Centerpiece Rangkaian Bunga VIP Buffet = 1 set = 200.000",
        "2. Centerpiece Bunga Round Table RT 120 = 5 set @50.000 = 250.000",
        "",
        "*II. Area Reg. Buffet:*",
        "1. Centerpiece Rangkaian Bunga Buffet = 1 set = 200.000",
        "",
        "*III. Stall/ Gubukan & Dessert:*",
        "1. Bunga sudut Gawangan = 7 set @50.000 = 350.000",
        "2. Area Dessert = 1 set = 250.000",
        "-------------------------",
        "*Total = 1.250.000,-*",
        "",
        "💰*Pembayaran Transfer Ke Rek. BCA: 1234567890*",
        "_Atas Nama: Nama Contoh_",
      ].join("\n"),
    );
  });

  it("PO beberapa event: tema & jam berbeda ditulis per event, baris tanpa area pakai tanda -", () => {
    const t = teksPoVendor({
      pemesan: { nama: "Ibu Ari", hp: null },
      vendor: { ...MELATI, rekening: null },
      tanggalOrder: "Kamis, 17 Desember 2026",
      tanggalAmbil: "Jumat, 18 Desember 2026",
      events: [
        { judul: "ONE Pacific Place", tema: null, jamAmbil: "09.00", baris: [{ area: "", nama: "Rangkaian Bunga Buffet (sedang)", qty: 1, satuan: "set", sumber: "vendor", biaya: 200000, catatan: "" }] },
        { judul: "Porche", tema: "Merah Natal", jamAmbil: "07.00", baris: [{ area: "", nama: "Bunga sudut Gawangan", qty: 3, satuan: "set", sumber: "vendor", biaya: null, catatan: "" }] },
      ],
    });
    expect(t).toContain("*1. Event ONE Pacific Place:*\n🌻 *Warna Bunga:* BEBAS\n⏰ *Waktu Ambil:* 09.00 WIB\n- Rangkaian Bunga Buffet (sedang) = 1 set = 200.000");
    expect(t).toContain("- Bunga sudut Gawangan = 3 set\n");
    expect(t).toContain("*Total = 200.000,-*");
    expect(t).not.toContain("Pembayaran");

    const tanpaHarga = teksPoVendor({
      pemesan: PEMESAN,
      vendor: { nama: "J&C Equipment", kontak: null, rekening: null, florist: false },
      tanggalOrder: "Senin, 21 Des 2026",
      tanggalAmbil: "Sabtu, 26 Des 2026",
      events: [{ judul: "Ibu Lisa", tema: null, jamAmbil: "05.00", baris: [{ area: "", nama: "Set meja stall", qty: 2, satuan: "set", sumber: "vendor", biaya: null, catatan: "" }] }],
    });
    expect(tanpaHarga).toContain("SEWA PERLENGKAPAN [by J&C Equipment]");
    expect(tanpaHarga).not.toContain("Total");
  });

  it("saran dari pesanan Resepsi Ibu Usi: VIP 50 pax → 5 meja, 7 stall di bawah judul GUBUKAN", () => {
    const i = (nama: string, qty = 200, satuan: string | null = "pax", isi = "") => ({ nama, qty, satuan, isi });
    const s = saranDekor([
      i("AKAD NIKAH; BUFFET EMPAL GENTONG = 100pax", 50),
      i("RESEPSI-LUNCH BUFFET; VOW-02 [11.00 WIB ready to serve] 60:40", 350, "pax", "VIP = 50 pax; Regular Tamu = 300 pax\nDessert: Puding"),
      i("GUBUKAN/ STALL; Total = 1.000 pax", 1, null, "BONUS-Gift: Es Doger = 100 pax"),
      ...["Lontong + Kambing Guling", "Bakwan Malang", "Zuppa Soup", "Taco Salmonori", "Waffle Ice Cream", "Pasta Mix", "NUSANTARA CORNER"].map((n) => i(n)),
      i("LUNCH BOW CREW-VENDOR", 1, "box"),
      i("TOTAL BONUS", 1, null),
    ]);
    expect(s.map((b) => `${b.area} | ${b.nama} = ${b.qty}`)).toEqual([
      "Area VIP | Centerpiece Rangkaian Bunga VIP Buffet = 1",
      "Area VIP | Centerpiece Bunga Round Table RT 120 = 5",
      "Area Reg. Buffet | Centerpiece Rangkaian Bunga Buffet = 1",
      "Stall/ Gubukan & Dessert | Bunga sudut Gawangan = 7",
      "Stall/ Gubukan & Dessert | Area Dessert = 1",
    ]);
    expect(saranDekor([i("Nasi Box Ayam", 50, "box")])).toEqual([]);

    // M2: dengan alat Tiska → meja RT, kursi & napkin per pax VIP, satu set meja per stall (sumber Milik Tiska).
    const alat = (id: string, nama: string, satuan = "set") => ({ id, nama, satuan });
    const m = saranDekor(
      [i("RESEPSI; VIP = 50 pax", 350), i("GUBUKAN/ STALL", 1, null), i("Bakso"), i("Zuppa"), i("TOTAL BONUS", 1, null)],
      { meja: alat("6", "Set meja RT"), kursi: alat("8", "Kursi Futura"), napkin: alat("11", "Napkin", "pc"), stall: alat("5", "Set meja stall") },
    ).filter((b) => b.sumber === "milik");
    expect(m.map((b) => `${b.area} | ${b.nama} = ${b.qty} ${b.satuan} #${b.idAlat}`)).toEqual([
      "Area VIP | Set meja RT = 5 set #6",
      "Area VIP | Kursi Futura = 50 set #8",
      "Area VIP | Napkin = 50 pc #11",
      "Stall/ Gubukan & Dessert | Set meja stall = 2 set #5",
    ]);
  });

  it("cek stok alat milik: jumlah dari beberapa baris digabung, belum dihitung = tidak kurang", () => {
    const s = cekStokAlat(
      [
        { sumber: "milik", idAlat: "8", qty: 30 },
        { sumber: "milik", idAlat: "8", qty: 20 },
        { sumber: "vendor", idAlat: "8", qty: 99 },
        { sumber: "milik", idAlat: "11", qty: 50 },
        { sumber: "milik", qty: 3 },
      ],
      { "8": 40, "11": null },
    );
    expect(s.get("8")).toEqual({ butuh: 50, tersedia: 40, kurang: 10 });
    expect(s.get("11")).toEqual({ butuh: 50, tersedia: null, kurang: 0 });
    expect(s.size).toBe(2);
  });

  it("sapaan ke vendor dibuat resmi", () => {
    expect(sapaanResmi("Mbak Ari")).toBe("Ibu Ari");
    expect(sapaanResmi("Mas Reza")).toBe("Bapak Reza");
    expect(sapaanResmi("Rita Ariyani")).toBe("Rita Ariyani");
  });

  it("blok dekor untuk tim tanpa harga", () => {
    const t = teksDekorTim({ tema: "Putih-Hijau", ambil: "Bunga diambil di Melati Florist, Sabtu 05.00", baris: [{ area: "Area VIP", nama: "Centerpiece RT 120", qty: 5, satuan: "set", catatan: "" }] });
    expect(t).toBe("💐 *Dekor (Putih-Hijau):*\n*Area VIP:*\n1. Centerpiece RT 120 = 5 set\n🌻 Bunga diambil di Melati Florist, Sabtu 05.00");
    expect(teksDekorTim({ tema: null, ambil: null, baris: [] })).toBe("");
  });

  it("checklist muat & pulang: link di pesan tim, masa berlaku, validasi, ringkasan", () => {
    const t = teksDekorTim({ tema: null, ambil: null, baris: [{ area: "", nama: "Napkin", qty: 50, satuan: "pc", catatan: "" }], tautan: tautanChecklist("ab12") });
    expect(t.split("\n").at(-1)).toBe("✅ Checklist muat & pulang: https://tiska-ops.vercel.app/muat/ab12");

    expect(checklistBerlaku("2026-12-12", "2026-12-15")).toBe(true);
    expect(checklistBerlaku("2026-12-12", "2026-12-16")).toBe(false);
    expect(checklistBerlaku("2026-12-30", "2027-01-02")).toBe(true);
    expect(checklistBerlaku(null, "2030-01-01")).toBe(true);

    expect(cekPulang({ nama: "Napkin", dibawa: 50, rusak: 2, hilang: 1 })).toBeNull();
    expect(cekPulang({ nama: "Napkin", dibawa: 5, rusak: 4, hilang: 2 })).toBe("Napkin: rusak + hilang (6) lebih dari yang dibawa (5).");

    expect(
      ringkasChecklist([
        { sumber: "milik", dibawa: 50, pulang: true, rusak: 2, hilang: 1 },
        { sumber: "vendor", dibawa: 5, pulang: false, rusak: 0, hilang: 0 },
        { sumber: "beli", dibawa: 3, pulang: false, rusak: 0, hilang: 0 },
        { sumber: "milik", dibawa: null, pulang: false, rusak: 0, hilang: 0 },
      ]),
    ).toEqual({ dimuat: 3, total: 4, dicekPulang: 1, perluPulang: 2, rusak: 2, hilang: 1 });
  });
});
