import { describe, expect, it } from "vitest";

import { saranDekor, teksDekorTim, teksPoVendor } from "./dekor";

const MELATI = { nama: "Melati Florist", kontak: "Bp. Tharmin", rekening: "BCA: 1234567890 a.n. Nama Contoh", florist: true };
const PEMESAN = { nama: "Ibu Ari", hp: "0812-0000-0000" };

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
  });

  it("blok dekor untuk tim tanpa harga", () => {
    const t = teksDekorTim({ tema: "Putih-Hijau", ambil: "Bunga diambil di Melati Florist, Sabtu 05.00", baris: [{ area: "Area VIP", nama: "Centerpiece RT 120", qty: 5, satuan: "set", catatan: "" }] });
    expect(t).toBe("💐 *Dekor (Putih-Hijau):*\n*Area VIP:*\n1. Centerpiece RT 120 = 5 set\n🌻 Bunga diambil di Melati Florist, Sabtu 05.00");
    expect(teksDekorTim({ tema: null, ambil: null, baris: [] })).toBe("");
  });
});
