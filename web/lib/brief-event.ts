import type { Prisma } from "@prisma/client";

import { briefDelivery, briefJadwalTim, briefKonfirmasi, briefUpdate, emoji } from "@/lib/brief";
import { type AnggotaTim, namaGrup } from "@/lib/buku-orang";
import { namaTempat } from "@/lib/dapur-layar";
import { tautanChecklist, teksDekorTim } from "@/lib/dekor";
import { tanggalGrup } from "@/lib/pesan-grup";
import { teksJumlahBaris } from "@/lib/uang";

/* ==========================================================================
   BRIEF DARI EVENT — satu tempat yang mengubah satu event menjadi teks grup WA
   (detail event & Pusat Pesan Grup, docs/28). Murni; tanpa harga.
   ========================================================================== */

/** Kolom event yang dibutuhkan brief. Pemanggil boleh memuat lebih banyak. */
export const PILIH_BRIEF = {
  customers: { select: { name: true } },
  users_events_pic_user_idTousers: { select: { name: true } },
  event_items: { orderBy: { sort: "asc" } },
  event_equipment: { orderBy: { id: "asc" }, select: { item_name: true, qty: true } },
  event_decor: { orderBy: { sort: "asc" }, select: { area: true, item_name: true, qty: true, unit: true, note: true, source: true, suppliers: { select: { name: true } } } },
  event_changes: { orderBy: { change_no: "desc" } },
  event_kloters: {
    // Kloter antar Ikut Menu Pesta dikelola di halaman programnya (D-117).
    where: { program_id: null },
    orderBy: [{ date: "asc" }, { no: "asc" }],
    include: { event_assignments: { orderBy: { sort: "asc" }, include: { users: { select: { name: true, team_contacts: { select: { name: true, active: true } } } }, vehicles: { select: { name: true } } } } },
  },
} satisfies Prisma.eventsInclude;

export type EventBrief = Prisma.eventsGetPayload<{ include: typeof PILIH_BRIEF }>;

const tgl = (t: Date) => t.toISOString().slice(0, 10);
const namaAnggota = (a: EventBrief["event_kloters"][number]["event_assignments"][number]) => (a.users ? namaGrup(a.users) : (a.person_name ?? "?"));
const tanggalItem = (e: EventBrief, it: EventBrief["event_items"][number]) =>
  it.session_date ? tgl(it.session_date) : e.first_date ? tgl(e.first_date) : null;

/** Tanggal-tanggal acara (isi + tanggal pertama), terurut. */
export function tanggalAcara(e: EventBrief): string[] {
  return [...new Set([...e.event_items.map((i) => tanggalItem(e, i)), e.first_date ? tgl(e.first_date) : null].filter((x): x is string => Boolean(x)))].sort();
}

/** `catatanDapur` = catatan untuk dapur & tim dari invoice/quotation (M4) — ikut di bawah *ORDER:*, sama dengan PO to Kitchen. */
export function briefKonfirmasiEvent(e: EventBrief, catatanDapur: string | null = null): string {
  return briefKonfirmasi({
    pemesan: e.customers.name,
    pic: e.pic_name,
    hp: e.pic_phone,
    acara: e.name === "Event" ? null : e.name,
    cara: e.service_mode as "antar" | "ambil" | "setup_service",
    venue: e.venue,
    alamat: e.address,
    catatan: catatanDapur,
    items: e.event_items.map((it) => ({
      tanggal: tanggalItem(e, it),
      sesi: it.session_label,
      jam: it.session_time,
      nama: it.item_name,
      qty: it.qty.toString(),
      unit: it.unit,
      pax: it.pax,
      isi: it.contents ? it.contents.split("\n") : [],
    })),
    berangkat: e.event_kloters.map((k) => ({ tanggal: tgl(k.date), jam: k.depart_time })),
  });
}

/** Jadwal Loading Set Up / Service per tanggal kloter (format Mbak Ari, docs/25 #4). H-n dari tanggal acara pertama. */
export function briefTimEvent(e: EventBrief): { tanggal: string; judul: string; teks: string }[] {
  const pertama = tanggalAcara(e)[0] ?? null;
  const selisih = (t: string) => (pertama ? Math.round((Date.parse(`${t}T00:00:00Z`) - Date.parse(`${pertama}T00:00:00Z`)) / 86_400_000) : 0);
  const kloter = e.event_kloters.map((k) => ({
    tanggal: tgl(k.date),
    no: k.no,
    jam: k.depart_time,
    catatan: k.note,
    anggota: k.event_assignments.map((a) => ({ nama: namaAnggota(a), peran: a.role, kendaraan: a.vehicles?.name ?? null, tugas: a.task_note })),
  }));
  const setup = e.service_mode === "setup_service";
  return [...new Set(kloter.map((k) => k.tanggal))].sort().map((t) => {
    const sebelumnya = kloter.some((k) => k.tanggal < t);
    return {
      tanggal: t,
      judul:
        selisih(t) < 0 ? `Jadwal loading set-up (H${selisih(t)})` : selisih(t) === 0 && setup && !sebelumnya ? "Jadwal loading set-up & service" : "Jadwal service",
      teks: briefJadwalTim({
        acara: e.name && e.name !== "Event" ? e.name : e.customers.name,
        tempat: namaTempat(e.venue),
        tanggal: t,
        hariKe: selisih(t),
        setup,
        adaSetupSebelumnya: sebelumnya,
        picEo: e.eo_name,
        picSales: e.users_events_pic_user_idTousers?.name ?? null,
        perlengkapan: e.event_equipment.map((x) => ({ nama: x.item_name, qty: x.qty })),
        dekor: dekorTim(e),
        kloter: kloter.filter((k) => k.tanggal === t),
      }),
    };
  });
}

