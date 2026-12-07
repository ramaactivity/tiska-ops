import { describe, expect, it } from "vitest";

import { batasKunci, type ItemEvent, jamEvent, nomorEvent, ringkasPerubahan, syaratInvoiceEvent } from "./event";

const item = (i: Partial<ItemEvent>): ItemEvent => ({
  session_date: "2026-12-20",
  session_label: "Lunch",
  session_time: null,
  item_name: "[BS-15] Ikan Dori",
  qty: "40",
  unit: "box",
  pax: null,
  day: "1",
  contents: ["Nasi Putih", "Ayam Kemangi"],
  ...i,
});

describe("event", () => {
  it("batas kunci: buffet H-5, box H-2, pukul 17.00 WIB", () => {
    expect(batasKunci("2026-12-20", true)?.toISOString()).toBe("2026-12-15T10:00:00.000Z");
    expect(batasKunci("2026-12-20", false)?.toISOString()).toBe("2026-12-18T10:00:00.000Z");
    expect(batasKunci("2026-03-01", false)?.toISOString()).toBe("2026-02-27T10:00:00.000Z");
    expect(batasKunci(null, true)).toBeNull();
  });

  it("ringkasan UPDATE: jumlah naik, menu ditukar, baris baru", () => {
    expect(
      ringkasPerubahan([item({})], [item({ qty: "50", contents: ["Nasi Putih", "Ayam Bakar Madu"] }), item({ item_name: "Stall kambing guling", qty: "1", contents: [] })]),
    ).toEqual(["• [BS-15] Ikan Dori: jumlah 40 → 50; menu Ayam Kemangi → Ayam Bakar Madu", "+ Stall kambing guling"]);
    expect(ringkasPerubahan([item({})], [item({})])).toEqual([]);
  });
});

describe("event dari invoice (D-257)", () => {
  it("syarat invoice event tidak pernah `quotation_id: null`", () => {
    expect(syaratInvoiceEvent({ quotation_id: BigInt(5), invoice_id: BigInt(9) })).toEqual({ OR: [{ quotation_id: BigInt(5) }, { id: BigInt(9) }] });
    expect(syaratInvoiceEvent({ quotation_id: null, invoice_id: BigInt(9) })).toEqual({ OR: [{ id: BigInt(9) }] });
    expect(syaratInvoiceEvent({ quotation_id: null, invoice_id: null })).toEqual({ id: BigInt(-1) });
  });
  it("nomor & jam rujukan jatuh ke invoice bila tanpa quotation", () => {
    expect(nomorEvent({ quotations: null, invoices: { invoice_number: "INV/TC/2612/009" } })).toBe("INV/TC/2612/009");
    expect(nomorEvent({ quotations: { quotation_number: "QUO/TC/2612/001" }, invoices: { invoice_number: "INV/TC/2612/009" } })).toBe("QUO/TC/2612/001");
    expect(jamEvent({ quotations: null, invoices: { event_time: "10.00" } })).toBe("10.00");
  });
});
