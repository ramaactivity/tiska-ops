import "server-only";

import { batasKunci, caraLayananBawaan, type ItemEvent } from "./hitung/event";
import { prisma } from "./prisma";

const tgl = (t: Date | null) => (t ? t.toISOString().slice(0, 10) : null);

type BarisSumber = {
  item_name: string;
  qty: { toString(): string };
  unit: string | null;
  pax: number | null;
  day: { toString(): string };
  price: { toString(): string };
  charge_service: boolean;
  session_date: Date | null;
  session_label: string | null;
  session_time: string | null;
  anak: { item_name: string; qty: { toString(): string }; unit: string | null; pax: number | null; day: { toString(): string }; price: { toString(): string } }[];
};

/** Baris induk → item event; isi paket (sub-item tanpa harga) jadi daftar menu, sub-item berharga jadi item sendiri. */
function susun(baris: BarisSumber[]): { items: ItemEvent[]; adaBuffet: boolean } {
  const items: ItemEvent[] = [];
  for (const b of baris) {
    const sesi = { session_date: tgl(b.session_date), session_label: b.session_label, session_time: b.session_time };
    items.push({
      ...sesi,
      item_name: b.item_name,
      qty: b.qty.toString(),
      unit: b.unit,
      pax: b.pax,
      day: b.day.toString(),
      contents: b.anak.filter((a) => Number(a.price) <= 0).map((a) => a.item_name),
    });
    for (const a of b.anak.filter((x) => Number(x.price) > 0)) {
      items.push({ ...sesi, item_name: a.item_name, qty: a.qty.toString(), unit: a.unit, pax: a.pax, day: a.day.toString(), contents: [] });
    }
  }
  return { items, adaBuffet: baris.some((b) => b.charge_service && Number(b.price) > 0) };
}

const PILIH_BARIS = {
  item_name: true,
  qty: true,
  unit: true,
  pax: true,
  day: true,
  price: true,
  charge_service: true,
  session_date: true,
  session_label: true,
  session_time: true,
} as const;
const PILIH_ANAK = { item_name: true, qty: true, unit: true, pax: true, day: true, price: true } as const;

const PILIH_ISI_INVOICE = {
  id: true,
  invoice_event_dates: { orderBy: { event_date: "asc" }, select: { event_date: true } },
  invoice_items: {
    // Baris Sewa alat (D-209) bukan menu — tidak ikut ke menu event, kebutuhan bahan, maupun layar dapur.
    where: { parent_id: null, kind: null },
    orderBy: { id: "asc" },
    select: { ...PILIH_BARIS, other_invoice_items: { orderBy: { id: "asc" }, select: PILIH_ANAK } },
  },
} as const;
const PILIH_KEPALA = {
  customer_id: true,
  event_type: true,
  venue: true,
  order_type: true,
  guest_count: true,
  contact_person: true,
  contact_phone: true,
  fnb_planner: true,
} as const;

/** Asal event: quotation disetujui, atau invoice tanpa quotation (order retail, D-257). */
export type SumberEvent = { quotation: bigint } | { invoice: bigint };

export function sumberEvent(e: { quotation_id: bigint | null; invoice_id: bigint | null }): SumberEvent {
  if (e.quotation_id !== null) return { quotation: e.quotation_id };
  if (e.invoice_id !== null) return { invoice: e.invoice_id };
  throw new Error("Event ini tidak tertaut ke quotation maupun invoice.");
}

async function bacaSumber(sumber: SumberEvent) {
  if ("invoice" in sumber) {
    const i = await prisma.invoices.findUniqueOrThrow({ where: { id: sumber.invoice }, select: { ...PILIH_KEPALA, ...PILIH_ISI_INVOICE } });
    return { q: i, inv: i, cadangan: null };
  }
  const r = await prisma.quotations.findUniqueOrThrow({
    where: { id: sumber.quotation },
    select: {
      ...PILIH_KEPALA,
      quotation_event_dates: { orderBy: { event_date: "asc" }, select: { event_date: true } },
      quotation_items: {
        where: { parent_id: null, kind: null },
        orderBy: { id: "asc" },
        select: { ...PILIH_BARIS, other_quotation_items: { orderBy: { id: "asc" }, select: PILIH_ANAK } },
      },
      invoices: { orderBy: { id: "desc" }, take: 1, select: PILIH_ISI_INVOICE },
    },
  });
  return {
    q: r,
    inv: r.invoices.at(0),
    cadangan: { tanggal: r.quotation_event_dates, baris: r.quotation_items.map((b) => ({ ...b, anak: b.other_quotation_items })) },
  };
}

