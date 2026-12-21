import { History } from "lucide-react";
import type { Metadata } from "next";

import { Halaman, KepalaHalaman } from "@/components/halaman";
import { eventMiliknya } from "@/lib/event-akses";
import { hariIniWib } from "@/lib/kalender";
import { prisma } from "@/lib/prisma";
import { wajibIzin } from "@/lib/rbac";

import { DaftarRiwayat, type BarisRiwayat } from "./daftar-riwayat";

export const metadata: Metadata = { title: "Riwayat Pesan Grup" };
export const dynamic = "force-dynamic";

const CARA: Record<string, string> = { salin: "Disalin", hp: "Dibagikan dari HP", aplikasi: "Lewat WhatsApp", web: "Lewat WhatsApp Web", impor: "Diimpor dari screenshot grup WA" };

/* Riwayat Pesan Grup (docs/28 M3): pesan yang disalin/dikirim dari Pesan Grup, per hari kirim (WIB). */
export default async function HalamanRiwayat({ searchParams }: PageProps<"/pesan-grup/riwayat">) {
  const sesi = await wajibIzin("pesan-grup");
  const { tgl } = await searchParams;
  const hariIni = hariIniWib();
  const tanggal = typeof tgl === "string" && /^\d{4}-\d{2}-\d{2}$/.test(tgl) ? tgl : hariIni;
  const awal = new Date(`${tanggal}T00:00:00+07:00`);

  const pesan = await prisma.group_messages.findMany({
    where: { sent_at: { gte: awal, lt: new Date(awal.getTime() + 86_400_000) }, OR: [{ event_id: null }, { events: { is: eventMiliknya(sesi) } }] },
    orderBy: { sent_at: "desc" },
    take: 300,
    select: {
      id: true,
      template_name: true,
      emoji: true,
      event_id: true,
      target_group: true,
      body: true,
      method: true,
      with_po: true,
      sent_at: true,
      users: { select: { name: true } },
      events: { select: { name: true, customers: { select: { name: true } } } },
    },
  });

  const baris: BarisRiwayat[] = pesan.map((m) => ({
    id: m.id.toString(),
    jam: new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(m.sent_at),
    // Pesan lama yang diimpor (docs/28 §17) tanpa akun pengirim = dikirim dari HP "Admin Tiska".
    pengirim: m.users?.name ?? (m.method === "impor" ? "Admin Tiska" : "—"),
    nama: m.template_name,
    emoji: m.emoji,
    order: m.event_id && m.events ? { id: m.event_id.toString(), label: [m.events.customers.name, m.events.name && m.events.name !== "Event" ? m.events.name : null].filter(Boolean).join(" · ") } : null,
    grup: m.target_group,
    cara: CARA[m.method] ?? m.method,
    po: m.with_po,
    isi: m.body,
  }));

  return (
    <Halaman>
      <KepalaHalaman
        judul="Riwayat Pesan Grup"
        ikon={History}
        keterangan="Pesan yang sudah disalin atau dikirim dari Pesan Grup, ditambah pesan lama dari grup WA. Tercatat saat tombol ditekan — belum tentu sudah ditempel di grup."
      />
      <DaftarRiwayat tanggal={tanggal} hariIni={hariIni} baris={baris} />
    </Halaman>
  );
}
