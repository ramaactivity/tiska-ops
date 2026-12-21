import { CalendarDays, Car, ChevronLeft, ChevronRight, Columns3, Plus } from "lucide-react";
import type { Metadata } from "next";

import { Halaman, KepalaHalaman } from "@/components/halaman";
import { SaringStatus } from "@/components/saring-status";
import Link from "@/components/ui/intent-link";
import { daftarOrang } from "@/lib/buku-orang-data";
import { semuaLibur } from "@/lib/cuti";
import { padaTanggal, type Pemakaian } from "@/lib/jadwal-mobil";
import { bacaPemakaian } from "@/lib/jadwal-mobil-data";
import { gridBulan, hariIniWib, labelTanggal, NAMA_BULAN } from "@/lib/kalender";
import { prisma } from "@/lib/prisma";
import { wajibIzin } from "@/lib/rbac";
import { cn } from "@/lib/utils";

import { GulirRincian } from "../event/gulir-rincian";
import { JUDUL, KARTU } from "../event/[id]/gaya";
import { type AwalJadwal, FormJadwal, type OpsiEvent } from "./form-jadwal";
import { BarisKendaraan, FormKendaraan } from "./form-kendaraan";
import { KalenderBulan, PapanMinggu, RincianHari } from "./papan-jadwal";

export const metadata: Metadata = { title: "Kendaraan" };
export const dynamic = "force-dynamic";

const keDb = (t: string) => new Date(`${t}T00:00:00Z`);
const teks = (d: Date) => d.toISOString().slice(0, 10);
const geser = (t: string, n: number) => teks(new Date(keDb(t).getTime() + n * 86_400_000));
const senin = (t: string) => geser(t, -((keDb(t).getUTCDay() + 6) % 7));
const sah = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(keDb(v).getTime()) ? v : null);
const tglPendek = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const PIL = "flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors pointer-coarse:min-h-11";

/*
 * Kendaraan (D-051, D-277): jadwal mobil — kloter Tim & kirim + jadwal manual — sebagai papan seminggu atau kalender
 * sebulan, bisa disaring per mobil; tab kedua = master mobil. Owner/admin.
 */
