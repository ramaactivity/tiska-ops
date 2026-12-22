import { describe, expect, it } from "vitest";

import { bacaJumlahTamu, barisUntukDisimpan, siapkanDokumen } from "./dokumen";

/* ==========================================================================
   TANDA HUBUNG YANG DIKETIK BERARTI KOSONG

   Orang mengetik "-" untuk menyatakan "tidak ada" — kebiasaan dari mengisi
   formulir kertas. Aplikasi memperlakukannya sebagai isi yang sah, dan
   hasilnya terbaca di dokumen yang dikirim ke klien: judul "INVOICE - -",
   karena jenis acaranya memang berisi satu tanda hubung.

   Ditemukan pemiliknya pada invoice sungguhan yang pertama.

   Yang dikosongkan HANYA nilai yang seluruhnya tanda hubung. Alamat seperti
   "The Telkom Hub - Jl. Gatot Subroto" harus tetap utuh — kalau aturannya
   terlalu rakus, justru alamat venue yang hilang dari dokumen.
   ========================================================================== */

const DASAR = {
  customer_id: "1",
  tanggal: "2026-06-30",
  tanggal_akhir: "2026-09-30",
  items: [{ item_name: "Nasi box", qty: "35", price: "78500" }],
};

function siapkan(tambahan: Record<string, unknown>) {
  const hasil = siapkanDokumen({ ...DASAR, ...tambahan }, { labelTanggalAkhir: "Jatuh tempo" });
  if (!hasil.ok) throw new Error("tidak lolos validasi: " + JSON.stringify(hasil.keadaan));
  return hasil.kolom;
}

describe("isian yang hanya berisi tanda hubung", () => {
  it("dikosongkan, bukan disimpan apa adanya", () => {
    const kolom = siapkan({
      event_type: "-",
      event_time: "  -  ",
      venue: "--",
      fnb_planner: "–",
      contact_person: "-",
      contact_phone: "-",
      notes: "-",
    });

    expect(kolom.event_type).toBeNull();
    expect(kolom.event_time).toBeNull();
    expect(kolom.venue).toBeNull();
    expect(kolom.fnb_planner).toBeNull();
    expect(kolom.contact_person).toBeNull();
    expect(kolom.contact_phone).toBeNull();
    expect(kolom.notes).toBeNull();
  });

  it("TIDAK mengosongkan isian yang kebetulan memuat tanda hubung", () => {
    const kolom = siapkan({
      venue: "The Telkom Hub - Jl. Gatot Subroto No.Kav.52",
      event_type: "Coffee Break - Pagi",
      contact_phone: "0813-1163-7295",
    });

    expect(kolom.venue).toBe("The Telkom Hub - Jl. Gatot Subroto No.Kav.52");
    expect(kolom.event_type).toBe("Coffee Break - Pagi");
    expect(kolom.contact_phone).toBe("0813-1163-7295");
  });

  it("merapikan spasi di tepi isian biasa", () => {
    expect(siapkan({ event_type: "  Gathering  " }).event_type).toBe("Gathering");
  });
});

/* ==========================================================================
   BIAYA TAMBAHAN BERNAMA

   Baris di luar service charge dan PB1, sama kedudukannya dengan delivery
   tetapi namanya bebas dan jumlahnya boleh lebih dari satu. Dokumen katering
   sungguhan memuat "Tim Servis utk Menu Buffet (1 orang)" dan "Tambahan
   Set-up & Layanan 1 Titik VIP Buffet" — bentuk yang tidak mungkin ditebak
   sebelumnya, jadi tidak bisa dijadikan kolom tetap.
   ========================================================================== */

function coba(tambahan: Record<string, unknown>) {
  return siapkanDokumen({ ...DASAR, ...tambahan }, { labelTanggalAkhir: "Jatuh tempo" });
}