/** Blok dekor event untuk tim (tanpa harga): per area + kapan & di mana bunga diambil (D-276) + link checklist muat & pulang (D-280). */
function dekorTim(e: EventBrief): string {
  const vendor = [...new Set(e.event_decor.flatMap((d) => (d.source === "vendor" && d.suppliers ? [d.suppliers.name] : [])))];
  const ambil =
    vendor.length && e.decor_pickup_date
      ? `Dekor diambil di ${vendor.join(" & ")}: ${tanggalGrup(tgl(e.decor_pickup_date))}${e.decor_pickup_time ? ` ${e.decor_pickup_time} WIB` : ""}`
      : null;
  return teksDekorTim({
    tema: e.decor_theme,
    ambil,
    baris: e.event_decor.map((d) => ({ area: d.area, nama: d.item_name, qty: Number(d.qty), satuan: d.unit, catatan: d.note ?? "" })),
    tautan: e.crew_token ? tautanChecklist(e.crew_token) : null,
  });
}

/** "🚚 Delivery order …" dari penugasan driver per kloter (docs/25 #6); null bila belum ada driver. */
export function briefDeliveryEvent(e: EventBrief, tanggal?: string): string | null {
  const kloter = e.event_kloters
    .filter((k) => !tanggal || tgl(k.date) === tanggal)
    .map((k) => {
      const d = k.event_assignments.filter((a) => a.role === "driver");
      return {
        no: k.no,
        jam: k.depart_time,
        driver: d.map((a) => `${namaAnggota(a)}${a.vehicles ? ` (${a.vehicles.name})` : ""}`),
        pesan: d.flatMap((a) => (a.task_note ? [a.task_note] : [])),
      };
    });
  return kloter.some((k) => k.driver.length) ? briefDelivery({ pemesan: e.customers.name, kloter }) : null;
}

/** Semua variabel order untuk Pusat Pesan Grup pada satu tanggal (lib/pesan-grup VARIABEL). */
export function variabelEvent(e: EventBrief, tanggal: string, catatanDapur: string | null = null): Record<string, string> {
  const hariIni = e.event_items.filter((it) => tanggalItem(e, it) === tanggal);
  const items = hariIni.length ? hariIni : e.event_items;
  const kloter = e.event_kloters.filter((k) => tgl(k.date) === tanggal);
  const tim = briefTimEvent(e);
  const update = e.event_changes[0];
  return {
    pemesan: e.customers.name,
    pic: e.pic_name ?? "",
    hp: e.pic_phone ?? "",
    acara: e.name && e.name !== "Event" ? e.name : e.customers.name,
    jam: [...new Set(items.map((i) => i.session_time).filter((x): x is string => Boolean(x)))].join(", "),
    berangkat: kloter.map((k) => `${k.depart_time} WIB brkt dr Julang`).join(", "),
    tempat: e.service_mode === "ambil" ? "Diambil di TISKA Catering" : (e.venue ?? ""),
    alamat: e.service_mode === "ambil" ? "TISKA Catering" : [e.venue, e.address].filter(Boolean).join("\n"),
    jumlah: e.guest_count ? `${e.guest_count} pax` : "",
    menu: items
      .map((i) =>
        [
          `${emoji(i.item_name, i.unit)} *${i.item_name} = ${teksJumlahBaris({ qty: i.qty, pax: i.pax ?? undefined, unit: i.unit || "pax" })}*`,
          ...(i.contents ?? "").split("\n").filter((x) => x.trim()).map((m, n) => `${n + 1}. ${m.trim()}`),
        ].join("\n"),
      )
      .join("\n\n"),
    konfirmasi: briefKonfirmasiEvent(e, catatanDapur),
    jadwal_tim: (tim.find((x) => x.tanggal === tanggal) ?? tim[0])?.teks ?? "",
    delivery: briefDeliveryEvent(e, kloter.length ? tanggal : undefined) ?? "",
    update: update ? briefUpdate({ ke: update.change_no, pemesan: e.customers.name, acara: e.name === "Event" ? null : e.name, perubahan: update.summary }) : "",
  };
}

/** Kloter & tim yang sudah tersimpan di event pada satu tanggal (panel Tim di Pesan Grup). */
export function timEvent(e: EventBrief, tanggal: string): { kloter: { id: string; no: number; jam: string }[]; anggota: AnggotaTim[] } {
  const kloter = e.event_kloters.filter((k) => tgl(k.date) === tanggal);
  return {
    kloter: kloter.map((k) => ({ id: k.id.toString(), no: k.no, jam: k.depart_time })),
    anggota: kloter.flatMap((k) =>
      k.event_assignments.map((a) => ({
        kunci: `a:${a.id}`,
        userId: a.user_id?.toString() ?? null,
        nama: namaAnggota(a),
        peran: a.role,
        tugas: a.task_note ?? "",
        kendaraanId: a.vehicle_id?.toString() ?? null,
        kendaraan: a.vehicles?.name ?? null,
        tersimpan: true,
      })),
    ),
  };
}
