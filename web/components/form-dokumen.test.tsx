import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* ==========================================================================
   MENGGANTI CUSTOMER HARUS IKUT MENGGANTI KONTAKNYA

   Bug yang ditemukan pemiliknya saat memasukkan invoice sungguhan: ia memilih
   customer, kontaknya terisi, lalu mengganti ke customer lain — dan nama
   kontak serta teleponnya TETAP milik customer pertama.

   Sebabnya satu baris: `lama.contact_person || p?.contact_person`. Begitu
   kolomnya terisi, ia tidak pernah diganti lagi. Niat aslinya menjaga ketikan
   sendiri agar tidak tertimpa, tetapi akibatnya kontak customer pertama
   menempel pada semua customer berikutnya — dan itu tercetak di dokumen yang
   dikirim ke klien.

   Dua hal dikunci di sini, dan keduanya harus benar sekaligus:

   1. Ganti customer -> kontaknya ikut berganti.
   2. Kontak yang DIKETIK SENDIRI tidak boleh hilang. Sebuah acara bisa
      ditangani orang lain, bukan PIC yang tercatat di data customer.
   ========================================================================== */

vi.mock("next/navigation", () => ({
  unstable_rethrow: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// Aksi server menu (D-159) menyentuh database — di tes form cukup tiruannya.
vi.mock("@/app/(aplikasi)/menu/actions", () => ({ kategoriMenuDariDokumen: vi.fn(), daftarkanMenuDariDokumen: vi.fn() }));
vi.mock("@/app/(aplikasi)/peralatan/actions", () => ({ daftarkanAlatDariDokumen: vi.fn() }));
vi.mock("@/app/(aplikasi)/pelanggan/actions", () => ({ simpanPelanggan: vi.fn() }));

import { FormDokumen } from "./form-dokumen";

// Draft otomatis (D-287) tidak boleh menular antar tes.
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

const PELANGGAN = [
  { id: "1", nama: "House of Sekar", kode: "CUST-0001", contact_person: "Ibu Yuniar", phone: "0811-111" },
  { id: "2", nama: "MEY Bakery", kode: "CUST-0002", contact_person: "Ibu Amey", phone: "0822-222" },
  { id: "3", nama: "Tanpa PIC", kode: "CUST-0003", contact_person: null, phone: null },
];

const ISTILAH = {
  kata: "invoice",
  labelTanggal: "Tanggal invoice",
  labelTanggalAkhir: "Jatuh tempo",
  tombolSimpan: "Simpan invoice",
  batalHref: "/tagihan",
};

const ISI_AWAL = {
  customer_id: "",
  contact_person: "",
  contact_phone: "",
  tanggal: "2026-10-01",
  tanggal_akhir: "2026-10-15",
  event_dates: [],
  event_type: "",
  event_time: "",
  guest_count: "",
  fnb_planner: "",
  venue: "",
  notes: "",
  catatan_dapur: "",
  service_charge_percent: "",
  service_charge_minimum: "",
  service_charge_flat: "",
  service_charge_label: "",
  delivery_amount: "",
  biaya_tambahan: [],
  pb1_enabled: false,
  pb1_percent: "10",
  signatory_id: "",
  po_reference: "",
  show_payment_terms: false,
  payment_terms: "",
  items: [],
};

function pasang() {
  render(
    <FormDokumen
      pemakai="41"
      isiAwal={ISI_AWAL}
      aksi={async () => ({})}
      istilah={ISTILAH}
      pelanggan={PELANGGAN}
      penandatangan={[]}
    />,
  );

  return {
    pilihan: screen.getByLabelText(/^customer/i) as HTMLInputElement,
    kontak: screen.getByLabelText(/nama kontak/i) as HTMLInputElement,
    telepon: screen.getByLabelText(/telepon/i) as HTMLInputElement,
  };
}

/** Memilih customer lewat kotak cari: ketik namanya, klik hasilnya. */
async function pilihCustomer(kotak: HTMLInputElement, id: string) {
  const nama = PELANGGAN.find((p) => p.id === id)!.nama;
  await userEvent.click(kotak);
  await userEvent.type(kotak, nama);
  const opsi = screen.getByRole("option", { name: new RegExp(nama) });
  await userEvent.click(within(opsi).getByRole("button"));
}

describe("FormDokumen — memilih customer", () => {
  it("mengisi kontak dari customer yang dipilih", async () => {
    const { pilihan, kontak, telepon } = pasang();

    await pilihCustomer(pilihan, "1");

    expect(kontak.value).toBe("Ibu Yuniar");
    expect(telepon.value).toBe("0811-111");
  });

  it("MENGGANTI kontak ketika customernya diganti", async () => {
    const { pilihan, kontak, telepon } = pasang();

    await pilihCustomer(pilihan, "1");
    await pilihCustomer(pilihan, "2");

    // Inti bug-nya: dulu keduanya tetap milik House of Sekar.
    expect(kontak.value).toBe("Ibu Amey");
    expect(telepon.value).toBe("0822-222");
  });

  it("mengosongkan kontak kalau customer barunya tidak punya PIC", async () => {
    const { pilihan, kontak, telepon } = pasang();

    await pilihCustomer(pilihan, "1");
    await pilihCustomer(pilihan, "3");

    // Membiarkan "Ibu Yuniar" di sini lebih berbahaya daripada kosong: nama
    // itu akan tercetak di dokumen untuk customer yang sama sekali lain.
    expect(kontak.value).toBe("");
    expect(telepon.value).toBe("");
  });

  it("tidak menghapus kontak yang diketik sendiri", async () => {
    const { pilihan, kontak } = pasang();

    await pilihCustomer(pilihan, "1");
    await userEvent.clear(kontak);
    await userEvent.type(kontak, "Pak Dedi dari WO");

    await pilihCustomer(pilihan, "2");

    // Sebuah acara bisa ditangani orang lain, bukan PIC yang tercatat.
    expect(kontak.value).toBe("Pak Dedi dari WO");
  });
});

describe("FormDokumen — isian pax", () => {
  /*
   * Kolom pax PERNAH HILANG dari formulir ini tanpa satu pun galat.
   *
   * Kolomnya sudah ada di database, jalur simpannya sudah menerimanya, dan
   * halaman ubah sudah mengirimkannya — tetapi isiannya tidak pernah
   * terpasang di layar. Tipe BarisForm waktu itu belum menuntut pax, jadi
   * nilai yang dikirim halaman ubah dibuang diam-diam, tsc tidak berkata
   * apa-apa, dan seluruh tes tetap hijau. Yang akan menemukannya adalah
   * orang yang membuka formulirnya dan tidak menemukan kolom yang
   * dijanjikan.
   *
   * Tes ini memeriksa isiannya benar-benar ADA di layar, sebab tipe saja
   * tidak cukup: tipe hanya menuntut datanya mengalir, bukan ada tempat
   * untuk mengetiknya.
   */
  function pasangDenganSatuBaris() {
    render(
      <FormDokumen
      pemakai="41"
        isiAwal={{
          ...ISI_AWAL,
          items: [
            {
              kunci: "b1",
              product_id: "",
              day: "3",
              item_name: "LUNCH BOX",
              unit: "Box",
              qty: "130",
              pax: "",
              price: "50000",
              is_compliment: false,
              charge_service: true,
              charge_pb1: true,
              children: [],
            },
          ],
        }}
        aksi={async () => ({})}
        istilah={ISTILAH}
        pelanggan={PELANGGAN}
        penandatangan={[]}
      />,
    );
  }

  it("menyediakan tempat mengetik pax pada tiap baris", () => {
    pasangDenganSatuBaris();
    expect(screen.getByLabelText(/jumlah pax baris 1/i)).toBeTruthy();
  });

  it("menawarkan 1 sebagai pengali bawaannya", () => {
    // Pax ikut mengalikan nilai baris, dan kosong berarti satu. Angka itu
    // ditampilkan supaya yang mengetik tahu barisnya tidak akan bernilai
    // nol kalau kolomnya dibiarkan kosong.
    pasangDenganSatuBaris();

    const isian = screen.getByLabelText(/jumlah pax baris 1/i) as HTMLInputElement;
    expect(isian.placeholder).toBe("1");
    expect(isian.value, "pax terisi sendiri, padahal seharusnya hanya tawaran").toBe("");
  });
});

describe("FormDokumen — referensi PO", () => {
  /*
   * Kolomnya HANYA ADA DI TABEL INVOICES. Memunculkannya di formulir
   * quotation akan membuat yang mengetiknya mengira nomor itu tersimpan,
   * padahal hilang begitu disimpan — tanpa galat apa pun, sebab nilainya
   * memang tidak pernah dikirim ke tabel mana pun.
   */
  function pasangDengan(pakai: boolean) {
    render(
      <FormDokumen
      pemakai="41"
        isiAwal={ISI_AWAL}
        aksi={async () => ({})}
        istilah={ISTILAH}
        pelanggan={PELANGGAN}
        penandatangan={[]}
        pakaiReferensiPo={pakai}
      />,
    );
  }

  it("ada pada invoice", () => {
    pasangDengan(true);
    expect(screen.getByLabelText(/referensi po/i)).toBeTruthy();
  });

  it("TIDAK ADA ketika tidak diminta halamannya", () => {
    pasangDengan(false);
    expect(screen.queryByLabelText(/referensi po/i)).toBeNull();
  });

  it("tidak muncul kalau prop-nya tidak disebut sama sekali", () => {
    // Bawaannya mati. Quotation tidak perlu menyebut apa pun untuk
    // memastikan kolomnya tidak ikut.
    render(
      <FormDokumen
      pemakai="41"
        isiAwal={ISI_AWAL}
        aksi={async () => ({})}
        istilah={ISTILAH}
        pelanggan={PELANGGAN}
        penandatangan={[]}
      />,
    );

    expect(screen.queryByLabelText(/referensi po/i)).toBeNull();
  });
});

/* ==========================================================================
   ISIAN TIDAK BOLEH HILANG (D-287)

   29 Des 2026: aplikasi diperbarui saat owner sedang mengisi quotation; simpannya ditolak ("Failed to find Server
   Action"), halaman dimuat ulang, dan dua jam isian hilang. Tes ini mengunci: memuat ulang mengembalikan isian, simpan
   yang gagal tidak menghapus draft, dan hanya simpan yang berhasil yang menghapusnya.
   ========================================================================== */
describe("draft otomatis", () => {
  const gambar = (aksi: () => Promise<object> = async () => ({}), pemakai = "41") =>
    render(<FormDokumen pemakai={pemakai} isiAwal={{ ...ISI_AWAL, order_type: "event", customer_id: "1" }} aksi={aksi} istilah={ISTILAH} pelanggan={PELANGGAN} penandatangan={[]} />);
  const menu = () => document.querySelector<HTMLInputElement>("[data-nama-baris]")!;
  const jumlahDraf = () => Object.keys(localStorage).filter((k) => k.startsWith("tiska-draf:")).length;
  const siap = () => act(() => new Promise((r) => setTimeout(r, 20)));
  const isiMenu = async () => {
    await siap();
    await userEvent.type(menu(), "Nasi Goreng Kampung");
    await userEvent.type(document.querySelector<HTMLInputElement>('input[id^="harga-"]')!, "125000");
  };
  const kirim = async () => {
    await userEvent.click(screen.getAllByRole("button", { name: /Simpan invoice/ })[0]);
    await userEvent.click(await screen.findByRole("button", { name: /simpan$/i }));
    await siap();
  };

  it("membuka form tanpa mengisi tidak membuat draft", async () => {
    gambar();
    await siap();
    expect(jumlahDraf()).toBe(0);
  });

  it("dimuat ulang di tab yang sama: isian kembali", async () => {
    const { unmount } = gambar();
    await isiMenu();
    unmount();
    gambar();
    await siap();
    expect(menu().value).toBe("Nasi Goreng Kampung");
    expect(screen.getByText("Isian terakhir Anda sudah dikembalikan")).toBeTruthy();
  });

  it("tab/browser baru: ditawarkan dulu, lalu Lanjutkan mengisinya; akun lain tidak melihatnya", async () => {
    const { unmount } = gambar();
    await isiMenu();
    unmount();
    sessionStorage.clear();
    const lain = gambar(undefined, "7");
    await siap();
    expect(screen.queryByRole("button", { name: "Lanjutkan" })).toBeNull();
    lain.unmount();
    gambar();
    await siap();
    expect(menu().value).toBe("");
    await userEvent.click(screen.getByRole("button", { name: "Lanjutkan" }));
    await siap();
    expect(menu().value).toBe("Nasi Goreng Kampung");
  });

  it.each([
    ["aplikasi diperbarui", Object.assign(new Error("x"), { name: "UnrecognizedActionError" }), /baru saja diperbarui/],
    ["internet putus", new TypeError("Failed to fetch"), /Koneksi terputus/],
  ])("simpan gagal karena %s: form & draft tetap ada", async (_, galat, pesan) => {
    gambar(async () => {
      throw galat;
    });
    await isiMenu();
    await kirim();
    expect(screen.getByText(pesan)).toBeTruthy();
    expect(menu().value).toBe("Nasi Goreng Kampung");
    expect(jumlahDraf()).toBe(1);
  });

  it("simpan berhasil: draft dihapus", async () => {
    gambar(async () => {
      throw Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;push;/tagihan/9?tersimpan=1;307;" });
    });
    await isiMenu();
    expect(jumlahDraf()).toBe(1);
    await kirim();
    expect(jumlahDraf()).toBe(0);
  });
});