describe("biaya tambahan", () => {
  it("masuk ke grand total tanpa mengubah subtotal", () => {
    const hasil = coba({
      biaya_tambahan: [
        { label: "Tim Servis utk Menu Buffet (1 orang)", amount: "350.000" },
        { label: "Tambahan Set-up & Layanan 1 Titik VIP Buffet", amount: "1.350.000" },
      ],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));

    // 35 x 78.500 = 2.747.500 — subtotalnya tidak boleh bergeser.
    expect(hasil.kolom.subtotal).toBe("2747500.00");
    expect(hasil.kolom.grand_total).toBe("4447500.00");
    expect(hasil.tambahan.map((b) => b.label)).toEqual([
      "Tim Servis utk Menu Buffet (1 orang)",
      "Tambahan Set-up & Layanan 1 Titik VIP Buffet",
    ]);
  });

  it("MEMBUANG baris yang kosong sama sekali", () => {
    // Orang menambah baris lalu berubah pikiran. Memaksanya menghapus baris
    // kosong sebelum boleh menyimpan hanya menghalangi.
    const hasil = coba({
      biaya_tambahan: [
        { label: "", amount: "" },
        { label: "Set-up panggung", amount: "500.000" },
        { label: "   ", amount: "  " },
      ],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.tambahan).toHaveLength(1);
    expect(hasil.kolom.grand_total).toBe("3247500.00");
  });

  it("MENOLAK jumlah yang tidak bernama", () => {
    // Angka tanpa keterangan di dokumen yang dikirim ke customer akan
    // ditanyakan balik, dan saat itu tidak ada yang masih ingat untuk apa.
    const hasil = coba({ biaya_tambahan: [{ label: "", amount: "750.000" }] });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.biaya_tambahan).toMatch(/namanya belum diisi/i);
  });

  it("menerima baris bernama yang jumlahnya belum diisi", () => {
    // Namanya sudah diketik, angkanya menyusul. Membuangnya diam-diam akan
    // menghapus ketikan orang tanpa memberitahu.
    const hasil = coba({ biaya_tambahan: [{ label: "Menyusul", amount: "" }] });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.tambahan).toHaveLength(1);
    expect(hasil.tambahan[0].amount.toString()).toBe("0");
  });
});

/* ==========================================================================
   KOLOM ANGKA YANG DIBIARKAN KOSONG

   Dilaporkan pemiliknya dari invoice sungguhan. Baris "PROPS VIP DECORATION
   - Set-up VIP Table" adalah judul kelompok: jumlah 0, kolom harga dibiarkan
   KOSONG, dan sub-item "Goblet (Gelas Kaki)" membawa angkanya (33 x 10.000).

   Penyimpanannya ditolak dengan kalimat "Baris 6: harga tidak boleh minus."
   Tidak ada angka minus di mana pun pada formulirnya. Kolom kosong terbaca
   sebagai "tidak terbaca", dan satu-satunya kalimat galat yang tersedia
   untuk keadaan itu menyebut minus — jadi orang mencari angka minus yang
   tidak pernah ada, pada baris yang justru memang seharusnya kosong.

   Dua hal yang dikunci: kolom kosong berarti NOL, dan kalimat galat harus
   menyebutkan keadaan yang sebenarnya.
   ========================================================================== */

describe("kolom angka yang dibiarkan kosong", () => {
  it("menerima judul kelompok yang kolom harganya kosong", () => {
    const hasil = coba({
      items: [
        {
          item_name: "PROPS VIP DECORATION - Set-up VIP Table",
          qty: "0",
          price: "",
          children: [{ item_name: "Goblet (Gelas Kaki)", unit: "Pcs", qty: "33", price: "10000" }],
        },
      ],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.subtotal).toBe("330000.00");
    expect(hasil.kolom.grand_total).toBe("330000.00");
  });

  it("memperlakukan harga kosong sebagai nol pada baris biasa", () => {
    const hasil = coba({
      items: [{ item_name: "Tenda", qty: "2", price: "", children: [] }],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.subtotal).toBe("0.00");
  });

  it("TIDAK menyebut minus untuk harga yang sekadar tidak terbaca", () => {
    const hasil = coba({
      items: [{ item_name: "Tenda", qty: "2", price: "dua ratus ribu", children: [] }],
    });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.items).toMatch(/tidak terbaca/i);
    expect(hasil.keadaan.galat?.items).not.toMatch(/minus/i);
  });

  it("tetap menolak harga yang benar-benar minus", () => {
    const hasil = coba({
      items: [{ item_name: "Tenda", qty: "2", price: "-5000", children: [] }],
    });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.items).toMatch(/tidak boleh minus/i);
  });
});

/* ==========================================================================
   JUDUL YANG TIDAK PUNYA ANGKA SAMA SEKALI

   Bentuk kedua dari judul kelompok, dilaporkan pemiliknya dari invoice
   sungguhan: "STALL/ GUBUKAN (10.30 WIB ready to serve) - Menu dari Luar",
   dengan empat sub-item yang semuanya hanya nama — Toge Goreng, Sate
   Cungkring, Bakso, Asinan Bogor Gedong Dalem. Tidak ada satu angka pun.

   Aturan sebelumnya hanya mengenali judul dari sub-item yang BERHARGA, jadi
   baris ini ditolak dan disuruh "isi dulu jumlah dan harga pada sub-itemnya"
   — padahal memang tidak ada yang ditagihkan di situ.

   Yang tetap harus ditolak adalah keadaan yang merugikan: harga terisi,
   jumlah nol. Baris itu tidak akan menagih apa pun padahal jelas dimaksudkan
   menagih, dan totalnya tetap terlihat wajar.
   ========================================================================== */

