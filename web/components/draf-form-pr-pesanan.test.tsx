import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { PemakaiDraf } from "@/components/draf-form";

const aksi = vi.hoisted(() => ({ simpanIsiPr: vi.fn(), ajukanPr: vi.fn(), simpanPesanan: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/app/(aplikasi)/belanja/actions", () => ({ ...aksi, batalkanPr: vi.fn(), kembalikanPr: vi.fn(), setujuiPr: vi.fn() }));
vi.mock("@/app/(aplikasi)/uang-muka/actions", () => ({ selesaikanPr: vi.fn() }));
vi.mock("@/app/(aplikasi)/ikut-menu-pesta/pesanan-actions", () => aksi);

import { EditorPr } from "@/app/(aplikasi)/belanja/[id]/editor-pr";
import { FormPesanan } from "@/app/(aplikasi)/ikut-menu-pesta/[id]/pesanan/baru/form-pesanan";

// Dua form ini belum punya data untuk dicoba di browser (D-288), jadi alur refresh-nya dijaga di sini.
const pr = (
  <PemakaiDraf value="7">
    <EditorPr id="1" bisaUbah lihatHarga={false} catatan="" bahan={[]} baris={[{ id: "9", idBahan: "3", nama: "Beras", perlu: "5", qtyBeli: "5.00", satuanBeli: "kg", note: null, manual: false, kategori: "bahan", hargaRab: "" }]} />
  </PemakaiDraf>
);
const pesanan = (
  <PemakaiDraf value="7">
    <FormPesanan idProgram="1" paket={[{ id: "2", judul: "Paket A", isi: ["Nasi"] }]} harga={50000} minPax={1} area="Bogor" pbjtPct={10} ongkirLuar={0} telat={null} />
  </PemakaiDraf>
);
const isi = (l: string) => screen.getByLabelText<HTMLInputElement>(l).value;
const ketik = (l: string, v: string) => act(async () => void fireEvent.change(screen.getByLabelText(l), { target: { value: v } }));
const draf = () => Object.keys(localStorage).filter((k) => k.startsWith("tiska-draf:7:")).length;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(cleanup);

it("isi PR kembali setelah refresh, hilang drafnya setelah disimpan", async () => {
  render(pr);
  await ketik("Jumlah beli Beras", "7,5");
  await ketik("Catatan Beras", "pandan wangi");
  cleanup();
  render(pr);
  await act(async () => {});
  expect([isi("Jumlah beli Beras"), isi("Catatan Beras")]).toEqual(["7,5", "pandan wangi"]);
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: /^simpan/i })));
  expect(aksi.simpanIsiPr).toHaveBeenCalledOnce();
  expect(draf()).toBe(0);
});

it("pesanan Ikut Menu Pesta kembali setelah refresh; ditolak server → draf tetap ada", async () => {
  aksi.simpanPesanan.mockResolvedValue({ ok: false, pesan: "Kuota penuh" });
  render(pesanan);
  await ketik("Nama penerima", "Ibu Uji");
  await ketik("Alamat kirim", "Jl. Contoh 1");
  cleanup();
  render(pesanan);
  await act(async () => {});
  expect([isi("Nama penerima"), isi("Alamat kirim")]).toEqual(["Ibu Uji", "Jl. Contoh 1"]);
  expect(draf()).toBe(1);
});

it("Ajukan yang lambat tidak meninggalkan draf palsu", async () => {
  aksi.ajukanPr.mockImplementation(() => new Promise((r) => setTimeout(r, 700)));
  render(pr);
  await ketik("Jumlah beli Beras", "8");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /ajukan/i }));
    await new Promise((r) => setTimeout(r, 900));
  });
  expect(aksi.ajukanPr).toHaveBeenCalledOnce();
  expect(draf()).toBe(0);
});