/**
 * Isi pesanan terbaru untuk event: dari INVOICE bila sudah ada (invoice masih
 * boleh direvisi sesudah quotation disetujui), selain itu dari quotation.
 * Event yang lahir dari invoice (tanpa quotation) selalu membaca invoicenya.
 */
export async function isiPesananEvent(sumber: SumberEvent) {
  const { q, inv, cadangan } = await bacaSumber(sumber);
  const { items, adaBuffet } = inv
    ? susun(inv.invoice_items.map((b) => ({ ...b, anak: b.other_invoice_items })))
    : susun(cadangan?.baris ?? []);
  const tanggal = (inv?.invoice_event_dates.length ? inv.invoice_event_dates : (cadangan?.tanggal ?? [])).map((t) => tgl(t.event_date)!);
  const tanggalSesi = items.map((i) => i.session_date).filter((x): x is string => Boolean(x));
  const pertama = [...tanggal, ...tanggalSesi].sort()[0] ?? null;
  return { q, invoiceId: inv?.id ?? null, items, adaBuffet, pertama };
}

/** Baris event_items siap tulis. */
export function barisEvent(idEvent: bigint, items: ItemEvent[]) {
  return items.map((i, n) => ({
    event_id: idEvent,
    session_date: i.session_date ? new Date(`${i.session_date}T00:00:00Z`) : null,
    session_label: i.session_label,
    session_time: i.session_time,
    item_name: i.item_name,
    qty: i.qty,
    unit: i.unit,
    pax: i.pax,
    day: i.day,
    contents: i.contents.join("\n") || null,
    sort: n,
  }));
}

/** event_items di DB → ItemEvent (untuk membandingkan saat diperbarui). */
export function itemDariDb(
  rows: { session_date: Date | null; session_label: string | null; session_time: string | null; item_name: string; qty: { toString(): string }; unit: string | null; pax: number | null; day: { toString(): string }; contents: string | null }[],
): ItemEvent[] {
  return rows.map((r) => ({
    session_date: tgl(r.session_date),
    session_label: r.session_label,
    session_time: r.session_time,
    item_name: r.item_name,
    qty: r.qty.toString(),
    unit: r.unit,
    pax: r.pax,
    day: r.day.toString(),
    contents: r.contents ? r.contents.split("\n") : [],
  }));
}

/**
 * Quotation disetujui / invoice tanpa quotation → event baru (D-049, D-257).
 * Satu-satunya jalan membuat event: tombol "Buat event" dan skrip pengisian
 * memanggil fungsi ini (D-175), jadi isi, cara layanan, dan batas kunci tidak
 * bisa menyimpang antar jalur. Penanggung jawab kantor bawaan = pembuat
 * dokumennya (yang memegang klien).
 */
export async function simpanEventBaru(sumber: SumberEvent, oleh: bigint, penanggungJawab: bigint | null): Promise<bigint> {
  const isi = await isiPesananEvent(sumber);
  return prisma.$transaction(async (tx) => {
    const e = await tx.events.create({
      data: {
        quotation_id: "quotation" in sumber ? sumber.quotation : null,
        invoice_id: isi.invoiceId,
        customer_id: isi.q.customer_id,
        name: isi.q.event_type?.trim() || "Event",
        // Retail (D-070) selalu diantar; event mengikuti ada tidaknya buffet/stall.
        service_mode: isi.q.order_type === "retail" ? "antar" : caraLayananBawaan(isi.adaBuffet),
        first_date: isi.pertama ? new Date(`${isi.pertama}T00:00:00Z`) : null,
        venue: isi.q.venue,
        pic_name: isi.q.contact_person,
        pic_phone: isi.q.contact_phone,
        eo_name: isi.q.fnb_planner,
        guest_count: isi.q.guest_count,
        lock_at: batasKunci(isi.pertama, isi.adaBuffet),
        created_by: oleh,
        pic_user_id: penanggungJawab,
      },
      select: { id: true },
    });
    await tx.event_items.createMany({ data: barisEvent(e.id, isi.items) });
    return e.id;
  });
}