describe("judul tanpa angka", () => {
  it("menerima judul yang sub-itemnya hanya daftar nama", () => {
    const hasil = coba({
      items: [
        { item_name: "Nasi box", qty: "35", price: "78500", children: [] },
        {
          item_name: "STALL/ GUBUKAN (10.30 WIB ready to serve) - Menu dari Luar",
          qty: "0",
          price: "",
          children: [
            { item_name: "Toge Goreng" },
            { item_name: "Sate Cungkring" },
            { item_name: "Bakso" },
            { item_name: "Asinan Bogor Gedong Dalem" },
          ],
        },
      ],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));

    // Barisnya tidak menambah apa pun: subtotal tetap 35 x 78.500.
    expect(hasil.kolom.subtotal).toBe("2747500.00");
    expect(hasil.items[1].qtyD.toString()).toBe("0");
    expect(hasil.items[1].priceD.toString()).toBe("0");
  });

  it("menerima baris judul polos tanpa sub-item sama sekali", () => {
    // Bentuk yang dipakai di dokumen aslinya: "MEAL ARRANGEMENT",
    // "MESJID ISTIQLAL - Jakarta Pusat", "10.00 WIB ready to serve".
    const hasil = coba({
      items: [
        { item_name: "MEAL ARRANGEMENT", qty: "", price: "", children: [] },
        { item_name: "Nasi box", qty: "35", price: "78500", children: [] },
      ],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.subtotal).toBe("2747500.00");
  });

  it("TETAP MENOLAK harga yang terisi dengan jumlah nol", () => {
    // Inilah salah ketik yang merugikan, dan penjagaannya tidak boleh ikut
    // hilang: customer tidak jadi ditagih untuk sesuatu yang jelas hendak
    // ditagihkan, sementara totalnya tetap terlihat wajar.
    const hasil = coba({
      items: [{ item_name: "Nasi box", qty: "0", price: "78500", children: [] }],
    });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.items).toMatch(/tidak akan menagih apa pun/i);
  });

  it("menolak jumlah minus dengan menyebut minus", () => {
    const hasil = coba({
      items: [{ item_name: "Nasi box", qty: "-5", price: "78500", children: [] }],
    });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.items).toMatch(/jumlah tidak boleh minus/i);
  });
});

/* ==========================================================================
   POTONGAN DAN PEMBULATAN

   Diminta pemiliknya: baris "Rounded -65.000". Pembulatan dan diskon adalah
   baris yang MENGURANGI, dan di dokumen katering keduanya memang ditulis di
   bagian biaya tambahan, sesudah service charge dan PB1.

   Minus tetap ditolak pada BARIS ITEM, karena di sana ia selalu salah ketik —
   potongan tidak pernah ditulis sebagai harga satuan minus.

   Penjagaan yang menggantikannya: total dokumen tidak boleh minus. Dokumen
   bertotal minus berarti perusahaan yang berutang kepada customer, dan
   hampir selalu itu satu angka nol kelebihan pada baris potongannya.
   ========================================================================== */

describe("potongan dan pembulatan", () => {
  it("menerima biaya tambahan yang minus", () => {
    const hasil = coba({
      biaya_tambahan: [
        { label: "Tim Servis utk Menu Buffet (1 orang)", amount: "350.000" },
        { label: "Rounded", amount: "-65000" },
      ],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));

    // 2.747.500 + 350.000 - 65.000
    expect(hasil.kolom.grand_total).toBe("3032500.00");
    expect(hasil.tambahan[1].amount.toString()).toBe("-65000");
  });

  it("tidak mengubah PB1 maupun service charge", () => {
    // Potongan di sini berlaku SESUDAH kedua pungutan. Yang ingin memotong
    // sebelum pajak harus menurunkan harga itemnya, bukan menambah baris ini.
    const tanpa = coba({ service_charge_percent: "10", pb1_enabled: true, pb1_percent: "10" });
    const dengan = coba({
      service_charge_percent: "10",
      pb1_enabled: true,
      pb1_percent: "10",
      biaya_tambahan: [{ label: "Diskon", amount: "-500000" }],
    });

    if (!tanpa.ok || !dengan.ok) throw new Error("tidak lolos validasi");

    expect(dengan.kolom.service_charge_amount).toBe(tanpa.kolom.service_charge_amount);
    expect(dengan.kolom.pb1_amount).toBe(tanpa.kolom.pb1_amount);
  });

  it("menerima potongan yang tepat menghabiskan nilai dokumen", () => {
    // Acara yang digratiskan seluruhnya — sah, jadi yang dijaga bukan besar
    // potongannya melainkan totalnya.
    const hasil = coba({
      biaya_tambahan: [{ label: "Compliment penuh", amount: "-2747500" }],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.grand_total).toBe("0.00");
  });

  it("MENOLAK potongan yang membuat total menjadi minus", () => {
    // Satu angka nol kelebihan: -650.000 diketik -6.500.000.
    const hasil = coba({
      biaya_tambahan: [{ label: "Rounded", amount: "-6500000" }],
    });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.biaya_tambahan).toMatch(/melebihi nilai dokumen/i);
  });

  it("TETAP MENOLAK harga minus pada baris item", () => {
    const hasil = coba({
      items: [{ item_name: "Nasi box", qty: "35", price: "-78500", children: [] }],
    });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.items).toMatch(/harga tidak boleh minus/i);
  });

  it("menyebutkan contoh minus pada angka yang tidak terbaca", () => {
    const hasil = coba({ biaya_tambahan: [{ label: "Rounded", amount: "kurangi" }] });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.biaya_tambahan).toMatch(/-65\.000/);
  });
});

