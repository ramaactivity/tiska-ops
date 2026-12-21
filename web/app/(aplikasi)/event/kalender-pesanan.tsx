import { Car, ChevronLeft, ChevronRight } from "lucide-react";

import { MobilHari } from "@/components/mobil-hari";
import { TandaMemuat } from "@/components/tanda-memuat";
import { BilahProgres } from "@/components/progres-pesanan";
import Link from "@/components/ui/intent-link";
import { semuaLibur } from "@/lib/cuti";
import { eventMiliknya } from "@/lib/event-akses";
import { CARA_LAYANAN } from "@/lib/hitung/event";
import { progresEvent } from "@/lib/hitung/progres-event";
import { padaTanggal } from "@/lib/jadwal-mobil";
import { bacaPemakaian, daftarMobilAktif } from "@/lib/jadwal-mobil-data";
import {
  type Agenda,
  JENIS_ORDER,
  type JenisAgenda,
  type JenisOrder,
  jenisOrder,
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
const CHIP =
  "relative flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors pointer-coarse:min-h-11";
const hariPanjang = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const keDb = (t: string) => new Date(`${t}T00:00:00Z`);
const PILIH_ORDER = {
  order_type: true,
  event_category: true,
  event_type: true,
} as const;
const ITEM = {
  select: {
    item_name: true,
    packages: {
      select: {
        name: true,
        line: true,
        service_forms: { select: { name: true } },
      },
    },
  },
} as const;
type Item = {
  item_name: string;
  packages: {
    name: string;
    line: string | null;
    service_forms: { name: string } | null;
  } | null;
};
const orderDari = (
  d: {
    order_type: string | null;
    event_category: string | null;
    event_type: string | null;
  } | null,
  item: Item[],
  customer: { name: string; client_type: string | null },
  namaEvent: string | null,
) =>
  jenisOrder({
    orderType: d?.order_type ?? null,
    kategori: d?.event_category ?? null,
    namaAcara: d?.event_type ?? namaEvent,
    klien: customer.client_type,
    namaCustomer: customer.name,
    item: item.flatMap((i) => [
      i.item_name,
      i.packages?.name ?? null,
      i.packages?.line ?? null,
      i.packages?.service_forms?.name ?? null,
    ]),
  });
const teks = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Kalender Pesanan & Event (D-275): sebulan penuh — event, pesanan disetujui yang belum jadi event, antar Ikut Menu
 * Pesta, tanggal merah — lalu rincian hari terpilih beserta mobil yang terpakai/kosong (D-277: kloter tab Tim & kirim + jadwal halaman Kendaraan).
 */
export async function KalenderPesanan({
  sesi,
  saya,
  uang,
  lihatProgram,
  bolehJadwal,
  jenis,
  bulan,
  hari,
  hariIni,
}: {
  bolehJadwal: boolean;
  /** Saringan jenis order dari alamat, sudah disaring ke kunci yang dikenal. */
  jenis: JenisOrder[];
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

  const [event, belum, program, mobil, pakai, libur] = await Promise.all([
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
        customers: { select: { name: true, client_type: true } },
        event_items: { select: { session_date: true, session_time: true } },
        // Bahan jenis order (saringan): digabung dengan pilihan progres, bukan menimpanya.
        quotations: {
          select: {
            ...PILIH_PROGRES.quotations.select,
            ...PILIH_ORDER,
            quotation_items: ITEM,
          },
        },
        invoices: {
          select: {
            ...PILIH_PROGRES.invoices.select,
            ...PILIH_ORDER,
            invoice_items: ITEM,
          },
        },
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
        ...PILIH_ORDER,
        quotation_items: ITEM,
        customers: { select: { name: true, client_type: true } },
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
    daftarMobilAktif(),
    bacaPemakaian(grid[0].tanggal, grid[grid.length - 1].tanggal),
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
        // Item quotation + invoice: tambahan di invoice (mis. hampers) ikut terbaca.
        order: orderDari(
          e.quotations ?? e.invoices,
          [
            ...(e.quotations?.quotation_items ?? []),
            ...(e.invoices?.invoice_items ?? []),
          ],
          e.customers,
          e.name,
        ),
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
      order: orderDari(q, q.quotation_items, q.customers, null),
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
      order: ["retail" as const],
    })),
  ];
  // Saringan jenis order (?jenis=wedding,lunch_box): jumlah per jenis dihitung dari agenda bulan ini sebelum disaring.
  const diBulanIni = (t: string) => t.startsWith(bulan);
  const jumlahJenis = new Map<JenisOrder, number>();
  for (const a of agenda)
    if (diBulanIni(a.tanggal))
      for (const o of a.order) jumlahJenis.set(o, (jumlahJenis.get(o) ?? 0) + 1);
  const pilihanJenis = (Object.keys(JENIS_ORDER) as JenisOrder[]).filter(
    (k) => jumlahJenis.has(k) || jenis.includes(k),
  );
  const peta = perTanggal(
    jenis.length
      ? agenda.filter((a) => a.order.some((o) => jenis.includes(o)))
      : agenda,
  );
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
  const url = (b: string, h?: string, j: JenisOrder[] = jenis) =>
    `/event?tampilan=kalender&bulan=${b}${h ? `&hari=${h}` : ""}${saya ? "&siapa=saya" : ""}${j.length ? `&jenis=${j.join(",")}` : ""}`;
  const gantiJenis = (k: JenisOrder) =>
    url(
      bulan,
      pilih,
      jenis.includes(k) ? jenis.filter((x) => x !== k) : [...jenis, k],
    );
  const geser = (n: number) =>
    teks(new Date(Date.UTC(y, m + n, 1))).slice(0, 7);
  const agendaHari = peta.get(pilih) ?? [];
  const adaJam = agendaHari.some((a) => a.jam);
  const terpakai = (t: string) =>
    new Set(pakai.filter((p) => padaTanggal(p, t)).map((p) => p.idMobil))
      .size;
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

        {pilihanJenis.length > 1 || jenis.length ? (
          <div
            className="flex flex-wrap items-center gap-2 px-4 pb-5 sm:px-6"
            role="group"
            aria-label="Saring jenis order"
          >
            <Link
              href={url(bulan, pilih, [])}
              scroll={false}
              aria-pressed={!jenis.length}
              className={cn(
                CHIP,
                !jenis.length
                  ? "border-primary bg-primary/[0.08] text-primary-strong"
                  : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              Semua jenis
              <TandaMemuat />
            </Link>
            {pilihanJenis.map((k) => {
              const aktif = jenis.includes(k);
              return (
                <Link
                  key={k}
                  href={gantiJenis(k)}
                  scroll={false}
                  aria-pressed={aktif}
                  className={cn(
                    CHIP,
                    aktif
                      ? "border-primary bg-primary/[0.08] text-primary-strong"
                      : "bg-card text-foreground hover:bg-accent",
                  )}
                >
                  {JENIS_ORDER[k]}
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {jumlahJenis.get(k) ?? 0}
                  </span>
                  <TandaMemuat />
                </Link>
              );
            })}
          </div>
        ) : null}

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
                  "group relative flex min-h-16 flex-col border-r border-b border-border-row p-1.5 [&:nth-child(7n)]:border-r-0 md:min-h-[120px] md:p-2",
                  !g.diBulanIni && "bg-muted/30",
                  dipilih && "bg-primary/[0.05]",
                )}
              >
                <Link
                  href={url(bulan, g.tanggal)}
                  scroll={false}
                  aria-label={`${hariPanjang.format(keDb(g.tanggal))}: ${isi.length ? `${isi.length} agenda` : "kosong"}${libur ? `, ${libur}` : ""}`}
                  aria-current={dipilih ? "date" : undefined}
                  className="absolute inset-0 rounded-none outline-none transition-colors hover:bg-primary/[0.05] focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset"
                >
                  <TandaMemuat />
                </Link>
                <div className="pointer-events-none relative flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-full font-mono text-sm tabular-nums",
                      g.tanggal === hariIni
                        ? "bg-primary font-semibold text-primary-foreground"
                        : dipilih
                          ? "font-semibold text-primary-strong ring-2 ring-primary"
                          : "transition-shadow group-hover:ring-1 group-hover:ring-primary/40",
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
                          "relative block truncate rounded-md px-1.5 py-0.5 text-xs font-medium transition-colors",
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
                      <TandaMemuat />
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
              ? `${mobil.length - new Set(pakai.filter((p) => padaTanggal(p, pilih)).map((p) => p.idMobil)).size} dari ${mobil.length} mobil kosong. Dari kloter tab Tim & kirim dan jadwal di halaman Kendaraan.`
              : null}
          </p>
          <MobilHari
            mobil={mobil}
            pakai={pakai}
            tanggal={pilih}
            bolehJadwal={bolehJadwal}
          />
        </section>
      </div>
    </div>
  );
}
