import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useActionState, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { denganDraf, KabarDraf, patokanBeda, PemakaiDraf, useDraf, useIsian } from "@/components/draf-form";
import { IsianRupiahForm } from "@/components/isian-rupiah";
import { Input } from "@/components/ui/input";
import { kirimTanpaReset } from "@/lib/kirim-tanpa-reset";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

type Hasil = { sukses?: boolean; pesan?: string };
const simpan = vi.fn<(s: Hasil, d: FormData) => Promise<Hasil>>();

function Isi({ awal = "" }: { id: string; awal?: string; mati?: boolean }) {
  const draf = useDraf();
  const [keadaan, kirim] = useActionState(draf.aksi(simpan), {});
  const [chip, setChip] = useIsian("chip", "a");
  const [buka, setBuka] = useState(true);
  return (
    <form onSubmit={kirimTanpaReset(kirim)} aria-label="form">
      {keadaan.pesan ? <p>{keadaan.pesan}</p> : null}
      <button type="button" onClick={() => setBuka(!buka)}>tutup-buka</button>
      <button type="button" onClick={() => setChip("b")}>chip {chip}</button>
      {buka ? (
        <>
          <Input name="nama" defaultValue={awal} aria-label="nama" />
          <Input name="sandi" type="password" aria-label="sandi" />
          <IsianRupiahForm name="harga" aria-label="harga" />
        </>
      ) : null}
      <button type="submit">simpan</button>
    </form>
  );
}
const Uji = denganDraf(Isi, (p) => ({ kunci: `uji:${p.id}`, kata: "uji", ubah: Boolean(p.awal), mati: p.mati }));
const pasang = (props: Partial<Parameters<typeof Isi>[0]> = {}) => render(<PemakaiDraf value="7"><Uji id="1" {...props} /></PemakaiDraf>);
const isi = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;
const ketik = (label: string, v: string) => act(async () => void fireEvent.input(screen.getByLabelText(label), { target: { value: v } }));
const klik = (nama: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name: nama })));
const draf = () => Object.keys(localStorage).filter((k) => k.startsWith("tiska-draf:7:"));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  simpan.mockReset();
});
afterEach(cleanup);

describe("draft form (D-288)", () => {
  it("membuka form tanpa mengetik tidak membuat draft", async () => {
    await act(async () => void pasang());
    expect(draf()).toHaveLength(0);
  });

  it("refresh di tab yang sama mengembalikan isian biasa, rupiah, dan pilihan", async () => {
    await act(async () => void pasang());
    await ketik("nama", "Pak Budi");
    await ketik("harga", "1500000");
    await klik("chip a");
    cleanup();
    await act(async () => void pasang());
    expect([isi("nama"), isi("harga")]).toEqual(["Pak Budi", "1.500.000"]);
    expect(screen.getByText("chip b")).toBeTruthy();
    expect(screen.getByText("Isian terakhir Anda sudah dikembalikan")).toBeTruthy();
  });

  it("tab baru: ditawarkan dulu, bukan diisikan diam-diam", async () => {
    await act(async () => void pasang());
    await ketik("nama", "Pak Budi");
    cleanup();
    sessionStorage.clear();
    await act(async () => void pasang());
    expect(isi("nama")).toBe("");
    await klik("Lanjutkan");
    expect(isi("nama")).toBe("Pak Budi");
  });

  it("dialog ditutup lalu dibuka lagi: ketikan & draft tetap ada", async () => {
    await act(async () => void pasang());
    await ketik("nama", "Pak Budi");
    await klik("tutup-buka");
    await klik("tutup-buka");
    expect(isi("nama")).toBe("Pak Budi");
    expect(draf()).toHaveLength(1);
  });

  it("kata sandi tidak pernah ditulis ke browser", async () => {
    await act(async () => void pasang());
    await ketik("nama", "Pak Budi");
    await ketik("sandi", "rahasia-123");
    expect(JSON.stringify({ ...localStorage })).not.toContain("rahasia-123");
  });

  it("berhasil disimpan → draft hilang; ditolak server → draft & ketikan tetap", async () => {
    await act(async () => void pasang());
    await ketik("nama", "Pak Budi");
    simpan.mockResolvedValueOnce({ pesan: "Nomor HP salah" });
    await klik("simpan");
    expect(screen.getByText("Nomor HP salah")).toBeTruthy();
    expect([isi("nama"), draf().length]).toEqual(["Pak Budi", 1]);
    simpan.mockResolvedValueOnce({ sukses: true });
    await klik("simpan");
    expect(draf()).toHaveLength(0);
  });

  it("internet putus: draft tetap dan pesannya jelas", async () => {
    await act(async () => void pasang());
    await ketik("nama", "Pak Budi");
    simpan.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await klik("simpan");
    expect(screen.getByText(/Koneksi terputus/)).toBeTruthy();
    expect(draf()).toHaveLength(1);
  });

  it("dialihkan ke halaman masuk (sesi habis) bukan berarti tersimpan", async () => {
    let tangkap!: ReturnType<typeof useDraf>["tangkap"];
    const Coba = denganDraf(function C() {
      tangkap = useDraf().tangkap;
      return <Input name="nama" aria-label="nama" />;
    }, () => ({ kunci: "coba", kata: "coba" }));
    await act(async () => void render(<PemakaiDraf value="7"><Coba /></PemakaiDraf>));
    await ketik("nama", "Pak Budi");
    expect(() => tangkap({ digest: "NEXT_REDIRECT;push;/masuk;307;" })).toThrow();
    expect(draf()).toHaveLength(1);
    expect(() => tangkap({ digest: "NEXT_REDIRECT;push;/lead/9;307;" })).toThrow();
    expect(draf()).toHaveLength(0);
  });

  it("data lain tidak tertukar, dan mode lihat saja tidak memasang draft", async () => {
    await act(async () => void pasang());
    await ketik("nama", "Pak Budi");
    cleanup();
    await act(async () => void pasang({ id: "2" }));
    expect(isi("nama")).toBe("");
    cleanup();
    await act(async () => void pasang({ mati: true }));
    expect(isi("nama")).toBe("");
  });

  it("mengubah data yang sudah berubah di server → diperingatkan", async () => {
    await act(async () => void pasang({ awal: "Lama" }));
    await ketik("nama", "Baru");
    cleanup();
    await act(async () => void pasang({ awal: "Diubah orang lain" }));
    await act(async () => new Promise((r) => setTimeout(r, 5)));
    expect(isi("nama")).toBe("Baru");
    expect(screen.getByText(/data aslinya sempat diubah/)).toBeTruthy();
  });

  it("kunci baris acak tidak dianggap perubahan", () => {
    expect(patokanBeda({ b: '[{"kunci":"x1","n":1}]' }, new Map([["b", '[{"kunci":"y2","n":1}]']]))).toBe(false);
    expect(patokanBeda({ b: '[{"kunci":3,"n":1}]' }, new Map([["b", '[{"kunci":4,"n":2}]']]))).toBe(true);
  });

  it("tanpa pembungkus, KabarDraf diam", () => {
    expect(render(<KabarDraf />).container.innerHTML).toBe("");
  });
});