/* ==========================================================================
   TANGGAL ACARA LEBIH DARI SATU

   Jumlah hari DIHITUNG dari banyaknya tanggal, tidak diketik. Diketik
   terpisah, keduanya bisa berbeda — dan dokumen yang menyebut "3 hari"
   dengan dua tanggal tercetak tidak akan ditegur siapa pun.

   Tanggalnya dirakit sebagai tengah malam UTC. Kolomnya bertipe DATE; tengah
   malam SETEMPAT di zona timur tersimpan mundur sehari, dokumennya tetap
   terbit, dan hari yang salah itu baru ketahuan saat orang katering datang.
   ========================================================================== */

describe("tanggal acara", () => {
  it("menghitung jumlah hari dari banyaknya tanggal", () => {
    const hasil = coba({ event_dates: ["2026-05-10", "2026-05-12", "2026-05-15"] });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.event_days).toBe(3);
  });

  it("menyimpan tanggal PALING AWAL di kolom tanggal acara", () => {
    // Dikirim tidak urut; daftar quotation memakai kolom ini untuk mengurut.
    const hasil = coba({ event_dates: ["2026-05-15", "2026-05-10", "2026-05-12"] });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.event_date?.toISOString().slice(0, 10)).toBe("2026-05-10");
  });

  it("TIDAK menggeser tanggal sehari, di zona waktu mana pun", () => {
    const hasil = coba({ event_dates: ["2026-05-10"] });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    const t = hasil.tanggalAcara[0];

    // Diperiksa per bagian UTC, bukan lewat toISOString saja: ini yang gagal
    // kalau tanggalnya dirakit sebagai tengah malam setempat.
    expect([t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]).toEqual([2026, 5, 10]);
    expect(t.getUTCHours()).toBe(0);
  });

  it("membuang tanggal kembar sebelum menghitung harinya", () => {
    const hasil = coba({ event_dates: ["2026-05-10", "2026-05-10", "2026-05-11"] });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.event_days).toBe(2);
    expect(hasil.tanggalAcara).toHaveLength(2);
  });

  it("mengabaikan baris tanggal yang dibiarkan kosong", () => {
    const hasil = coba({ event_dates: ["2026-05-10", "", "  "] });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.event_days).toBe(1);
  });

  it("dokumen tanpa tanggal acara tetap boleh disimpan", () => {
    const hasil = coba({ event_dates: [] });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.event_date).toBeNull();
    expect(hasil.kolom.event_days).toBeNull();
  });

  it("MENOLAK bentuk tanggal yang bukan tahun-bulan-hari", () => {
    // new Date("2026") menghasilkan 1 Januari tanpa mengeluh sedikit pun.
    for (const buruk of ["2026", "10/05/2026", "besok"]) {
      const hasil = coba({ event_dates: [buruk] });
      expect(hasil.ok, `"${buruk}" seharusnya ditolak`).toBe(false);
      if (!hasil.ok) expect(hasil.keadaan.galat?.event_dates).toMatch(/tidak terbaca/i);
    }
  });
});

/* ==========================================================================
   KOLOM HARI PADA BARIS ITEM
   ========================================================================== */