export default async function HalamanKendaraan({ searchParams }: PageProps<"/kendaraan">) {
  await wajibIzin("kendaraan");
  const q = await searchParams;
  const tab = q.tab === "mobil" ? "mobil" : "";
  const bulanan = q.tampilan === "bulan";
  const hariIni = hariIniWib();
  // Hari acuan: dari alamat, atau tanggal isian jadwal baru (?tanggal=) supaya papan membuka minggu/bulan itu.
  const hariQ = sah(q.hari) ?? sah(q.tanggal);
  const idJadwal = typeof q.jadwal === "string" ? q.jadwal : null;

  // Minggu: Senin–Minggu. Bulan: grid kalender tanpa baris yang seluruhnya bulan depan.
  const awal = senin(sah(q.minggu) ?? hariQ ?? hariIni);
  const tujuh = Array.from({ length: 7 }, (_, i) => geser(awal, i));
  const bln = typeof q.bulan === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(q.bulan) ? q.bulan : (hariQ ?? hariIni).slice(0, 7);
  const y = Number(bln.slice(0, 4));
  const m = Number(bln.slice(5, 7)) - 1;
  const penuh = gridBulan(y, m);
  const grid = penuh.slice(0, Math.ceil((penuh.findIndex((g) => g.diBulanIni) + penuh.filter((g) => g.diBulanIni).length) / 7) * 7);
  const hariSah = bulanan ? grid.map((g) => g.tanggal) : tujuh;
  const pilih = hariQ && hariSah.includes(hariQ) ? hariQ : hariSah.includes(hariIni) ? hariIni : bulanan ? `${bln}-01` : awal;

  const [semua, pakaiSemua, libur] = await Promise.all([
    prisma.vehicles.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] }),
    bacaPemakaian(hariSah[0], hariSah[hariSah.length - 1]),
    semuaLibur(),
  ]);
  const mobilSemua = semua.filter((v) => v.active).map((v) => ({ id: v.id.toString(), nama: v.name, pelat: v.plate }));
  const merah = new Map(libur.map((l) => [l.tanggal, l.nama]));
  // Saring mobil (?saring=1,3): tampilkan mobil tertentu saja. Kosong / semua terpilih = semua mobil.
  const saring = (typeof q.saring === "string" ? q.saring.split(",") : []).filter((id) => mobilSemua.some((v) => v.id === id));
  const mobilTampil = saring.length ? mobilSemua.filter((v) => saring.includes(v.id)) : mobilSemua;
  const pakai = pakaiSemua.filter((p) => mobilTampil.some((v) => v.id === p.idMobil));

  // Isian jadwal (dibuka lewat alamat): baru (boleh terisi mobil & tanggal) atau ubah jadwal yang ada.
  const orangP = idJadwal ? daftarOrang() : null;
  let isian: AwalJadwal | null = null;
  if (idJadwal === "baru")
    isian = {
      id: null,
      mobil: mobilSemua.some((v) => v.id === q.mobil) ? (q.mobil as string) : (mobilSemua[0]?.id ?? ""),
      keperluan: "event",
      eventId: null,
      judul: "",
      tanggal: sah(q.tanggal) ?? pilih,
      sampai: null,
      jam: "",
      supirUserId: null,
      supirNama: "",
      supirLabel: "",
      catatan: "",
    };
  else if (idJadwal && /^\d+$/.test(idJadwal)) {
    const j = await prisma.vehicle_bookings.findUnique({ where: { id: BigInt(idJadwal) } });
    const supir = j?.driver_user_id ? (await orangP!).find((o) => o.userId === j.driver_user_id!.toString()) : null;
    if (j)
      isian = {
        id: j.id.toString(),
        mobil: j.vehicle_id.toString(),
        keperluan: j.purpose as AwalJadwal["keperluan"],
        eventId: j.event_id?.toString() ?? null,
        judul: j.title ?? "",
        tanggal: teks(j.date),
        sampai: j.end_date ? teks(j.end_date) : null,
        jam: [j.start_time, j.end_time].filter(Boolean).join("–"),
        supirUserId: j.driver_user_id?.toString() ?? null,
        supirNama: j.driver_name ?? "",
        supirLabel: supir?.nama ?? j.driver_name ?? "",
        catatan: j.note ?? "",
      };
  }
  const [orang, opsiEvent] = isian
    ? await Promise.all([
        orangP!,
        prisma.events.findMany({
          where: {
            OR: [
              { status: { not: "batal" }, first_date: { gte: keDb(geser(hariIni, -14)), lte: keDb(geser(hariIni, 180)) } },
              ...(isian.eventId ? [{ id: BigInt(isian.eventId) }] : []),
            ],
          },
          orderBy: { first_date: "asc" },
          take: 400,
          select: { id: true, name: true, first_date: true, customers: { select: { name: true } } },
        }),
      ])
    : [[], []];
  const event: OpsiEvent[] = opsiEvent.map((e) => {
    const t = e.first_date ? teks(e.first_date) : null;
    return {
      id: e.id.toString(),
      label: e.customers.name,
      sub: [t ? labelTanggal(t) : "Tanggal belum ada", e.name && e.name !== "Event" ? e.name : null].filter(Boolean).join(" · "),
      tanggal: t,
    };
  });

  const dasar: Record<string, string> = {
    ...(bulanan ? { tampilan: "bulan", bulan: bln } : { minggu: awal }),
    ...(saring.length ? { saring: saring.join(",") } : {}),
    hari: pilih,
  };
  const alamat = (x: Record<string, string>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...dasar, ...x })) if (v) u.set(k, v);
    return `/kendaraan?${u}`;
  };
  const buka = (p: Pemakaian) => (p.idJadwal ? alamat({ jadwal: p.idJadwal }) : p.href);
  const ganti = (id: string) => {
    const baru = saring.includes(id) ? saring.filter((x) => x !== id) : [...saring, id];
    return alamat({ saring: baru.length === mobilSemua.length ? "" : baru.join(",") });
  };
  const jumlahPakai = new Set(pakai.filter((p) => hariSah.some((t) => padaTanggal(p, t) && (!bulanan || t.startsWith(bln)))).map((p) => p.kunci)).size;
  const bulanGeser = (n: number) => teks(new Date(Date.UTC(y, m + n, 1))).slice(0, 7);

  return (
    <Halaman>
      <KepalaHalaman
        ikon={Car}
        judul="Kendaraan"
        keterangan="Mobil dipakai siapa, kapan, untuk apa: event, antar pesanan, dipakai owner, servis. Kloter dari tab Tim & kirim ikut tampil sendiri."
        aksi={
          tab === "" && mobilSemua.length ? (
            <Link
              href={alamat({ jadwal: "baru" })}
              scroll={false}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="size-4" aria-hidden="true" />
              Jadwalkan mobil
            </Link>
          ) : null
        }
      />
      <div className="flex flex-col gap-6">
        <div>
          <SaringStatus
            parameter="tab"
            pilihan={[
              { nilai: "", label: "Jadwal" },
              { nilai: "mobil", label: "Daftar mobil", jumlah: semua.length },
            ]}
          />
        </div>

        {tab === "mobil" ? (
          <div className="flex flex-col gap-6">
            <section className={KARTU}>
              <h2 className={cn(JUDUL, "pb-4")}>Tambah mobil</h2>
              <FormKendaraan />
            </section>
            <section className={KARTU}>
              <h2 className={cn(JUDUL, "pb-2")}>Mobil terdaftar</h2>
              <ul className="flex flex-col divide-y">
                {semua.map((k) => (
                  <li key={k.id.toString()} className="py-3 last:pb-0">
                    <BarisKendaraan k={{ id: k.id.toString(), name: k.name, plate: k.plate ?? "", capacity_note: k.capacity_note ?? "", active: k.active }} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : !mobilSemua.length ? (
          <section className={KARTU}>
            <h2 className={JUDUL}>Belum ada mobil aktif</h2>
            <p className="pt-1 text-sm text-muted-foreground">
              Daftarkan mobil dulu di{" "}
              <Link href="/kendaraan?tab=mobil" className="font-medium text-primary underline-offset-4 hover:underline">
                Daftar mobil
              </Link>
              , lalu jadwalnya bisa diisi di sini.
            </p>
          </section>
        ) : (
          <>
            <section className="kartu overflow-hidden pt-5 sm:pt-7">
              <div className="flex flex-col gap-4 px-4 pb-5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                  <div className="flex items-center gap-2">
                    <Link
                      href={bulanan ? alamat({ bulan: bulanGeser(-1), hari: "" }) : alamat({ minggu: geser(awal, -7), hari: "" })}
                      scroll={false}
                      className="grid size-10 place-items-center rounded-full border bg-card transition-colors hover:bg-accent"
                      aria-label={bulanan ? "Bulan sebelumnya" : "Minggu sebelumnya"}
                    >
                      <ChevronLeft className="size-4" />
                    </Link>
                    <h2 className="min-w-44 text-center text-lg font-semibold text-primary-strong">
                      {bulanan ? `${NAMA_BULAN[m]} ${y}` : `${tglPendek.format(keDb(tujuh[0]))} – ${tglPendek.format(keDb(tujuh[6]))} ${tujuh[6].slice(0, 4)}`}
                    </h2>
                    <Link
                      href={bulanan ? alamat({ bulan: bulanGeser(1), hari: "" }) : alamat({ minggu: geser(awal, 7), hari: "" })}
                      scroll={false}
                      className="grid size-10 place-items-center rounded-full border bg-card transition-colors hover:bg-accent"
                      aria-label={bulanan ? "Bulan berikutnya" : "Minggu berikutnya"}
                    >
                      <ChevronRight className="size-4" />
                    </Link>
                    {!hariSah.includes(hariIni) ? (
                      <Link
                        href={bulanan ? alamat({ bulan: hariIni.slice(0, 7), hari: hariIni }) : alamat({ minggu: senin(hariIni), hari: hariIni })}
                        scroll={false}
                        className="ml-1 rounded-full px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-muted/60"
                      >
                        {bulanan ? "Bulan ini" : "Minggu ini"}
                      </Link>
                    ) : null}
                  </div>
                  <div className="flex rounded-full bg-muted/60 p-1" role="group" aria-label="Tampilan jadwal">
                    <Link
                      href={alamat({ tampilan: "", bulan: "", minggu: senin(pilih) })}
                      scroll={false}
                      aria-pressed={!bulanan}
                      className={cn(PIL, !bulanan ? "bg-card text-primary-strong shadow-sm" : "text-muted-foreground hover:text-foreground")}
                    >
                      <Columns3 className="size-4" aria-hidden="true" />
                      Minggu
                    </Link>
                    <Link
                      href={alamat({ tampilan: "bulan", minggu: "", bulan: pilih.slice(0, 7) })}
                      scroll={false}
                      aria-pressed={bulanan}
                      className={cn(PIL, bulanan ? "bg-card text-primary-strong shadow-sm" : "text-muted-foreground hover:text-foreground")}
                    >
                      <CalendarDays className="size-4" aria-hidden="true" />
                      Bulan
                    </Link>
                  </div>
                </div>
                {mobilSemua.length > 1 ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Tampilkan mobil">
                    <Link
                      href={alamat({ saring: "" })}
                      scroll={false}
                      aria-pressed={!saring.length}
                      className={cn(PIL, "shrink-0 border", !saring.length ? "border-primary bg-primary/[0.08] text-primary-strong" : "bg-card text-muted-foreground hover:text-foreground")}
                    >
                      Semua mobil
                    </Link>
                    {mobilSemua.map((v) => {
                      const aktif = saring.includes(v.id);
                      return (
                        <Link
                          key={v.id}
                          href={ganti(v.id)}
                          scroll={false}
                          aria-pressed={aktif}
                          className={cn(PIL, "shrink-0 border", aktif ? "border-primary bg-primary/[0.08] text-primary-strong" : "bg-card text-foreground hover:bg-accent")}
                        >
                          <Car className="size-4" aria-hidden="true" />
                          {v.nama}
                        </Link>
                      );
                    })}
                  </div>
                    <span className="text-[13px] text-muted-foreground">
                      <span className="font-mono tabular-nums">{jumlahPakai}</span> pemakaian {bulanan ? "bulan" : "minggu"} ini
                    </span>
                  </div>
                ) : null}
              </div>

              {bulanan ? (
                <KalenderBulan grid={grid} mobil={mobilTampil} pakai={pakai} pilih={pilih} hariIni={hariIni} merah={merah} alamat={alamat} buka={buka} />
              ) : (
                <PapanMinggu tujuh={tujuh} mobil={mobilTampil} pakai={pakai} pilih={pilih} hariIni={hariIni} merah={merah} alamat={alamat} buka={buka} />
              )}
            </section>
            {bulanan ? (
              <>
                <GulirRincian hari={hariQ} target="rincian-mobil" />
                <section id="rincian-mobil" className={cn(KARTU, "scroll-mt-20")}>
                  <RincianHari mobil={mobilTampil} pakai={pakai} tanggal={pilih} libur={merah.get(pilih)} buka={buka} />
                </section>
              </>
            ) : null}
          </>
        )}
      </div>
      <FormJadwal awal={isian} mobil={mobilSemua} event={event} orang={orang} />
    </Halaman>
  );
}
