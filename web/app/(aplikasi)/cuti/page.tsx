import { CalendarOff, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/ui/intent-link";

import { AvatarOrang } from "@/components/avatar-orang";
import { BagianForm, Halaman, KeadaanKosong, KepalaHalaman } from "@/components/halaman";
import { SaringStatus } from "@/components/saring-status";
import { uraiAvatar } from "@/lib/avatar";
import { ORANG_ASLI, saldoPeserta, tidakMasukPada } from "@/lib/cuti";
import {
  angkaHari,
  gabungNama,
  hariCuti,
  IZIN_KHUSUS,
  type JenisCuti,
  LABEL_JENIS,
  labelHariKerja,
  labelRentang,
  peringatanCuti,
  STATUS_CUTI,
  LABEL_STATUS,
  uraiHariKerja,
} from "@/lib/hitung/cuti";
import { gridBulan, HARI_PENDEK, hariIniWib, NAMA_BULAN } from "@/lib/kalender";
import { keTanggalDb, teksTanggal } from "@/lib/karyawan";
import { prisma } from "@/lib/prisma";
import { wajibIzin } from "@/lib/rbac";
import { cn } from "@/lib/utils";

import { DialogCuti } from "./dialog-cuti";
import { FormAturan, FormLibur } from "./form-setelan";
import { dataDialog, ItemCatatan } from "./komponen-cuti";
import { PilihPotong, TombolHapusLibur, TombolPutus } from "./tombol-cuti";

export const metadata: Metadata = { title: "Cuti" };
export const dynamic = "force-dynamic";

const TAB = ["perlu", "saldo", "kalender", "catatan", "setelan"] as const;
type Tab = (typeof TAB)[number];

/* Cuti karyawan kantor (D-259, docs/26-CUTI-KARYAWAN.md). Struktur mengikuti Excel "Jatah Cuti TC" Mas Reza:
   Saldo Cuti (NIK · Nama · Tgl Masuk · Jatah · Terpakai · Sisa) + Keterangan (catatan cuti). */
export default async function HalamanCuti({ searchParams }: PageProps<"/cuti">) {
  const sesi = await wajibIzin("cuti");
  const sp = await searchParams;
  const hariIni = hariIniWib();
  const tahunIni = Number(hariIni.slice(0, 4));
  const tahun = typeof sp.tahun === "string" && /^\d{4}$/.test(sp.tahun) ? Number(sp.tahun) : tahunIni;

  const [form, menunggu, hariIniOff] = await Promise.all([
    dataDialog(hariIni),
    prisma.leave_requests.findMany({
      where: { status: "menunggu", users: ORANG_ASLI },
      orderBy: { start_date: "asc" },
      include: { users: { select: { name: true, username: true, avatar: true, gender: true, employee_profiles: { select: { work_days: true } } } } },
    }),
    tidakMasukPada(hariIni, hariIni),
  ]);
  const tab: Tab = TAB.includes(sp.tab as Tab) ? (sp.tab as Tab) : menunggu.length ? "perlu" : "saldo";
  const belumDitentukan = form.libur.filter((l) => l.jenis === "cuti_bersama" && l.potong === null && l.tanggal >= hariIni).length;

  return (
    <Halaman>
      <KepalaHalaman
        ikon={CalendarOff}
        judul="Cuti"
        keterangan="Jatah cuti karyawan kantor terpotong otomatis setiap Cuti Tahunan disetujui. Hanya hari kerja orang itu yang dihitung, tanggal merah tidak."
        aksi={<DialogCuti peserta={form.peserta} libur={form.libur} aturan={form.aturan} lain={form.cutiLain} hariIni={hariIni} pengelola label="Catat cuti" />}
      />

      {hariIniOff.length ? (
        <p className="mb-5 text-[0.9375rem]">
          <span className="text-muted-foreground">Hari ini tidak masuk: </span>
          <b className="font-semibold">{gabungNama(hariIniOff.map((o) => `${o.nama}${o.setengah ? " (½ hari)" : ""}`))}</b>
        </p>
      ) : null}

      <div className="pb-6">
        <SaringStatus
          parameter="tab"
          nilai={tab}
          pilihan={[
            { nilai: "perlu", label: "Perlu disetujui", jumlah: menunggu.length },
            { nilai: "saldo", label: "Saldo" },
            { nilai: "kalender", label: "Kalender" },
            { nilai: "catatan", label: "Catatan" },
            { nilai: "setelan", label: "Setelan", jumlah: belumDitentukan || undefined },
          ]}
        />
      </div>

      {tab === "perlu" ? (
        menunggu.length ? (
          <ul className="flex flex-col gap-3">
            {menunggu.map((c) => {
              const mulai = teksTanggal(c.start_date)!;
              const selesai = teksTanggal(c.end_date)!;
              const p = form.peserta.find((x) => x.id === c.user_id.toString());
              const hariKerja = uraiHariKerja(c.users.employee_profiles?.work_days);
              const hari = hariCuti(mulai, selesai, hariKerja, form.libur, c.half_day);
              const saldo = p?.saldo[Number(mulai.slice(0, 4))] ?? null;
              // Saldo sudah memasukkan pengajuan ini sebagai "menunggu", jadi dibandingkan dengan sisa sebelum dipotong.
              const peringatan = peringatanCuti({
                jenis: c.type as JenisCuti,
                izin: c.special_kind as never,
                mulai,
                hari,
                saldo,
                berhak: p?.berhak ?? null,
                lain: form.cutiLain.filter((l) => l.userId !== c.user_id.toString() && l.mulai <= selesai && l.selesai >= mulai),
                hariIni: teksTanggal(c.created_at)!,
                hariKerja,
                libur: form.libur,
                aturan: form.aturan,
              });
              const sendiri = c.user_id.toString() === sesi.id;
              return (
                <li key={c.id.toString()} className="flex flex-col gap-4 kartu p-5 lg:flex-row lg:items-center lg:gap-6">
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <AvatarOrang pilihan={uraiAvatar(c.users.avatar, c.users.username, c.users.gender)} nama={c.users.name} className="size-11 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[1.0625rem] font-semibold">
                        <Link href={`/tim/${c.user_id}?tab=cuti`} className="hover:underline">
                          {c.users.name}
                        </Link>
                        <span className="font-normal text-muted-foreground"> · {LABEL_JENIS[c.type as JenisCuti]}</span>
                        {c.special_kind ? <span className="font-normal text-muted-foreground"> ({IZIN_KHUSUS.find((i) => i.nilai === c.special_kind)?.label})</span> : null}
                      </p>
                      <p className="text-[0.9375rem]">
                        <span className="font-mono font-semibold">{angkaHari(Number(c.days))}</span>
                        <span className="text-muted-foreground"> · {labelRentang(mulai, selesai)}</span>
                        {c.type === "tahunan" && saldo ? (
                          <span className="text-muted-foreground">
                            {" "}
                            · sisa <span className="font-mono text-foreground">{angkaHari(saldo.sisa)}</span> → <span className="font-mono text-foreground">{angkaHari(Math.round((saldo.sisa - Number(c.days)) * 10) / 10)}</span>
                          </span>
                        ) : null}
                      </p>
                      {c.reason ? <p className="mt-1 text-sm text-muted-foreground">“{c.reason}”</p> : null}
                      {peringatan.length ? (
                        <ul className="mt-2 flex flex-col gap-1">
                          {peringatan.map((w) => (
                            <li key={w.kode} className="flex gap-1.5 text-sm">
                              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-perhatian" strokeWidth={1.75} aria-hidden="true" />
                              {w.pesan}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                  {sendiri ? <p className="text-sm text-muted-foreground lg:max-w-56">Cuti Anda sendiri diputuskan penyetuju lain (owner).</p> : <TombolPutus id={c.id.toString()} nama={c.users.name} />}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="kartu">
            <KeadaanKosong judul="Semua pengajuan sudah diputuskan" keterangan="Pengajuan baru masuk ke sini dan dikabarkan lewat notifikasi HP." />
          </div>
        )
      ) : null}

      {tab === "saldo" ? <TabSaldo tahun={tahun} tahunIni={tahunIni} hariIni={hariIni} /> : null}
      {tab === "kalender" ? <TabKalender bulan={typeof sp.bulan === "string" && /^\d{4}-\d{2}$/.test(sp.bulan) ? sp.bulan : hariIni.slice(0, 7)} hariIni={hariIni} libur={form.libur} /> : null}
      {tab === "catatan" ? <TabCatatan tahun={tahun} tahunIni={tahunIni} status={typeof sp.status === "string" ? sp.status : ""} hariIni={hariIni} /> : null}
      {tab === "setelan" ? (
        <div className="flex flex-col gap-5 @container">
          <BagianForm judul="Aturan cuti" keterangan="Berlaku untuk semua karyawan kantor. Mengubahnya langsung menghitung ulang saldo semua orang.">
            <FormAturan aturan={form.aturan} />
          </BagianForm>
          <BagianForm judul="Tanggal merah & cuti bersama" keterangan="Tidak dihitung sebagai hari cuti. Untuk cuti bersama, tentukan apakah memotong jatah. Kalau kantor tetap masuk di hari itu, hapus tanggalnya.">
            <ul className="overflow-hidden rounded-[14px] border border-border">
              {form.libur
                .filter((l) => l.tanggal >= `${tahunIni}-01-01`)
                .map((l) => (
                  <li key={l.tanggal} className="flex flex-col gap-2 border-b border-border-row px-4 py-3 last:border-0 @3xl:flex-row @3xl:items-center @3xl:gap-5">
                    <span className="w-44 shrink-0 font-mono text-sm tabular-nums">{labelRentang(l.tanggal, l.tanggal)}</span>
                    <span className="min-w-0 flex-1">
                      {l.nama}
                      {l.jenis === "cuti_bersama" && !/cuti bersama/i.test(l.nama) ? <span className="text-sm text-muted-foreground"> · cuti bersama</span> : null}
                    </span>
                    {l.jenis === "cuti_bersama" ? <PilihPotong tanggal={l.tanggal} nilai={l.potong === null ? "" : l.potong ? "ya" : "tidak"} /> : null}
                    <TombolHapusLibur tanggal={l.tanggal} />
                  </li>
                ))}
            </ul>
            <FormLibur />
          </BagianForm>
        </div>
      ) : null}
    </Halaman>
  );
}

function PilihTahun({ tahun, tahunIni, tab, extra = "" }: { tahun: number; tahunIni: number; tab: Tab; extra?: string }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-muted/70 p-1">
      {[tahunIni - 1, tahunIni, tahunIni + 1].map((y) => (
        <Link
          key={y}
          href={`/cuti?tab=${tab}&tahun=${y}${extra}`}
          aria-current={y === tahun ? "true" : undefined}
          className={cn("rounded-full px-3.5 py-1.5 font-mono text-sm", y === tahun ? "bg-card font-semibold text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {y}
        </Link>
      ))}
    </div>
  );
}

async function TabSaldo({ tahun, tahunIni, hariIni }: { tahun: number; tahunIni: number; hariIni: string }) {
  const { daftar } = await saldoPeserta(tahun, hariIni);
  if (!daftar.length)
    return (
      <div className="kartu">
        <KeadaanKosong judul="Belum ada karyawan yang ikut cuti" keterangan="Buka menu Tim → pilih orangnya → centang “Ikut jatah cuti tahunan”." />
      </div>
    );
  const fmt = (n: number) => String(n).replace(".", ",");
  return (
    <section className="flex flex-col gap-4">
      <PilihTahun tahun={tahun} tahunIni={tahunIni} tab="saldo" />
      <div className="overflow-x-auto kartu">
        <table className="w-full min-w-[760px] text-[0.9375rem]">
          <thead>
            <tr className="border-b border-border text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <th className="px-4 py-3">NIK</th>
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Tgl masuk</th>
              <th className="px-4 py-3 text-right">Jatah</th>
              <th className="px-4 py-3 text-right">Sisa lalu</th>
              <th className="px-4 py-3 text-right">Terpakai</th>
              <th className="px-4 py-3 text-right">Sisa</th>
            </tr>
          </thead>
          <tbody>
            {daftar.map(({ profil, peserta, saldo }) => (
              <tr key={profil.user_id.toString()} className="border-b border-border-row last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-mono text-sm">{profil.nik ?? <span className="text-subtle-foreground">—</span>}</td>
                <td className="px-4 py-3">
                  <Link href={`/tim/${profil.user_id}?tab=cuti`} className="font-medium hover:underline">
                    {profil.users.name}
                  </Link>
                  <span className="block text-sm text-muted-foreground">{labelHariKerja(peserta.hariKerja)}</span>
                </td>
                <td className="px-4 py-3 text-sm">{peserta.tanggalMasuk ? labelRentang(peserta.tanggalMasuk, peserta.tanggalMasuk) : <span className="text-perhatian">Perlu diisi</span>}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">{fmt(saldo.jatah + saldo.penyesuaian)}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">{fmt(saldo.bawaan - saldo.hangus)}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {fmt(saldo.terpakai + saldo.cutiBersama)}
                  {saldo.menunggu ? <span className="block text-xs text-perhatian">+{fmt(saldo.menunggu)} menunggu</span> : null}
                </td>
                <td className={cn("px-4 py-3 text-right font-mono text-base font-bold tabular-nums", saldo.sisa < 0 ? "text-tempo" : "text-primary-strong")}>{fmt(saldo.sisa)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground">Jatah sudah termasuk penyesuaian (mis. cuti terpakai sebelum memakai aplikasi). Terpakai termasuk cuti bersama yang memotong jatah.</p>
    </section>
  );
}

async function TabKalender({ bulan, hariIni, libur }: { bulan: string; hariIni: string; libur: { tanggal: string; nama: string; jenis: string }[] }) {
  const y = Number(bulan.slice(0, 4));
  const m = Number(bulan.slice(5, 7)) - 1;
  const grid = gridBulan(y, m);
  const off = await tidakMasukPada(grid[0].tanggal, grid[grid.length - 1].tanggal);
  const geser = (n: number) => {
    const t = new Date(Date.UTC(y, m + n, 1));
    return `/cuti?tab=kalender&bulan=${t.toISOString().slice(0, 7)}`;
  };
  const perTanggal = (t: string) => off.filter((o) => o.tanggal.includes(t));
  const merah = new Map(libur.map((l) => [l.tanggal, l]));
  const adaIsi = grid.filter((g) => g.diBulanIni && (perTanggal(g.tanggal).length || merah.has(g.tanggal)));
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link href={geser(-1)} className="flex size-10 items-center justify-center rounded-full border bg-card hover:bg-accent" aria-label="Bulan sebelumnya">
          <ChevronLeft className="size-4" />
        </Link>
        <h2 className="min-w-44 text-center text-lg font-semibold text-primary-strong">
          {NAMA_BULAN[m]} {y}
        </h2>
        <Link href={geser(1)} className="flex size-10 items-center justify-center rounded-full border bg-card hover:bg-accent" aria-label="Bulan berikutnya">
          <ChevronRight className="size-4" />
        </Link>
      </div>

      {/* Desktop: kisi bulan. HP: daftar hari yang ada isinya (kisi 7 kolom terlalu sempit untuk nama). */}
      <div className="hidden overflow-hidden kartu md:block">
        <div className="grid grid-cols-7 border-b border-border">
          {HARI_PENDEK.map((h) => (
            <span key={h} className="px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {h}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {grid.map((g) => {
            const l = merah.get(g.tanggal);
            const orang = perTanggal(g.tanggal);
            return (
              <div key={g.tanggal} className={cn("min-h-[104px] border-r border-b border-border-row p-2 [&:nth-child(7n)]:border-r-0", !g.diBulanIni && "bg-muted/30")}>
                <span className={cn("inline-flex size-7 items-center justify-center rounded-full font-mono text-sm", g.tanggal === hariIni && "bg-primary font-semibold text-primary-foreground", !g.diBulanIni && "text-subtle-foreground", l && g.tanggal !== hariIni && "text-tempo")}>
                  {Number(g.tanggal.slice(8))}
                </span>
                {l && g.diBulanIni ? <p className="mt-0.5 line-clamp-2 text-xs text-tempo">{l.nama}</p> : null}
                <ul className="mt-1 flex flex-col gap-1">
                  {orang.map((o) => (
                    <li key={o.id.toString()} className="truncate rounded-md bg-info-halus px-1.5 py-0.5 text-xs font-medium text-info" title={`${o.nama} · ${LABEL_JENIS[o.jenis]}`}>
                      {o.nama}
                      {o.setengah ? " ½" : ""}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
      <ul className="overflow-hidden kartu md:hidden">
        {adaIsi.length ? (
          adaIsi.map((g) => (
            <li key={g.tanggal} className="flex gap-4 border-b border-border-row px-4 py-3 last:border-0">
              <span className={cn("w-24 shrink-0 font-mono text-sm", merah.has(g.tanggal) && "text-tempo")}>{labelRentang(g.tanggal, g.tanggal).replace(/ \d{4}$/, "")}</span>
              <span className="min-w-0 text-[0.9375rem]">
                {merah.get(g.tanggal) ? <span className="block text-sm text-tempo">{merah.get(g.tanggal)!.nama}</span> : null}
                {perTanggal(g.tanggal).map((o) => `${o.nama} (${LABEL_JENIS[o.jenis]})`).join(", ")}
              </span>
            </li>
          ))
        ) : (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">Tidak ada cuti atau tanggal merah bulan ini.</li>
        )}
      </ul>
    </section>
  );
}

async function TabCatatan({ tahun, tahunIni, status, hariIni }: { tahun: number; tahunIni: number; status: string; hariIni: string }) {
  const baris = await prisma.leave_requests.findMany({
    where: {
      start_date: { lte: keTanggalDb(`${tahun}-12-31`) },
      end_date: { gte: keTanggalDb(`${tahun}-01-01`) },
      ...(STATUS_CUTI.includes(status as never) ? { status } : {}),
      users: { NOT: ORANG_ASLI.NOT },
    },
    orderBy: [{ start_date: "desc" }],
    include: { users: { select: { name: true } } },
  });
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <PilihTahun tahun={tahun} tahunIni={tahunIni} tab="catatan" extra={status ? `&status=${status}` : ""} />
        <SaringStatus parameter="status" pilihan={[{ nilai: "", label: "Semua" }, ...STATUS_CUTI.map((s) => ({ nilai: s, label: LABEL_STATUS[s].replace(" persetujuan", "") }))]} />
      </div>
      {baris.length ? (
        <ul className="overflow-hidden kartu">
          {baris.map((c) => (
            <ItemCatatan key={c.id.toString()} c={{ ...c, nama: c.users.name }} bolehBatal="pengelola" hariIni={hariIni} />
          ))}
        </ul>
      ) : (
        <div className="kartu">
          <KeadaanKosong judul={`Belum ada catatan cuti ${tahun}`} keterangan="Catatan muncul setelah ada yang mengajukan atau Anda mencatat cuti." />
        </div>
      )}
    </section>
  );
}
