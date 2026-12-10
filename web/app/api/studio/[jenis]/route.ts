import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

import { isiPesananEvent, itemDariDb, sumberEvent } from "@/lib/event";
import { ringkasPerubahan, STATUS_EVENT } from "@/lib/hitung/event";
import { hariIniWib } from "@/lib/kalender";
import { KATEGORI_MENU, LABEL_DAPUR } from "@/lib/menu";
import { prisma } from "@/lib/prisma";
import { alamatPublik } from "@/lib/r2";

/* ==========================================================================
   API STUDIO KONTEN — baca-saja untuk desain (kartu nama menu, poster promo).
   GET /api/studio/menu | /api/studio/event?dari=YYYY-MM-DD&sampai=YYYY-MM-DD | /api/studio/paket | /api/studio/pricelist
   Dijaga "Authorization: Bearer <STUDIO_API_TOKEN>". Rahasia bisnis TIDAK keluar:
   tanpa HPP/hpp_snapshot/margin/biaya, tanpa nomor HP & alamat lengkap klien, tanpa catatan internal.
   Harga yang keluar hanya harga JUAL paket.
   ========================================================================== */

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TGL = /^\d{4}-\d{2}-\d{2}$/;
const tgl = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
const angka = (d: { toString(): string } | null) => (d == null ? null : Number(d.toString()));

function bolehMasuk(req: Request): boolean {
  const rahasia = process.env.STUDIO_API_TOKEN;
  const kiriman = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!rahasia || rahasia.length < 32) return false;
  const a = Buffer.from(kiriman);
  const b = Buffer.from(rahasia);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function menu() {
  const rows = await prisma.menus.findMany({
    where: { merged_into: null },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      name_en: true,
      category: true,
      description: true,
      kitchen: true,
      active: true,
      menu_aliases: { select: { name: true } },
      menu_photos: { where: { hidden: false }, orderBy: [{ is_cover: "desc" }, { created_at: "desc" }], select: { file_key: true, thumb_key: true, width: true, height: true, is_cover: true } },
    },
  });
  return rows.map((m) => ({
    id: m.id.toString(),
    nama: m.name,
    nama_en: m.name_en,
    kategori: m.category,
    kategori_label: KATEGORI_MENU[m.category as keyof typeof KATEGORI_MENU] ?? null,
    dapur: LABEL_DAPUR[m.kitchen as keyof typeof LABEL_DAPUR] ?? null,
    deskripsi: m.description,
    aktif: m.active,
    nama_lain: m.menu_aliases.map((a) => a.name),
    foto: m.menu_photos.map((f) => ({ url: alamatPublik(f.file_key), thumb: alamatPublik(f.thumb_key), lebar: f.width, tinggi: f.height, utama: f.is_cover })),
  }));
}

async function event(url: URL) {
  const dari = url.searchParams.get("dari") ?? hariIniWib();
  const sampai = url.searchParams.get("sampai") ?? dari;
  if (!TGL.test(dari) || !TGL.test(sampai) || sampai < dari) throw new Error("dari/sampai harus YYYY-MM-DD dan sampai ≥ dari.");
  if ((Date.parse(sampai) - Date.parse(dari)) / 864e5 > 62) throw new Error("Rentang maksimal 62 hari.");
  // ponytail: saring per tanggal pertama event — event multi-hari yang mulai sebelum `dari` tidak ikut; perlebar `dari` kalau perlu.
  const rows = await prisma.events.findMany({
    where: { first_date: { gte: new Date(`${dari}T00:00:00Z`), lte: new Date(`${sampai}T00:00:00Z`) } },
    orderBy: [{ first_date: "asc" }, { id: "asc" }],
    select: {
      id: true,
      quotation_id: true,
      invoice_id: true,
      name: true,
      status: true,
      service_mode: true,
      first_date: true,
      venue: true,
      guest_count: true,
      customers: { select: { name: true } },
      quotations: { select: { event_time: true } },
      invoices: { select: { event_time: true } },
      event_items: { orderBy: { sort: "asc" } },
    },
  });
  // Pesanan yang invoicenya sudah ada tapi belum dibuatkan event (tombol "Buat event" belum ditekan) tetap ikut.
  const awal = new Date(`${dari}T00:00:00Z`);
  const akhir = new Date(`${sampai}T00:00:00Z`);
  const tanpaEvent = await prisma.invoices.findMany({
    where: {
      status: { not: "cancelled" },
      events: { none: {} },
      OR: [{ quotation_id: null }, { quotations: { events: null } }],
      AND: [{ OR: [{ event_date: { gte: awal, lte: akhir } }, { invoice_event_dates: { some: { event_date: { gte: awal, lte: akhir } } } }] }],
    },
    orderBy: { id: "asc" },
    select: {
      id: true,
      invoice_number: true,
      event_type: true,
      event_time: true,
      venue: true,
      guest_count: true,
      customers: { select: { name: true } },
      invoice_event_dates: { orderBy: { event_date: "asc" }, select: { event_date: true } },
      event_date: true,
    },
  });
  const sesi = (items: Awaited<ReturnType<typeof isiPesananEvent>>["items"]) =>
    items.map((i) => ({ tanggal: i.session_date, label: i.session_label, jam: i.session_time, judul: i.item_name, menu: i.contents, pax: i.pax, qty: Number(i.qty), satuan: i.unit }));
  const dariInvoice = await Promise.all(
    tanpaEvent.map(async (v) => {
      const isi = await isiPesananEvent({ invoice: v.id });
      return {
        id: null,
        invoice: v.invoice_number,
        nama: v.event_type,
        klien: v.customers.name,
        status: "Belum dibuat event",
        tanggal: isi.pertama ?? tgl(v.invoice_event_dates[0]?.event_date ?? v.event_date),
        jam: v.event_time,
        venue: v.venue,
        tamu: v.guest_count,
        cara_layanan: null,
        isi_event_tertinggal: false,
        sesi: sesi(isi.items),
      };
    }),
  );
  // Isi diambil dari invoice terbaru (sumber yang sama dengan tombol "Perbarui" di halaman Event), bukan salinan event
  // yang bisa tertinggal kalau invoice direvisi dan admin belum menekan Perbarui.
  const dariEvent = await Promise.all(
    rows.map(async (e) => {
      const isi = await isiPesananEvent(sumberEvent(e));
      return {
        id: e.id.toString(),
        invoice: null as string | null,
        nama: e.name,
        klien: e.customers.name,
        status: STATUS_EVENT[e.status as keyof typeof STATUS_EVENT] ?? e.status,
        tanggal: tgl(e.first_date),
        jam: e.invoices?.event_time ?? e.quotations?.event_time ?? null,
        venue: e.venue,
        tamu: e.guest_count,
        cara_layanan: e.service_mode,
        // true = halaman Event/dapur masih memakai isi lama; admin perlu menekan "Perbarui" di event ini.
        isi_event_tertinggal: ringkasPerubahan(itemDariDb(e.event_items), isi.items).length > 0,
        sesi: sesi(isi.items),
      };
    }),
  );
  return [...dariEvent, ...dariInvoice].sort((a, b) => (a.tanggal ?? "").localeCompare(b.tanggal ?? ""));
}

