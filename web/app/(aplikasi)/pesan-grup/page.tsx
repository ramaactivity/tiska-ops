import { BookUser, MessagesSquare } from "lucide-react";
import type { Metadata } from "next";

import { Halaman, KepalaHalaman } from "@/components/halaman";
import { Button } from "@/components/ui/button";
import Link from "@/components/ui/intent-link";
import { daftarOrang, tugasHariItu } from "@/lib/buku-orang-data";
import { eventMiliknya } from "@/lib/event-akses";
import { bacaIzin } from "@/lib/izin";
import { hariIniWib } from "@/lib/kalender";
import { bolehBuka } from "@/lib/navigasi";
import { bolehUbahEvent } from "@/lib/peran";
import { gabungTemplate } from "@/lib/pesan-grup";
import { prisma } from "@/lib/prisma";
import { wajibIzin } from "@/lib/rbac";
import { teksJumlahBaris } from "@/lib/uang";

import { PusatPesan, type OrderPilihan } from "./pusat-pesan";

export const metadata: Metadata = { title: "Pesan Grup" };
export const dynamic = "force-dynamic";

const CARA: Record<string, string> = { antar: "Diantar", ambil: "Diambil", setup_service: "Set-up & service" };

/* Pusat Pesan Grup WA (docs/28 M1–M2): pilih template → (opsional) order → pratinjau → salin / kirim ke grup. */
export default async function HalamanPesanGrup({ searchParams }: PageProps<"/pesan-grup">) {
  const sesi = await wajibIzin("pesan-grup");
  const { tgl } = await searchParams;
  const hariIni = hariIniWib();
  const besok = new Date(Date.parse(`${hariIni}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const tanggal = typeof tgl === "string" && /^\d{4}-\d{2}-\d{2}$/.test(tgl) ? tgl : besok;
  const d = new Date(`${tanggal}T00:00:00Z`);

  const [event, baris, orang, kendaraan, hariItu, izin] = await Promise.all([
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
      },
    }),
    prisma.message_templates.findMany({ orderBy: { id: "asc" } }),
    daftarOrang(),
    prisma.vehicles.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    tugasHariItu(tanggal),
    bacaIzin(),
  ]);

  const order: OrderPilihan[] = event
    .map((e) => {
      const isi = e.event_items.filter((i) => (i.session_date ?? e.first_date)?.toISOString().slice(0, 10) === tanggal);
      const jam = e.event_kloters[0]?.depart_time ?? isi.find((i) => i.session_time)?.session_time ?? null;
      return {
        id: e.id.toString(),
        pemesan: e.customers.name,
        acara: e.name && e.name !== "Event" ? e.name : null,
        cara: CARA[e.service_mode] ?? e.service_mode,
        tempat: e.service_mode === "ambil" ? null : e.venue,
        jam,
        berangkat: Boolean(e.event_kloters[0]),
        ringkas: (isi.length ? isi : e.event_items).slice(0, 3).map((i) => `${i.item_name} · ${teksJumlahBaris({ qty: i.qty, pax: i.pax ?? undefined, unit: i.unit || "pax" })}`),
        lebih: Math.max(0, (isi.length ? isi : e.event_items).length - 3),
      };
    })
    .sort((a, b) => (a.jam ?? "99").localeCompare(b.jam ?? "99"));

  const { aktif, tersembunyi } = gabungTemplate(baris);

  return (
    <Halaman>
      <KepalaHalaman
        judul="Pesan Grup"
        ikon={MessagesSquare}
        keterangan="Susun pesan untuk grup WA tim dari template: konfirmasi order, jadwal, penugasan, pengumuman. Data order terisi sendiri, tinggal cek lalu kirim."
        aksi={
          <Button variant="outline" className="rounded-full" render={<Link href="/pesan-grup/orang" />}>
            <BookUser className="size-4" /> Buku Orang
          </Button>
        }
      />
      <PusatPesan
        tanggal={tanggal}
        hariIni={hariIni}
        order={order}
        template={aktif}
        tersembunyi={tersembunyi}
        orang={orang}
        kendaraan={kendaraan.map((k) => ({ nilai: k.id.toString(), label: k.name }))}
        hariItu={hariItu}
        bolehSimpanTim={bolehBuka(sesi.peran, "event", izin) && bolehUbahEvent(sesi.peran)}
      />
    </Halaman>
  );
}
