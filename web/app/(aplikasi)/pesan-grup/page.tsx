import { BookUser, History, MessagesSquare } from "lucide-react";
import type { Metadata } from "next";

import { Halaman, KepalaHalaman } from "@/components/halaman";
import { Button } from "@/components/ui/button";
import Link from "@/components/ui/intent-link";
import { daftarOrang, tugasHariItu } from "@/lib/buku-orang-data";
import { eventMiliknya } from "@/lib/event-akses";
import { berangkatEvent } from "@/lib/hitung/event";
import { bacaIzin } from "@/lib/izin";
import { hariIniWib } from "@/lib/kalender";
import { bolehBuka } from "@/lib/navigasi";
import { bolehUbahEvent } from "@/lib/peran";
import { type DrafPesan, sudahDikabari } from "@/lib/riwayat-pesan";
import { gabungTemplate } from "@/lib/pesan-grup";
import { prisma } from "@/lib/prisma";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";
import { teksJumlahBaris } from "@/lib/uang";

import { type OrderCari, PusatPesan, type OrderPilihan } from "./pusat-pesan";

export const metadata: Metadata = { title: "Pesan Grup" };
export const dynamic = "force-dynamic";

const TGL_PENDEK = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const CARA: Record<string, string> = { antar: "Diantar", ambil: "Diambil", setup_service: "Set-up & service" };
/** Jam order belum jadi event: "brkt 09.30 · tiba 11.00" bila jam berangkat diisi (D-283), selain itu jam tertulis. */
const jamOrder = (o: { event_time: string | null; depart_time: string | null }) =>
  [o.depart_time && `brkt ${o.depart_time}`, o.event_time?.trim() && (o.depart_time ? `tiba ${o.event_time.trim()}` : o.event_time.trim())].filter(Boolean).join(" · ") || null;

