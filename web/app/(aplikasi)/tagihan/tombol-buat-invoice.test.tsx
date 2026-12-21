import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TombolBuatInvoice } from "./tombol-buat-invoice";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

/**
 * 21 Des 2026: membuka menu "Buat invoice" saat ada quotation disetujui
 * menjatuhkan halaman /tagihan ("This page couldn't load") karena
 * DropdownMenuLabel dipakai di luar Menu.Group. Isi menu baru dirender saat
 * dibuka, jadi tes ini wajib benar-benar mengkliknya.
 */
describe("TombolBuatInvoice", () => {
  it("menu dari quotation bisa dibuka", async () => {
    render(<TombolBuatInvoice siap={[{ id: "1", nomor: "Q-001", pelanggan: "Bu Sari", acara: "Nikahan" }]} />);
    await userEvent.setup().click(screen.getByRole("button", { name: /Buat invoice/ }));
    expect(await screen.findByText(/Dari quotation disetujui/)).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: /Bu Sari/ })).toBeTruthy();
  });
});
