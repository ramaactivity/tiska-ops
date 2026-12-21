import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LogoTiska } from "@/components/logo-tiska";
import { namaTempat } from "@/lib/dapur-layar";
import { checklistBerlaku, namaAcaraDekor, type SumberDekor } from "@/lib/dekor";
import { hariIniWib } from "@/lib/kalender";
import { prisma } from "@/lib/prisma";
import { alamatPublik } from "@/lib/r2";

import { ChecklistMuat } from "./checklist-muat";

export const metadata: Metadata = { title: { absolute: "Checklist perlengkapan · Tiska" } };
export const dynamic = "force-dynamic";

const tanggalPanjang = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const jam = new Intl.DateTimeFormat("id-ID", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/**
 * Checklist muat, foto setup & pulang perlengkapan (docs/29 M3–M4, D-280/D-281): dibuka kapten dari link di pesan Loading grup WA, tanpa
 * login. Tanpa harga dan tanpa nama vendor — hanya barang, jumlah, dan isian muat/pulang.
 */
export default async function HalamanChecklistMuat({ params }: PageProps<"/muat/[token]">) {
  const { token } = await params;
  if (!/^[0-9a-f]{32}$/.test(token)) notFound();
  const e = await prisma.events.findUnique({
    where: { crew_token: token },
    select: {
      id: true,
      name: true,
      status: true,
      first_date: true,
      venue: true,
      decor_theme: true,
      customers: { select: { name: true } },
      event_decor: {
        orderBy: { sort: "asc" },
        select: {
          id: true,
          area: true,
          item_name: true,
          qty: true,
          unit: true,
          source: true,
          note: true,
          qty_loaded: true,
          loaded_at: true,
          loaded_by: true,
          qty_damaged: true,
          qty_lost: true,
          returned_at: true,
          returned_by: true,
          return_photos: true,
        },
      },
      event_setup_photos: { orderBy: { id: "asc" }, select: { id: true, area: true, file_key: true, uploaded_name: true } },
    },
  });
  if (!e || e.status === "batal") notFound();

  const hariIni = hariIniWib();
  const tanggal = e.first_date?.toISOString().slice(0, 10) ?? null;
  // Orang yang biasa mengisi: captain & tim lapangan (nama panggilan bila ada). Akun uji tersembunyi otomatis (lib/prisma).
  const orang = await prisma.users.findMany({
    where: { is_active: true, role: { in: ["captain", "field", "driver", "gudang"] } },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { name: true, employee_profiles: { select: { nickname: true } } },
  });

  return (
    <main className="min-h-dvh px-4 pt-6 pb-32">
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4">
        <LogoTiska tinggi={40} />
        <ChecklistMuat
          token={token}
          acara={namaAcaraDekor(e)}
          tanggal={tanggal ? tanggalPanjang.format(new Date(`${tanggal}T00:00:00Z`)) : null}
          tempat={namaTempat(e.venue)}
          tema={e.decor_theme}
          berlaku={checklistBerlaku(tanggal, hariIni)}
          sudahAcara={Boolean(tanggal && tanggal <= hariIni)}
          orang={[...new Set(orang.map((o) => o.employee_profiles?.nickname || o.name))]}
          area={[...new Set(e.event_decor.map((b) => b.area))]}
          fotoSetup={e.event_setup_photos.map((f) => ({ id: f.id.toString(), area: f.area, url: alamatPublik(f.file_key), oleh: f.uploaded_name }))}
          baris={e.event_decor.map((b) => ({
            id: b.id.toString(),
            area: b.area,
            nama: b.item_name,
            qty: Number(b.qty),
            satuan: b.unit,
            sumber: b.source as SumberDekor,
            catatan: b.note ?? "",
            dibawa: b.qty_loaded === null ? null : Number(b.qty_loaded),
            dimuat: b.loaded_at ? `${b.loaded_by ?? "?"} · ${jam.format(b.loaded_at)}` : null,
            pulang: b.returned_at ? `${b.returned_by ?? "?"} · ${jam.format(b.returned_at)}` : null,
            rusak: Number(b.qty_damaged),
            hilang: Number(b.qty_lost),
            foto: (Array.isArray(b.return_photos) ? (b.return_photos as string[]) : []).map((k) => ({ kunci: k, url: alamatPublik(k) })),
          }))}
        />
      </div>
    </main>
  );
}