/* Pusat Pesan Grup WA (docs/28 M1–M3): pilih template → (opsional) order → pratinjau → salin / kirim ke grup. */
export default async function HalamanPesanGrup({ searchParams }: PageProps<"/pesan-grup">) {
  const sesi = await wajibIzin("pesan-grup");
  const { tgl, ulang: idUlang } = await searchParams;
  const hariIni = hariIniWib();
  const besok = new Date(Date.parse(`${hariIni}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  // "Pakai lagi" dari Riwayat (M3): pesan lama dibuka lagi; pesan order kembali ke tanggal ordernya.
  const lama =
    typeof idUlang === "string" && /^\d{1,18}$/.test(idUlang)
      ? await prisma.group_messages.findFirst({
          where: { id: BigInt(idUlang), OR: [{ event_id: null }, { events: { is: eventMiliknya(sesi) } }] },
          select: { kind: true, event_id: true, target_date: true, body: true },
        })
      : null;
  const tanggal =
    typeof tgl === "string" && /^\d{4}-\d{2}-\d{2}$/.test(tgl) ? tgl : lama?.event_id && lama.target_date ? lama.target_date.toISOString().slice(0, 10) : besok;
  const d = new Date(`${tanggal}T00:00:00Z`);
  // Kotak "Cari order" (lintas tanggal): 2 minggu ke belakang sampai 4 bulan ke depan.
  const sekitar = { gte: new Date(Date.parse(`${hariIni}T00:00:00Z`) - 14 * 86_400_000), lte: new Date(Date.parse(`${hariIni}T00:00:00Z`) + 120 * 86_400_000) };

  const [event, baris, orang, kendaraan, hariItu, izin, drafServer, semuaEvent, invoiceSaja, quotationSaja] = await Promise.all([
    prisma.events.findMany({
      where: {
        ...eventMiliknya(sesi),
        status: { not: "batal" },
        OR: [{ first_date: d }, { event_items: { some: { session_date: d } } }, { event_kloters: { some: { date: d, program_id: null } } }],
      },
      orderBy: { id: "asc" },
      take: 100,
      select: {
        id: true,
        name: true,
        service_mode: true,
        venue: true,
        first_date: true,
        customers: { select: { name: true } },
        event_items: { orderBy: { sort: "asc" }, select: { item_name: true, qty: true, unit: true, pax: true, session_date: true, session_time: true } },
        event_kloters: { where: { date: d, program_id: null }, orderBy: { no: "asc" }, select: { depart_time: true } },
        quotations: { select: { depart_time: true } },
        invoices: { select: { depart_time: true } },
      },
    }),
    prisma.message_templates.findMany({ orderBy: { id: "asc" } }),
    daftarOrang(),
    prisma.vehicles.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    tugasHariItu(tanggal),
    bacaIzin(),
    prisma.message_drafts.findUnique({ where: { user_id: BigInt(sesi.id) }, select: { body: true } }),
    prisma.events.findMany({
      where: { ...eventMiliknya(sesi), status: { not: "batal" }, first_date: sekitar },
      select: {
        id: true,
        name: true,
        first_date: true,
        customers: { select: { name: true } },
        invoices: { select: { invoice_number: true } },
        quotations: { select: { quotation_number: true } },
      },
    }),
    // Order yang belum jadi event (docs/28 §17): dipilih → event dibuat lewat jadikanEvent.
    prisma.invoices.findMany({
      where: {
        ...hanyaMiliknya(sesi),
        cancelled_at: null,
        status: { not: "cancelled" },
        retail_orders: { none: {} },
        events: { none: {} },
        OR: [{ quotation_id: null }, { quotations: { is: { events: { is: null } } } }],
        invoice_event_dates: { some: { event_date: sekitar } },
      },
      select: { id: true, invoice_number: true, event_type: true, venue: true, event_time: true, depart_time: true, customers: { select: { name: true } }, invoice_event_dates: { select: { event_date: true } } },
    }),
    prisma.quotations.findMany({
      where: {
        ...hanyaMiliknya(sesi),
        cancelled_at: null,
        status: { in: ["approved", "sent", "draft"] },
        events: { is: null },
        invoices: { none: { status: { not: "cancelled" } } },
        OR: [{ quotation_event_dates: { some: { event_date: sekitar } } }, { event_date: sekitar }],
      },
      select: {
        id: true,
        quotation_number: true,
        status: true,
        event_type: true,
        venue: true,
        event_time: true,
        depart_time: true,
        event_date: true,
        customers: { select: { name: true } },
        quotation_event_dates: { select: { event_date: true } },
      },
    }),
  ]);
  const terkirim = event.length
    ? await prisma.group_messages.findMany({ where: { event_id: { in: event.map((e) => e.id) } }, select: { event_id: true, kind: true, target_date: true } })
    : [];
  const dikabari = sudahDikabari(
    terkirim.map((m) => ({ idEvent: m.event_id!.toString(), jenis: m.kind, tanggal: m.target_date?.toISOString().slice(0, 10) ?? null })),
    tanggal,
  );

  const order: OrderPilihan[] = event
    .map((e) => {
      const isi = e.event_items.filter((i) => (i.session_date ?? e.first_date)?.toISOString().slice(0, 10) === tanggal);
      // Jam berangkat: kloter, atau yang diisi sales di order retail (D-283).
      const brkt = e.event_kloters[0]?.depart_time ?? (e.service_mode === "ambil" ? null : berangkatEvent(e));
      const jam = brkt ?? isi.find((i) => i.session_time)?.session_time ?? null;
      return {
        id: e.id.toString(),
        pemesan: e.customers.name,
        acara: e.name && e.name !== "Event" ? e.name : null,
        cara: CARA[e.service_mode] ?? e.service_mode,
        tempat: e.service_mode === "ambil" ? null : e.venue,
        jam,
        berangkat: Boolean(brkt),
        ringkas: (isi.length ? isi : e.event_items).slice(0, 3).map((i) => `${i.item_name} · ${teksJumlahBaris({ qty: i.qty, pax: i.pax ?? undefined, unit: i.unit || "pax" })}`),
        lebih: Math.max(0, (isi.length ? isi : e.event_items).length - 3),
      };
    });

  // Invoice & quotation yang belum jadi event: satu kartu per tanggal acara.
  const dokumen = [
    ...invoiceSaja.map((i) => ({
      id: `i:${i.id}`,
      nomor: i.invoice_number,
      disetujui: true,
      href: `/tagihan/${i.id}`,
      pemesan: i.customers.name,
      acara: i.event_type?.trim() || null,
      tempat: i.venue,
      jam: jamOrder(i),
      tanggal: i.invoice_event_dates.map((t) => t.event_date.toISOString().slice(0, 10)),
    })),
    ...quotationSaja.map((q) => ({
      id: `q:${q.id}`,
      nomor: q.quotation_number,
      disetujui: q.status === "approved",
      href: `/penawaran/${q.id}`,
      pemesan: q.customers.name,
      acara: q.event_type?.trim() || null,
      tempat: q.venue,
      jam: jamOrder(q),
      tanggal: q.quotation_event_dates.length
        ? q.quotation_event_dates.map((t) => t.event_date.toISOString().slice(0, 10))
        : q.event_date
          ? [q.event_date.toISOString().slice(0, 10)]
          : [],
    })),
  ];
  const keteranganDok = (x: (typeof dokumen)[number]) => `${x.nomor} · ${x.disetujui ? "belum jadi event" : "quotation belum disetujui"}`;
  for (const x of dokumen.filter((x) => x.tanggal.includes(tanggal)))
    order.push({
      id: x.id,
      pemesan: x.pemesan,
      acara: x.acara,
      cara: keteranganDok(x),
      tempat: x.tempat,
      jam: x.jam,
      berangkat: false,
      ringkas: [],
      lebih: 0,
      dokumen: { disetujui: x.disetujui, href: x.href },
    });
  order.sort((a, b) => (a.jam ?? "99").localeCompare(b.jam ?? "99"));
  const cari: OrderCari[] = [
    ...semuaEvent.map((e) => ({
      id: e.id.toString(),
      tanggal: e.first_date!.toISOString().slice(0, 10),
      label: `${e.customers.name}${e.name && e.name !== "Event" ? ` · ${e.name}` : ""}`,
      nomor: e.invoices?.invoice_number ?? e.quotations?.quotation_number ?? "",
    })),
    // Satu baris per dokumen (id unik): tanggal acara terdekat mulai hari ini, atau yang terakhir bila sudah lewat.
    ...dokumen.flatMap((x) => {
      const urut = [...x.tanggal].sort();
      const t = urut.find((t) => t >= hariIni) ?? urut.at(-1);
      return t ? [{ id: x.id, tanggal: t, label: `${x.pemesan}${x.acara ? ` · ${x.acara}` : ""}`, nomor: `${x.nomor}${x.disetujui ? "" : " · belum disetujui"}` }] : [];
    }),
  ]
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
    .map((o) => ({ ...o, sub: `${TGL_PENDEK.format(new Date(`${o.tanggal}T00:00:00Z`))}${o.nomor ? ` · ${o.nomor}` : ""}` }));

  const { aktif, tersembunyi } = gabungTemplate(baris);

  return (
    <Halaman>
      <KepalaHalaman
        judul="Pesan Grup"
        ikon={MessagesSquare}
        keterangan="Susun pesan untuk grup WA tim dari template: konfirmasi order, jadwal, penugasan, pengumuman. Data order terisi sendiri, tinggal cek lalu kirim."
        aksi={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="rounded-full pointer-coarse:h-11" render={<Link href="/pesan-grup/riwayat" />}>
              <History className="size-4" /> Riwayat
            </Button>
            <Button variant="outline" className="rounded-full pointer-coarse:h-11" render={<Link href="/pesan-grup/orang" />}>
              <BookUser className="size-4" /> Buku Orang
            </Button>
          </div>
        }
      />
      <PusatPesan
        tanggal={tanggal}
        hariIni={hariIni}
        order={order}
        cari={cari}
        template={aktif}
        tersembunyi={tersembunyi}
        orang={orang}
        kendaraan={kendaraan.map((k) => ({ nilai: k.id.toString(), label: k.name }))}
        hariItu={hariItu}
        bolehSimpanTim={bolehBuka(sesi.peran, "event", izin) && bolehUbahEvent(sesi.peran)}
        dikabari={dikabari}
        drafServer={(drafServer?.body as DrafPesan | undefined) ?? null}
        ulang={
          lama
            ? {
                pilihId: lama.kind.startsWith("t:") ? lama.kind : `b:${lama.kind}`,
                idOrder: lama.event_id && event.some((e) => e.id === lama.event_id) ? lama.event_id.toString() : null,
                teks: lama.body,
                jenis: lama.kind,
              }
            : null
        }
      />
    </Halaman>
  );
}