describe("kolom hari", () => {
  it("mengalikan nilai baris dan menyimpannya", () => {
    const hasil = coba({
      items: [{ item_name: "Lunch box", day: "3", qty: "130", price: "58500", children: [] }],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.subtotal).toBe("22815000.00");
    expect(hasil.items[0].dayD.toString()).toBe("3");
  });

  it("KOSONG BERARTI SATU", () => {
    // Formulir dokumen lama tidak mengirim kolom ini sama sekali.
    const hasil = coba({
      items: [{ item_name: "Lunch box", qty: "130", price: "58500", children: [] }],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.subtotal).toBe("7605000.00");
    expect(hasil.items[0].dayD.toString()).toBe("1");
  });

  it("MENOLAK hari nol", () => {
    // Nol tidak dianggap satu: baris berhari nol tidak menagih apa pun,
    // sementara dokumennya tetap terlihat wajar.
    const hasil = coba({
      items: [{ item_name: "Lunch box", day: "0", qty: "130", price: "58500", children: [] }],
    });

    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.keadaan.galat?.items).toMatch(/minimal 1/i);
  });

  it("MENOLAK hari minus dan hari yang tidak terbaca", () => {
    for (const buruk of ["-2", "tiga"]) {
      const hasil = coba({
        items: [{ item_name: "Lunch box", day: buruk, qty: "130", price: "58500", children: [] }],
      });
      expect(hasil.ok, `"${buruk}" seharusnya ditolak`).toBe(false);
    }
  });

  it("menurunkan harinya ke sub-item yang disimpan", () => {
    // Baris sub-item yang tersimpan berhari 1 sementara nilainya sudah
    // dikali tiga adalah baris yang angkanya tidak menjelaskan nilainya.
    const hasil = coba({
      items: [
        {
          item_name: "Aneka Stall",
          day: "3",
          qty: "0",
          price: "",
          children: [{ item_name: "Bakwan Malang", qty: "35", price: "39500" }],
        },
      ],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));

    const { anak } = barisUntukDisimpan(hasil.items)[0];
    expect(anak[0].day).toBe("3.00");
    expect(anak[0].subtotal).toBe("4147500.00"); // 3 x 35 x 39.500
    expect(hasil.kolom.subtotal).toBe("4147500.00");
  });
});

/* ==========================================================================
   HARI PADA SUB-ITEM

   Diminta pemiliknya setelah kolom hari ada di baris induk. Yang menentukan
   bentuknya: hari sub-item yang DIBIARKAN KOSONG berarti "sama seperti
   induknya", bukan satu. Kalau kosong berarti satu, satu stall tiga hari
   mendadak hanya menagih sehari untuk seluruh isinya — sementara baris
   induknya tetap menyebut tiga hari, jadi dokumennya membantah dirinya
   sendiri.
   ========================================================================== */

describe("hari pada sub-item", () => {
  const stall = (anak: Record<string, unknown>[]) => ({
    items: [
      { item_name: "Aneka Stall", day: "3", qty: "0", price: "", children: anak },
    ],
  });

  it("KOSONG berarti mengikuti induknya", () => {
    const hasil = coba(stall([{ item_name: "Bakwan Malang", qty: "35", price: "39500" }]));

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.items[0].anakSiap[0].dayD.toString()).toBe("3");
    expect(hasil.kolom.subtotal).toBe("4147500.00"); // 3 x 35 x 39.500
  });

  it("boleh berbeda dari induknya", () => {
    // Satu menu yang hanya disajikan hari pertama dari tiga hari acara.
    const hasil = coba(
      stall([
        { item_name: "Bakwan Malang", qty: "35", price: "39500" },
        { item_name: "Tumpeng pembuka", day: "1", qty: "1", price: "500000" },
      ]),
    );

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.items[0].anakSiap[0].dayD.toString()).toBe("3");
    expect(hasil.items[0].anakSiap[1].dayD.toString()).toBe("1");

    // 3 x 35 x 39.500 + 1 x 1 x 500.000
    expect(hasil.kolom.subtotal).toBe("4647500.00");
  });

  it("harinya ikut tersimpan di baris sub-itemnya", () => {
    const hasil = coba(
      stall([{ item_name: "Tumpeng pembuka", day: "1", qty: "1", price: "500000" }]),
    );

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    const { anak } = barisUntukDisimpan(hasil.items)[0];
    expect(anak[0].day).toBe("1.00");
    expect(anak[0].subtotal).toBe("500000.00");
  });

  it("MENOLAK hari sub-item yang nol atau tidak terbaca", () => {
    for (const buruk of ["0", "-1", "dua"]) {
      const hasil = coba(
        stall([{ item_name: "Bakwan Malang", day: buruk, qty: "35", price: "39500" }]),
      );
      expect(hasil.ok, `"${buruk}" seharusnya ditolak`).toBe(false);
      if (!hasil.ok) expect(hasil.keadaan.galat?.items).toMatch(/sub-item 1/i);
    }
  });

  it("sub-item tanpa angka tidak terpengaruh hari induknya", () => {
    // Daftar isi paket: tidak berharga, jadi tetap nol berapa pun harinya.
    const hasil = coba({
      items: [
        {
          item_name: "Lunch Box",
          day: "3",
          qty: "130",
          price: "58500",
          children: [{ item_name: "Nasi Putih" }, { item_name: "Kerupuk" }],
        },
      ],
    });

    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    expect(hasil.kolom.subtotal).toBe("22815000.00"); // 3 x 130 x 58.500
  });
});

describe("PPN sewa alat (D-015, D-039)", () => {
  it("baris sewa alat kena PPN 11%, persennya ikut tersimpan", () => {
    const kolom = siapkan({
      pb1_enabled: true,
      pb1_percent: "10",
      ppn_percent: "11",
      items: [
        { item_name: "Nasi box", qty: "10", price: "100000" },
        { item_name: "Chafing dish", qty: "4", price: "250000", charge_pb1: false, charge_service: false, charge_ppn: true },
      ],
    });
    expect(kolom.pb1_amount).toBe("100000.00");
    expect(kolom.ppn_percent).toBe("11.00");
    expect(kolom.ppn_amount).toBe("110000.00");
    expect(kolom.grand_total).toBe("2210000.00");
  });

  it("tanpa baris sewa alat → PPN kosong, dokumen lama tidak berubah", () => {
    const kolom = siapkan({ ppn_percent: "11" });
    expect(kolom.ppn_percent).toBeNull();
    expect(kolom.ppn_amount).toBe("0.00");
  });
});