async function paket() {
  const rows = await prisma.packages.findMany({
    where: { status: "aktif" },
    orderBy: [{ line: "asc" }, { code: "asc" }],
    select: {
      code: true,
      name: true,
      line: true,
      kind: true,
      price: true,
      unit: true,
      price_basis: true,
      package_items: { orderBy: { sort: "asc" }, select: { qty: true, menus: { select: { name: true } } } },
      package_slots: {
        orderBy: { sort: "asc" },
        select: { label: true, pick: true, extra: true, package_slot_options: { orderBy: { sort: "asc" }, select: { name: true, extra_price: true } } },
      },
    },
  });
  return rows.map((p) => ({
    kode: p.code,
    nama: p.name,
    lini: p.line,
    jenis: p.kind,
    harga_jual: angka(p.price),
    satuan: p.unit,
    dasar_harga: p.price_basis,
    menu: p.package_items.map((i) => ({ nama: i.menus.name, qty: angka(i.qty) })),
    pilihan: p.package_slots.map((s) => ({
      label: s.label,
      pilih: s.pick,
      tambahan: s.extra,
      opsi: s.package_slot_options.map((o) => ({ nama: o.name, tambah_harga: angka(o.extra_price) })),
    })),
  }));
}

async function pricelist(url: URL) {
  // Hanya yang aktif & punya berkas aktif — sama dengan yang bisa dibuka klien lewat /pl/<slug>.
  // Tanpa canva_url & catatan (internal). Link /pl/ publik, tanpa login, selalu versi terbaru.
  const rows = await prisma.pricelists.findMany({
    where: { status: "aktif", pricelist_files: { some: { is_active: true } } },
    orderBy: { code: "asc" },
    select: {
      id: true,
      code: true,
      slug: true,
      name: true,
      segment: true,
      region: true,
      venue: true,
      seasonal: true,
      pricelist_files: { where: { is_active: true }, take: 1, select: { version: true, created_at: true, file_size: true, pages: true } },
    },
  });
  return rows.map((p) => {
    const f = p.pricelist_files[0];
    return {
      id: p.id.toString(),
      kode: p.code,
      judul: p.name,
      segmen: p.segment,
      wilayah: p.region,
      venue: p.venue,
      musiman: p.seasonal,
      versi: f.version,
      tanggal: tgl(f.created_at),
      ukuran_byte: Number(f.file_size),
      halaman: f.pages,
      pdf: `${url.origin}/pl/${p.slug}?versi=asli`,
    };
  });
}

export async function GET(req: Request, { params }: { params: Promise<{ jenis: string }> }) {
  if (!bolehMasuk(req)) return NextResponse.json({ pesan: "Tidak ada akses." }, { status: 401 });
  const { jenis } = await params;
  try {
    if (jenis === "menu") return NextResponse.json({ data: await menu() });
    if (jenis === "event") return NextResponse.json({ data: await event(new URL(req.url)) });
    if (jenis === "paket") return NextResponse.json({ data: await paket() });
    if (jenis === "pricelist") return NextResponse.json({ data: await pricelist(new URL(req.url)) });
    return NextResponse.json({ pesan: "Jenis: menu | event | paket | pricelist." }, { status: 404 });
  } catch (e) {
    console.error("[api/studio]", jenis, (e as Error).message);
    return NextResponse.json({ pesan: (e as Error).message }, { status: 400 });
  }
}
