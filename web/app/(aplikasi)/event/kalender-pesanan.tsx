import { Car, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";

import { BilahProgres } from "@/components/progres-pesanan";
import Link from "@/components/ui/intent-link";
import { namaGrup } from "@/lib/buku-orang";
import { semuaLibur } from "@/lib/cuti";
import { eventMiliknya } from "@/lib/event-akses";
import { CARA_LAYANAN } from "@/lib/hitung/event";
import { progresEvent } from "@/lib/hitung/progres-event";
import {
  type Agenda,
  type JenisAgenda,
  mobilPadaTanggal,
  type PakaiMobil,
  perTanggal,
  tanggalAcara,
} from "@/lib/kalender-pesanan";
import { gridBulan, HARI_PENDEK, NAMA_BULAN } from "@/lib/kalender";
import { prisma } from "@/lib/prisma";
import { dataProgres, PILIH_PROGRES } from "@/lib/progres-event";
import type { wajibIzin } from "@/lib/rbac";
import { cn } from "@/lib/utils";

import { JUDUL, KARTU } from "./[id]/gaya";
import { GulirRincian } from "./gulir-rincian";

type Sesi = Awaited<ReturnType<typeof wajibIzin>>;

const GAYA: Record<
  JenisAgenda,
  { chip: string; titik: string; label: string }
> = {
  event: {
    chip: "bg-primary/[0.08] text-primary-strong hover:bg-primary/[0.14]",
    titik: "bg-primary",
    label: "Event",
  },
  antar: {
    chip: "border border-dashed border-info/60 bg-card text-info hover:bg-info-halus",
    titik: "bg-card ring-[1.5px] ring-info ring-inset",
    label: "Antar Ikut Menu Pesta",
  },
  belum: {
    chip: "bg-perhatian-halus text-perhatian hover:brightness-95",
    titik: "bg-perhatian",
    label: "Disetujui, belum dibuatkan event",
  },
};
const hariPanjang = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const keDb = (t: string) => new Date(`${t}T00:00:00Z`);
const teks = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Kalender Pesanan & Event (D-275): sebulan penuh — event, pesanan disetujui yang belum jadi event, antar Ikut Menu
 * Pesta, tanggal merah — lalu rincian hari terpilih beserta mobil yang terpakai/kosong (dari kloter tab Tim & kirim).
 */
export async function KalenderPesanan({
  sesi,
  saya,
  uang,
  lihatProgram,
  bulan,
  hari,
  hariIni,
}: {
  sesi: Sesi;
  saya: boolean;
  uang: boolean;
  lihatProgram: boolean;
  bulan: string;
  hari: string | null;
  hariIni: string;
}) {
  const y = Number(bulan.slice(0, 4));
  const m = Number(bulan.slice(5, 7)) - 1;
  // Baris yang seluruhnya bulan depan dibuang: rincian hari terpilih jadi lebih dekat.
  const penuh = gridBulan(y, m);
  const awal = penuh.findIndex((g) => g.diBulanIni);
  const grid = penuh.slice(
    0,
    Math.ceil((awal + penuh.filter((g) => g.diBulanIni).length) / 7) * 7,
  );
  const dari = keDb(grid[0].tanggal);
  const sampai = keDb(grid[grid.length - 1].tanggal);
  const rentang = { gte: dari, lte: sampai };
  const milikSaya = BigInt(sesi.id);

  const [event, belum, program, mobil, kloter, libur] = await Promise.all([
    prisma.events.findMany({
      where: {
        ...eventMiliknya(sesi),
        ...(saya ? { pic_user_id: milikSaya } : {}),
        status: { not: "batal" },
        OR: [
          { first_date: rentang },
          { event_items: { some: { session_date: rentang } } },
        ],
      },
      take: 500,
      select: {
        ...PILIH_PROGRES,
        id: true,
        name: true,
        venue: true,
        guest_count: true,
        customers: { select: { name: true } },
        event_items: { select: { session_date: true, session_time: true } },
      },
    }),
    prisma.quotations.findMany({
      where: {
        status: "approved",
        events: null,
        event_date: rentang,
        ...(sesi.peran === "sales" || saya ? { created_by: milikSaya } : {}),
      },
      select: {
        id: true,
        quotation_number: true,
        event_date: true,
        customers: { select: { name: true } },
      },
    }),
    lihatProgram && !saya
      ? prisma.retail_programs.findMany({
          where: { status: "disetujui", delivery_date: rentang },
          select: {
            id: true,
            name: true,
            delivery_date: true,
            _count: {
              select: { retail_orders: { where: { status: "aktif" } } },
            },
          },
        })
      : Promise.resolve([]),
    prisma.vehicles.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, plate: true },
    }),
    // Mobil dilihat lintas semua acara (bukan hanya milik sales ini): yang penting tahu mobilnya sudah terpakai.
    prisma.event_kloters.findMany({
      where: {
        date: rentang,
        events: { status: { not: "batal" } },
        event_assignments: { some: { vehicle_id: { not: null } } },
      },
      select: {
        date: true,
        no: true,
        depart_time: true,
        program_id: true,
        retail_programs: { select: { id: true } },
        events: {
          select: {
            id: true,
            name: true,
            customers: { select: { name: true } },
          },
        },
        event_assignments: {
          where: { vehicle_id: { not: null } },
          orderBy: { sort: "asc" },
          select: {
            vehicle_id: true,
            role: true,
            person_name: true,
            users: {
              select: {
                name: true,
                team_contacts: { select: { name: true, active: true } },
              },
            },
          },
        },
      },
    }),
    semuaLibur(),
  ]);

  const agenda: Agenda[] = [
    ...event.flatMap((e) =>
      tanggalAcara(
        e.first_date ? teks(e.first_date) : null,
        e.event_items.map((i) => ({
          tanggal: i.session_date ? teks(i.session_date) : null,
          jam: i.session_time,
        })),
      ).map((t) => ({
        kunci: `e${e.id}-${t.tanggal}`,
        jenis: "event" as const,
        tanggal: t.tanggal,
        jam: t.jam,
        judul: e.customers.name,
        keterangan: [
          e.name && e.name !== "Event" ? e.name : null,
          CARA_LAYANAN[e.service_mode as keyof typeof CARA_LAYANAN],
          e.guest_count ? `${e.guest_count} tamu` : null,
          e.venue,
        ]
          .filter(Boolean)
          .join(" · "),
        href: `/event/${e.id}`,
        idEvent: e.id.toString(),
      })),
    ),
    ...belum.map((q) => ({
      kunci: `q${q.id}`,
      jenis: "belum" as const,
      tanggal: teks(q.event_date!),
      jam: null,
      judul: q.customers.name,
      keterangan: `${q.quotation_number} · disetujui, event belum dibuat`,
      href: `/penawaran/${q.id}`,
      idEvent: null,
    })),
    ...program.map((p) => ({
      kunci: `p${p.id}`,
      jenis: "antar" as const,
      tanggal: teks(p.delivery_date),
      jam: null,
      judul: p.name,
      keterangan: `Antar Ikut Menu Pesta · ${p._count.retail_orders} pesanan`,
      href: `/ikut-menu-pesta/${p.id}`,
      idEvent: null,
    })),
  ];
  const peta = perTanggal(agenda);
  const pakai: PakaiMobil[] = kloter.flatMap((k) => {
    const sudah = new Set<string>();
    return k.event_assignments.flatMap((a) => {
      const id = a.vehicle_id!.toString();
      if (sudah.has(id)) return [];
      sudah.add(id);
      // Penanggung mobil: driver di mobil itu bila ada, selain itu orang pertama yang naik.
      const supir =
        k.event_assignments.find(
          (x) => x.vehicle_id === a.vehicle_id && x.role === "driver",
        ) ?? a;
      return [
        {
          idMobil: id,
          tanggal: teks(k.date),
          jam: k.depart_time,
          kloter: k.no,
          judul: k.program_id
            ? "Antar Ikut Menu Pesta"
            : k.events.name && k.events.name !== "Event"
              ? `${k.events.customers.name} · ${k.events.name}`
              : k.events.customers.name,
          href: k.retail_programs
            ? `/ikut-menu-pesta/${k.retail_programs.id}`
            : `/event/${k.events.id}?tab=tim`,
          supir: supir.users ? namaGrup(supir.users) : supir.person_name,
        },
      ];
    });
  });
  const merah = new Map(libur.map((l) => [l.tanggal, l.nama]));
  const progres = new Map(
    event.map((e) => [
      e.id.toString(),
      progresEvent(dataProgres(e), hariIni, uang),
    ]),
  );

  // Hari terpilih: dari alamat, atau hari ini (bila di bulan ini), atau hari pertama yang ada isinya.
  const diBulan = grid.filter((g) => g.diBulanIni);
  const pilih =
    (hari && grid.some((g) => g.tanggal === hari) ? hari : null) ??
    (hariIni.startsWith(bulan) ? hariIni : null) ??
    diBulan.find((g) => peta.has(g.tanggal))?.tanggal ??
    diBulan[0].tanggal;
  const url = (b: string, h?: string) =>
    `/event?tampilan=kalender&bulan=${b}${h ? `&hari=${h}` : ""}${saya ? "&siapa=saya" : ""}`;
  const geser = (n: number) =>
    teks(new Date(Date.UTC(y, m + n, 1))).slice(0, 7);
  const agendaHari = peta.get(pilih) ?? [];
  const adaJam = agendaHari.some((a) => a.jam);
  const mobilHari = mobilPadaTanggal(
    mobil.map((v) => ({ id: v.id.toString(), nama: v.name, pelat: v.plate })),
    pakai,
    pilih,
  );
  const terpakai = (t: string) =>
    new Set(pakai.filter((p) => p.tanggal === t).map((p) => p.idMobil)).size;
  const jumlahBulan = diBulan.reduce(
    (n, g) => n + (peta.get(g.tanggal)?.length ?? 0),
    0,
  );

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <section className="kartu overflow-hidden pt-5 sm:pt-7">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 pb-5 sm:px-6">
          <div className="flex items-center gap-2">
            <Link
              href={url(geser(-1))}
              scroll={false}
              className="grid size-10 place-items-center rounded-full border bg-card transition-colors hover:bg-accent"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="size-4" />
            </Link>
            <h2 className="min-w-40 text-center text-lg font-semibold text-primary-strong">
              {NAMA_BULAN[m]} {y}
            </h2>
            <Link
              href={url(geser(1))}
              scroll={false}
              className="grid size-10 place-items-center rounded-full border bg-card transition-colors hover:bg-accent"
              aria-label="Bulan berikutnya"
            >
              <ChevronRight className="size-4" />
            </Link>
            {!hariIni.startsWith(bulan) ? (
              <Link
                href={url(hariIni.slice(0, 7), hariIni)}
                scroll={false}
                className="ml-1 rounded-full px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-muted/60"
              >
                Hari ini
              </Link>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted-foreground">
            <span>
              <span className="font-mono tabular-nums">{jumlahBulan}</span>{" "}
              agenda bulan ini
            </span>
            {(
              [
                "event",
                "belum",
                ...(lihatProgram ? (["antar"] as const) : []),
              ] as JenisAgenda[]
            ).map((j) => (
              <span key={j} className="flex items-center gap-1.5">
                <span
                  className={cn("size-2 rounded-full", GAYA[j].titik)}
                  aria-hidden="true"
                />
                {GAYA[j].label}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 border-y bg-muted/30">
          {HARI_PENDEK.map((h) => (
            <span
              key={h}
              className="px-2 py-2 text-center text-xs font-medium text-muted-foreground md:text-left"
            >
              {h}
            </span>
          ))}
        </div>
        {/* Seluruh sel bisa diketuk untuk memilih hari; di layar lebar nama acara bisa langsung dibuka. */}
        <div className="grid grid-cols-7">
          {grid.map((g) => {
            const isi = peta.get(g.tanggal) ?? [];
            const libur = merah.get(g.tanggal);
            const dipilih = g.tanggal === pilih;
            const mobilDipakai = terpakai(g.tanggal);
            return (
              <div
                key={g.tanggal}
                className={cn(
                  "relative flex min-h-16 flex-col border-r border-b border-border-row p-1.5 [&:nth-child(7n)]:border-r-0 md:min-h-[120px] md:p-2",
                  !g.diBulanIni && "bg-muted/30",
                  dipilih && "bg-primary/[0.05]",
                )}
              >
                <Link
                  href={url(bulan, g.tanggal)}
                  scroll={false}
                  aria-label={`${hariPanjang.format(keDb(g.tanggal))}: ${isi.length ? `${isi.length} agenda` : "kosong"}${libur ? `, ${libur}` : ""}`}
                  aria-current={dipilih ? "date" : undefined}
                  className="absolute inset-0 rounded-none outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset"
                />
                <div className="pointer-events-none relative flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-full font-mono text-sm tabular-nums",
                      g.tanggal === hariIni
                        ? "bg-primary font-semibold text-primary-foreground"
                        : dipilih
                          ? "font-semibold text-primary-strong ring-2 ring-primary"
                          : "",
                      !g.diBulanIni &&
                        g.tanggal !== hariIni &&
                        "text-subtle-foreground",
                      libur && g.tanggal !== hariIni && "text-tempo",
                    )}
                  >
                    {g.hari}
                  </span>
                  {mobilDipakai && mobil.length ? (
                    <span
                      className="hidden items-center gap-1 text-xs text-muted-foreground md:flex"
                      title={`${mobilDipakai} dari ${mobil.length} mobil terpakai`}
                    >
                      <Car className="size-3.5" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        {mobilDipakai}/{mobil.length}
                      </span>
                    </span>
                  ) : null}
                </div>
                {libur && g.diBulanIni ? (
                  <p className="pointer-events-none relative mt-0.5 hidden truncate text-xs text-tempo md:block">
                    {libur}
                  </p>
                ) : null}
                {/* HP: titik per agenda. */}
                {isi.length ? (
                  <span
                    className="pointer-events-none relative mt-auto flex justify-center gap-0.5 pt-1 md:hidden"
                    aria-hidden="true"
                  >
                    {isi.slice(0, 4).map((a) => (
                      <span
                        key={a.kunci}
                        className={cn(
                          "size-1.5 rounded-full",
                          GAYA[a.jenis].titik,
                        )}
                      />
                    ))}
                  </span>
                ) : null}
                {/* Layar lebar: nama acara. */}
                <ul className="relative mt-1 hidden flex-col gap-1 md:flex">
                  {isi.slice(0, 3).map((a) => (
                    <li key={a.kunci}>
                      <Link
                        href={a.href}
                        className={cn(
                          "block truncate rounded-md px-1.5 py-0.5 text-xs font-medium transition-colors",
                          GAYA[a.jenis].chip,
                        )}
                        title={[a.jam, a.judul, a.keterangan]
                          .filter(Boolean)
                          .join(" · ")}
                      >
                        {a.jam ? (
                          <span className="font-mono tabular-nums">
                            {a.jam}{" "}
                          </span>
                        ) : null}
                        {a.judul}
                      </Link>
                    </li>
                  ))}
                  {isi.length > 3 ? (
                    <li className="pointer-events-none px-1.5 text-xs text-muted-foreground">
                      +{isi.length - 3} lagi
                    </li>
                  ) : null}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rincian hari terpilih: agenda (kiri) dan mobil (kanan). */}
      <GulirRincian hari={hari} target="rincian-hari" />
      <div
        id="rincian-hari"
        className="grid scroll-mt-20 items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-8"
      >
        <section className={KARTU}>
          <h2 className={JUDUL}>{hariPanjang.format(keDb(pilih))}</h2>
          <p className="pt-1 pb-5 text-sm text-muted-foreground">
            {merah.get(pilih) ? (
              <span className="text-tempo">{merah.get(pilih)} · </span>
            ) : null}
            {agendaHari.length
              ? `${agendaHari.length} agenda`
              : "Tidak ada pesanan di hari ini."}
          </p>
          {agendaHari.length ? (
            <ul className="flex flex-col divide-y">
              {agendaHari.map((a) => {
                const p = a.idEvent ? progres.get(a.idEvent) : null;
                return (
                  <li key={a.kunci}>
                    <Link
                      href={a.href}
                      className={cn(
                        "group grid gap-x-4 gap-y-2 py-3.5 first:pt-0",
                        adaJam && "grid-cols-[3.25rem_minmax(0,1fr)]",
                      )}
                    >
                      {adaJam ? (
                        <span className="pt-0.5 font-mono text-sm text-muted-foreground tabular-nums">
                          {a.jam ?? ""}
                        </span>
                      ) : null}
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              GAYA[a.jenis].titik,
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate font-semibold text-primary-strong group-hover:underline group-hover:underline-offset-4">
                            {a.judul}
                          </span>
                        </span>
                        {a.keterangan ? (
                          <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                            {a.keterangan}
                          </span>
                        ) : null}
                        {p ? (
                          <span className="mt-2 block max-w-md">
                            <BilahProgres progres={p} />
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </section>

        <section className={KARTU}>
          <h2 className={JUDUL}>Mobil</h2>
          <p className="pt-1 pb-5 text-sm text-muted-foreground">
            {mobil.length
              ? `${mobilHari.filter((x) => !x.tugas.length).length} dari ${mobil.length} mobil kosong. Terisi dari kloter di tab Tim & kirim.`
              : "Belum ada mobil terdaftar."}
          </p>
          <ul className="flex flex-col divide-y">
            {mobilHari.map((v) => (
              <li
                key={v.id}
                className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <Car
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="font-medium">{v.nama}</span>
                    {v.pelat ? (
                      <span className="truncate font-mono text-xs text-muted-foreground">
                        {v.pelat}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      v.tugas.length
                        ? "bg-primary/[0.08] text-primary-strong"
                        : "bg-lunas-halus text-lunas",
                    )}
                  >
                    {v.tugas.length
                      ? `Terpakai${v.tugas.length > 1 ? ` ${v.tugas.length}×` : ""}`
                      : "Kosong"}
                  </span>
                </span>
                {v.tugas.map((t) => (
                  <Link
                    key={`${t.href}-${t.kloter}-${t.jam}`}
                    href={t.href}
                    className="group flex items-baseline gap-2 pl-6 text-sm text-muted-foreground"
                  >
                    <span className="font-mono tabular-nums">{t.jam}</span>
                    <span className="min-w-0 truncate group-hover:text-foreground group-hover:underline group-hover:underline-offset-4">
                      {t.judul} · kloter {t.kloter}
                      {t.supir ? ` · ${t.supir}` : ""}
                    </span>
                    <ExternalLink
                      className="size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