/* ==========================================================================
   GALAT HARUS MENUNJUK TEMPATNYA (Rama, 16 Nov 2026)

   Invoice berbaris banyak ditolak dengan "Ada isian yang belum benar. Periksa tanda merah." padahal tidak ada tanda
   merah yang terlihat: penyebabnya satu baris kosong di akhir ("Baris baru"), dan pesannya tidak menyebut baris mana.
   ========================================================================== */
describe("galat beralamat", () => {
  const isi = (items: unknown[], lain: Record<string, unknown> = {}) =>
    siapkanDokumen({ ...DASAR, ...lain, items }, { labelTanggalAkhir: "Jatuh tempo" });

  it("baris yang benar-benar kosong dibuang, dokumen tetap tersimpan", () => {
    const h = isi([
      { kunci: "a", item_name: "LUNCH BUFFET", qty: "35", price: "100000", children: [{ kunci: "a1", item_name: "Nasi" }, { item_name: "" }] },
      { kunci: "b", item_name: "", qty: "1", price: "", children: [] },
      { kunci: "c", item_name: "  ", qty: "1", price: "", children: [{ item_name: "" }] },
    ]);
    if (!h.ok) throw new Error(JSON.stringify(h.keadaan));
    expect(h.items).toHaveLength(1);
  });

  it("baris berharga tanpa nama ditolak dengan nomor baris dan kuncinya", () => {
    const h = isi([
      { kunci: "a", item_name: "LUNCH BUFFET", qty: "35", price: "100000" },
      { kunci: "b", item_name: "", qty: "2", price: "50000" },
    ]);
    expect(h.ok).toBe(false);
    if (h.ok) return;
    expect(h.keadaan.pesan).toMatch(/1 isian perlu dibetulkan/);
    expect(h.keadaan.rincian).toEqual([
      expect.objectContaining({ kolom: "item_name", kunciBaris: "b", pesan: expect.stringMatching(/^Baris 2 \(tanpa nama\): nama item belum diisi/) }),
    ]);
  });

  it("isi (sub-item) yang terlalu panjang menunjuk baris & isinya, berbahasa Indonesia", () => {
    const h = isi([{ kunci: "a", item_name: "BUFFET", qty: "1", price: "1000", children: [{ kunci: "a9", item_name: "x".repeat(300) }] }]);
    expect(h.ok).toBe(false);
    if (h.ok) return;
    const [r] = h.keadaan.rincian ?? [];
    expect(r).toMatchObject({ kunciBaris: "a", kunciIsi: "a9", kolom: "item_name" });
    expect(r.pesan).toMatch(/Baris 1 "BUFFET", isi ke-1/);
    expect(r.pesan).toMatch(/maksimal 255 huruf/);
    expect(r.pesan).not.toMatch(/Too big|Invalid/);
  });

  it("kolom tingkat atas yang tidak dikenal disebut namanya", () => {
    const h = isi([{ item_name: "Nasi box", qty: "35", price: "78500" }], { event_category: "pesta-aneh" });
    expect(h.ok).toBe(false);
    if (h.ok) return;
    expect(h.keadaan.rincian?.[0]).toMatchObject({ kolom: "event_category", pesan: expect.stringMatching(/^Jenis acara: pilihannya tidak dikenali/) });
  });

  it("galat setelah skema (jumlah minus) juga beralamat, kalimat lamanya tetap", () => {
    const h = isi([{ kunci: "z", item_name: "Nasi box", qty: "-3", price: "78500" }]);
    expect(h.ok).toBe(false);
    if (h.ok) return;
    expect(h.keadaan.galat?.items).toMatch(/jumlah tidak boleh minus/);
    expect(h.keadaan.rincian?.[0]).toMatchObject({ kunciBaris: "z", kolom: "qty" });
  });

  it("galat lain (biaya tambahan tanpa nama) masuk daftar rincian", () => {
    const h = isi([{ item_name: "Nasi box", qty: "35", price: "78500" }], { biaya_tambahan: [{ label: "", amount: "5000" }] });
    expect(h.ok).toBe(false);
    if (h.ok) return;
    expect(h.keadaan.rincian?.[0]).toMatchObject({ kolom: "biaya_tambahan" });
    expect(h.keadaan.pesan).toMatch(/perlu dibetulkan/);
  });
});

describe("catatan di bawah menu & satuan (D-208, D-199)", () => {
  it("catatan tersimpan rapi, kosong jadi null; satuan baku huruf kecil", () => {
    const hasil = siapkanDokumen(
      {
        ...DASAR,
        items: [
          { item_name: "Coffee Break Triplo", qty: "80", price: "85000", unit: "Pax", catatan: "  Afternoon Snack  " },
          { item_name: "Nasi box", qty: "35", price: "78500", catatan: "   " },
        ],
      },
      { labelTanggalAkhir: "Jatuh tempo" },
    );
    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    const [a, b] = barisUntukDisimpan(hasil.items);
    expect(a.induk.note).toBe("Afternoon Snack");
    expect(a.induk.unit).toBe("pax");
    expect(b.induk.note).toBeNull();
  });

  it("catatan lebih dari 500 huruf ditolak dengan pesan", () => {
    const hasil = siapkanDokumen({ ...DASAR, items: [{ item_name: "Nasi box", qty: "1", price: "1", catatan: "x".repeat(501) }] }, { labelTanggalAkhir: "Jatuh tempo" });
    expect(hasil.ok).toBe(false);
  });
});

describe("baris Sewa alat (D-209)", () => {
  it("tersimpan dengan kind 'alat' + equipment_id; baris menu tetap kind null", () => {
    const hasil = siapkanDokumen(
      {
        ...DASAR,
        items: [
          { item_name: "Nasi box", qty: "35", price: "78500" },
          { item_name: "Kursi Futura + stretch cover putih", qty: "100", price: "35.000", unit: "set", jenis: "alat", equipment_id: "8", charge_ppn: true, charge_pb1: false, charge_service: false },
        ],
      },
      { labelTanggalAkhir: "Jatuh tempo" },
    );
    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));
    const [menu, alat] = barisUntukDisimpan(hasil.items);
    expect(menu.induk.kind).toBeNull();
    expect(menu.induk.equipment_id ?? null).toBeNull();
    expect(alat.induk.kind).toBe("alat");
    expect(String(alat.induk.equipment_id)).toBe("8");
    expect(alat.induk.charge_ppn).toBe(true);
    expect(alat.induk.charge_pb1).toBe(false);
  });
});

describe("catatan untuk dapur & tim (D-212)", () => {
  it("tersimpan di kolom sendiri, terpisah dari catatan klien; kosong jadi null", () => {
    const isi = siapkanDokumen({ ...DASAR, notes: "Ref Quo 12", catatan_dapur: "  Sambal dipisah  " }, { labelTanggalAkhir: "Jatuh tempo" });
    if (!isi.ok) throw new Error(JSON.stringify(isi.keadaan));
    expect(isi.kolom.notes).toBe("Ref Quo 12");
    expect(isi.kolom.kitchen_notes).toBe("Sambal dipisah");
    const kosong = siapkanDokumen({ ...DASAR, catatan_dapur: "   " }, { labelTanggalAkhir: "Jatuh tempo" });
    if (!kosong.ok) throw new Error(JSON.stringify(kosong.keadaan));
    expect(kosong.kolom.kitchen_notes).toBeNull();
  });
});

describe("jam berangkat order retail (D-283)", () => {
  it("retail: jam berangkat tersimpan dirapikan, jam tiba tetap di event_time; event: jam berangkat dibuang", () => {
    const retail = siapkanDokumen({ ...DASAR, order_type: "retail", depart_time: "9:30", event_time: "11.00" }, { labelTanggalAkhir: "Jatuh tempo" });
    if (!retail.ok) throw new Error(JSON.stringify(retail.keadaan));
    expect(retail.kolom.depart_time).toBe("09.30");
    expect(retail.kolom.event_time).toBe("11.00");
    const event = siapkanDokumen({ ...DASAR, order_type: "event", depart_time: "09.30" }, { labelTanggalAkhir: "Jatuh tempo" });
    if (!event.ok) throw new Error(JSON.stringify(event.keadaan));
    expect(event.kolom.depart_time).toBeNull();
    const kosong = siapkanDokumen({ ...DASAR, order_type: "retail", depart_time: "" }, { labelTanggalAkhir: "Jatuh tempo" });
    if (!kosong.ok) throw new Error(JSON.stringify(kosong.keadaan));
    expect(kosong.kolom.depart_time).toBeNull();
    expect(siapkanDokumen({ ...DASAR, order_type: "retail", depart_time: "pagi" }, { labelTanggalAkhir: "Jatuh tempo" }).ok).toBe(false);
  });
});

describe("layanan nominal + keterangan (D-215)", () => {
  const BUFFET = [{ item_name: "Buffet", qty: "1", pax: "100", price: "50.000", charge_service: true, charge_pb1: true }];

  it("nominal menggantikan persen & minimum; tidak kena PBJT; keterangan tersimpan", () => {
    const isi = siapkanDokumen(
      { ...DASAR, items: BUFFET, pb1_enabled: true, pb1_percent: "10", service_charge_percent: "15", service_charge_minimum: "1.500.000", service_charge_flat: "2.500.000", service_charge_label: " Min. Layanan Penyediaan Perlengkapan Buffet " },
      { labelTanggalAkhir: "Jatuh tempo" },
    );
    if (!isi.ok) throw new Error(JSON.stringify(isi.keadaan));
    expect(isi.kolom.service_charge_amount).toBe("2500000.00");
    expect(isi.kolom.service_charge_flat).toBe("2500000.00");
    expect(isi.kolom.service_charge_label).toBe("Min. Layanan Penyediaan Perlengkapan Buffet");
    expect(isi.kolom.service_charge_percent).toBeNull();
    expect(isi.kolom.service_charge_minimum).toBeNull();
    // 5.000.000 + layanan 2.500.000 + PBJT 10% dari makanan saja 500.000
    expect(isi.kolom.grand_total).toBe("8000000.00");
  });

  it("nominal kosong → persen + minimum seperti sebelumnya, tanpa keterangan", () => {
    const isi = siapkanDokumen({ ...DASAR, items: BUFFET, service_charge_percent: "15", service_charge_minimum: "1.500.000", service_charge_flat: "", service_charge_label: "abaikan" }, { labelTanggalAkhir: "Jatuh tempo" });
    if (!isi.ok) throw new Error(JSON.stringify(isi.keadaan));
    expect(isi.kolom.service_charge_amount).toBe("1500000.00");
    expect(isi.kolom.service_charge_flat).toBeNull();
    expect(isi.kolom.service_charge_label).toBeNull();
  });

  it("sama totalnya dengan layanan yang diketik di Biaya tambahan (cara lama) — tombol pindah tidak mengubah angka", () => {
    const lama = siapkanDokumen({ ...DASAR, items: BUFFET, biaya_tambahan: [{ label: "Layanan Service Penyediaan dan Peralatan Buffet", amount: "2.500.000" }] }, { labelTanggalAkhir: "Jatuh tempo" });
    const baru = siapkanDokumen({ ...DASAR, items: BUFFET, service_charge_flat: "2.500.000", service_charge_label: "Layanan Service Penyediaan dan Peralatan Buffet" }, { labelTanggalAkhir: "Jatuh tempo" });
    if (!lama.ok || !baru.ok) throw new Error("gagal");
    expect(baru.kolom.grand_total).toBe(lama.kolom.grand_total);
  });
});

/* ==========================================================================
   CATATAN & PAX DI SUB-ITEM (20 Nov)

   Atasan ingin catatan di bawah isi paket ("Sajikan dengan selai" di bawah
   Roti Tawar). Sekalian dikunci: pax sub-item ikut tersimpan — sebelumnya
   subtotalnya sudah dikali pax tetapi pax-nya sendiri hilang saat disimpan.
   ========================================================================== */

describe("sub-item: catatan & pax", () => {
  it("catatan dan pax sub-item ikut siap disimpan; catatan kosong = null", () => {
    const hasil = siapkanDokumen(
      {
        ...DASAR,
        items: [
          {
            item_name: "STARTER",
            qty: "0",
            price: "",
            children: [
              { item_name: "Roti Tawar", catatan: "  Sajikan dengan Selai Strawberry  " },
              { item_name: "Bakwan Udang", catatan: "   " },
              { item_name: "Es Teh", qty: "2", pax: "50", price: "5000" },
            ],
          },
        ],
      },
      { labelTanggalAkhir: "Jatuh tempo" },
    );
    if (!hasil.ok) throw new Error(JSON.stringify(hasil.keadaan));

    const { anak } = barisUntukDisimpan(hasil.items)[0];
    expect(anak.map((a) => a.note)).toEqual(["Sajikan dengan Selai Strawberry", null, null]);
    expect(anak[2].pax).toBe(50);
    expect(anak[2].subtotal).toBe("500000.00"); // 2 x 50 x 5.000
  });

  it("catatan sub-item lebih dari 500 huruf ditolak", () => {
    const hasil = siapkanDokumen(
      { ...DASAR, items: [{ item_name: "STARTER", qty: "0", price: "", children: [{ item_name: "Roti", catatan: "x".repeat(501) }] }] },
      { labelTanggalAkhir: "Jatuh tempo" },
    );
    expect(hasil.ok).toBe(false);
  });
});

describe("bacaJumlahTamu (audit 7 Des 2026)", () => {
  it("menerima angka berikut kata/simbol, menanyakan dua angka", () => {
    expect(bacaJumlahTamu("300")).toBe(300);
    expect(bacaJumlahTamu("300 pax")).toBe(300);
    expect(bacaJumlahTamu("±300")).toBe(300);
    expect(bacaJumlahTamu("1.200 orang")).toBe(1200);
    expect(bacaJumlahTamu("")).toBeNull();
    expect(bacaJumlahTamu(null)).toBeNull();
    expect(bacaJumlahTamu("300-350")).toBeUndefined();
    expect(bacaJumlahTamu("banyak")).toBeUndefined();
  });
});
